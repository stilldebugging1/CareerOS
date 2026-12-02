export function safeString(val: unknown, maxLen = 4000): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen).trim();
}

export function sanitizeHttpUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractCleanErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unexpected server error';
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      return String(parsed.error.message);
    }
  } catch {
    // Not raw JSON
  }
  return raw;
}

export function getHttpStatusForError(message: string): number {
  if (message.includes('GEMINI_API_KEY')) return 503;
  if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) return 429;
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) return 403;
  if (message.includes('UNAVAILABLE') || message.includes('high demand')) return 503;
  return 500;
}

export async function generateWithRetry<T>(
  run: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 500
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await run();
    } catch (err) {
      lastError = err;
      const msg = extractCleanErrorMessage(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429');
      if (!isTransient || i === attempts - 1) {
        throw err;
      }
      if (baseDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (i + 1)));
      }
    }
  }
  throw lastError;
}

export class TtlCache<V> {
  private readonly store = new Map<string, { expiresAt: number; value: V }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 40
  ) {}

  get(key: string, now = Date.now()): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh insertion order for LRU eviction
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, now = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { expiresAt: now + this.ttlMs, value });
  }

  get size(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {}

  check(key: string, now = Date.now()): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const cutoff = now - this.windowMs;
    const prev = this.buckets.get(key) ?? [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      this.buckets.set(key, active);
      const oldest = active[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    active.push(now);
    if (this.buckets.size >= 500 && !this.buckets.has(key)) {
      const firstKey = this.buckets.keys().next().value;
      if (firstKey !== undefined) this.buckets.delete(firstKey);
    }
    this.buckets.set(key, active);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSec: 0,
    };
  }
}

export const VALID_SIGNAL_CATEGORIES = [
  'AI & Models',
  'Engineering & Tooling',
  'Hiring & Industry',
  'Open Source',
] as const;

export interface GroundedSource {
  title: string;
  uri: string;
}

export interface NormalizedSignal {
  id: string;
  title: string;
  category: (typeof VALID_SIGNAL_CATEGORIES)[number];
  publishedLabel: string;
  summary: string;
  whyItMatters: string;
  actionPrompt: string;
  sources: GroundedSource[];
}

export function normalizeSignalsResponse(
  rawText: string,
  groundedSources: GroundedSource[],
  track: string,
  category: string,
  customQuery: string,
  now = Date.now()
): NormalizedSignal[] {
  let parsedList: Array<Record<string, unknown>> = [];
  try {
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    const candidateJson = jsonMatch ? jsonMatch[0] : rawText;
    const parsed = JSON.parse(candidateJson);
    if (Array.isArray(parsed)) {
      parsedList = parsed.filter(
        (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')
      );
    }
  } catch {
    parsedList = [];
  }

  if (parsedList.length === 0 && rawText) {
    parsedList = [
      {
        title: customQuery
          ? `Live Briefing: ${customQuery}`
          : `Current ${track} Ecosystem Briefing`,
        category: VALID_SIGNAL_CATEGORIES.includes(
          category as (typeof VALID_SIGNAL_CATEGORIES)[number]
        )
          ? category
          : 'AI & Models',
        publishedLabel: 'Live Search Briefing',
        summary: rawText.slice(0, 360),
        whyItMatters: `Synthesized from live search results tailored to your ${track} path.`,
        actionPrompt: `Turn this tech briefing into one skill drill or project improvement for my ${track} roadmap.`,
      },
    ];
  }

  return parsedList.slice(0, 4).map((item, idx) => {
    const rawCat = safeString(item.category, 60);
    const normalizedCategory = VALID_SIGNAL_CATEGORIES.includes(
      rawCat as (typeof VALID_SIGNAL_CATEGORIES)[number]
    )
      ? (rawCat as (typeof VALID_SIGNAL_CATEGORIES)[number])
      : 'AI & Models';

    const sliceStart = idx * 2;
    const cardSources =
      groundedSources.slice(sliceStart, sliceStart + 2).length > 0
        ? groundedSources.slice(sliceStart, sliceStart + 2)
        : groundedSources.slice(0, 2);

    return {
      id: `sig-live-${now}-${idx}`,
      title: safeString(item.title, 120) || 'Industry & Tooling Update',
      category: normalizedCategory,
      publishedLabel: safeString(item.publishedLabel, 40) || 'Recent Update',
      summary:
        safeString(item.summary, 420) ||
        'Recent technical update retrieved from live search.',
      whyItMatters:
        safeString(item.whyItMatters, 320) ||
        `Relevant to your ${track} preparation and portfolio positioning.`,
      actionPrompt:
        safeString(item.actionPrompt, 260) ||
        `How should I apply "${safeString(item.title, 80)}" to my CareerOS projects or skills?`,
      sources: cardSources,
    };
  });
}
