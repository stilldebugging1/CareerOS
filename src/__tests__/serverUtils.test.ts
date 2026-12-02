import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCleanErrorMessage,
  generateWithRetry,
  getHttpStatusForError,
  normalizeSignalsResponse,
  safeString,
  sanitizeHttpUrl,
  SlidingWindowRateLimiter,
  TtlCache,
} from '../server/careerUtils.ts';

describe('String, URL & Error Utilities', () => {
  it('truncates and sanitizes strings safely', () => {
    assert.equal(safeString(null), '');
    assert.equal(safeString(12345), '');
    assert.equal(safeString('  hello world  ', 7), 'hello');
    assert.equal(safeString('abcdefgh', 4), 'abcd');
  });

  it('sanitizes URLs to allow only http/https protocols', () => {
    assert.equal(sanitizeHttpUrl('https://example.com/path?a=1'), 'https://example.com/path?a=1');
    assert.equal(sanitizeHttpUrl(' http://localhost:3000/test '), 'http://localhost:3000/test');
    assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeHttpUrl('not a url'), null);
    assert.equal(sanitizeHttpUrl(undefined), null);
  });

  it('extracts clean Gemini JSON error messages and maps HTTP statuses', () => {
    const jsonErr = new Error(
      JSON.stringify({ error: { message: 'RESOURCE_EXHAUSTED: quota exceeded' } })
    );
    assert.equal(extractCleanErrorMessage(jsonErr), 'RESOURCE_EXHAUSTED: quota exceeded');
    assert.equal(extractCleanErrorMessage('plain'), 'Unexpected server error');

    assert.equal(getHttpStatusForError('GEMINI_API_KEY missing'), 503);
    assert.equal(getHttpStatusForError('503 UNAVAILABLE high demand'), 503);
    assert.equal(getHttpStatusForError('429 RESOURCE_EXHAUSTED'), 429);
    assert.equal(getHttpStatusForError('API_KEY_INVALID'), 403);
    assert.equal(getHttpStatusForError('Malformed prompt'), 500);
  });
});

describe('generateWithRetry', () => {
  it('retries transient 503 errors and resolves on subsequent success', async () => {
    let calls = 0;
    const result = await generateWithRetry(
      async () => {
        calls += 1;
        if (calls < 3) {
          throw new Error('503 UNAVAILABLE');
        }
        return 'ok';
      },
      3,
      0
    );
    assert.equal(result, 'ok');
    assert.equal(calls, 3);
  });

  it('fails fast without retrying non-transient errors', async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        generateWithRetry(
          async () => {
            calls += 1;
            throw new Error('400 INVALID_ARGUMENT');
          },
          3,
          0
        ),
      /INVALID_ARGUMENT/
    );
    assert.equal(calls, 1);
  });
});

describe('TtlCache & SlidingWindowRateLimiter', () => {
  it('enforces TTL expiration and LRU maxEntries eviction in TtlCache', () => {
    const cache = new TtlCache<string>(1000, 2);
    cache.set('a', '1', 100);
    cache.set('b', '2', 200);
    // Touch 'a' so 'b' becomes least-recently used
    assert.equal(cache.get('a', 300), '1');
    cache.set('c', '3', 400);

    assert.equal(cache.size, 2);
    assert.equal(cache.get('b', 450), undefined);
    assert.equal(cache.get('a', 450), '1');
    assert.equal(cache.get('c', 450), '3');

    // Past TTL
    assert.equal(cache.get('a', 1200), undefined);
  });

  it('enforces sliding-window request limits and recovers after window expiry', () => {
    const limiter = new SlidingWindowRateLimiter(2, 1000);

    const r1 = limiter.check('127.0.0.1', 1000);
    assert.deepEqual(r1, { allowed: true, remaining: 1, retryAfterSec: 0 });

    const r2 = limiter.check('127.0.0.1', 1200);
    assert.deepEqual(r2, { allowed: true, remaining: 0, retryAfterSec: 0 });

    const r3 = limiter.check('127.0.0.1', 1500);
    assert.equal(r3.allowed, false);
    assert.equal(r3.remaining, 0);
    assert.equal(r3.retryAfterSec, 1);

    // After first request expires (> 2000)
    const r4 = limiter.check('127.0.0.1', 2100);
    assert.equal(r4.allowed, true);
  });
});

describe('normalizeSignalsResponse', () => {
  it('parses JSON array, clamps categories, and distributes grounded sources', () => {
    const raw = `\`\`\`json
    [
      {
        "title": "TypeScript 6 Preview",
        "category": "Engineering & Tooling",
        "publishedLabel": "Dec 2026",
        "summary": "Faster type checking.",
        "whyItMatters": "Cuts CI build times.",
        "actionPrompt": "Upgrade project config."
      },
      {
        "title": "Unusual Category",
        "category": "Random Tag",
        "summary": "Falls back cleanly."
      }
    ]
    \`\`\``;
    const sources = [
      { title: 'Source 1', uri: 'https://a.example.com' },
      { title: 'Source 2', uri: 'https://b.example.com' },
      { title: 'Source 3', uri: 'https://c.example.com' },
    ];

    const normalized = normalizeSignalsResponse(
      raw,
      sources,
      'AI Product Engineer',
      'All',
      '',
      1700000000000
    );

    assert.equal(normalized.length, 2);
    assert.equal(normalized[0].category, 'Engineering & Tooling');
    assert.equal(normalized[0].sources.length, 2);
    assert.equal(normalized[1].category, 'AI & Models');
    assert.deepEqual(normalized[1].sources, [{ title: 'Source 3', uri: 'https://c.example.com' }]);
  });

  it('synthesizes a fallback briefing card when model returns plain prose', () => {
    const normalized = normalizeSignalsResponse(
      'Open-weight models dropped inference latency by 40% this week.',
      [{ title: 'Bench', uri: 'https://bench.example.com' }],
      'AI Product Engineer',
      'Open Source',
      'inference optimization',
      1700000000000
    );

    assert.equal(normalized.length, 1);
    assert.equal(normalized[0].title, 'Live Briefing: inference optimization');
    assert.equal(normalized[0].category, 'Open Source');
    assert.equal(normalized[0].sources[0].uri, 'https://bench.example.com');
  });
});
