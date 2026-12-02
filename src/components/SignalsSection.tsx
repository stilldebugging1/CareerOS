import React, { useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import type { CareerOSState, CareerSignal, SignalCategory } from '../types';
import { fetchCareerSignals } from '../services/careerApi';

interface SignalsSectionProps {
  state: CareerOSState;
  onUpdateSignals: (signals: CareerSignal[]) => void;
  onOpenAgent: (prefillPrompt?: string) => void;
}

const CATEGORIES: Array<'All' | SignalCategory> = [
  'All',
  'AI & Models',
  'Engineering & Tooling',
  'Hiring & Industry',
  'Open Source',
];

const CATEGORY_TEXT_STYLE: Record<SignalCategory, string> = {
  'AI & Models': 'text-blue-700',
  'Engineering & Tooling': 'text-teal-700',
  'Hiring & Industry': 'text-amber-700',
  'Open Source': 'text-indigo-700',
};

function isSafeExternalUrl(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SignalsSection: React.FC<SignalsSectionProps> = ({
  state,
  onUpdateSignals,
  onOpenAgent,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | SignalCategory>('All');
  const [customQuery, setCustomQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedLabel, setLastFetchedLabel] = useState<string | null>(null);

  const handleFetchLiveSignals = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCareerSignals(state, selectedCategory, customQuery.trim());
      if (Array.isArray(data.signals) && data.signals.length > 0) {
        onUpdateSignals(data.signals);
        setLastFetchedLabel(
          `Refreshed ${data.signals.length} live updates for ${state.profile.targetTrack}`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch live career signals right now.');
    } finally {
      setLoading(false);
    }
  };

  const visibleSignals =
    selectedCategory === 'All'
      ? state.careerSignals
      : state.careerSignals.filter((s) => s.category === selectedCategory);

  return (
    <div className="space-y-6">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            Career Signals
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Current tech shifts, tooling releases, and hiring signals filtered for{' '}
            <strong className="font-semibold text-slate-900">{state.profile.targetTrack}</strong> — each paired with how it impacts your skills, projects, and applications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleFetchLiveSignals()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          {loading ? 'Searching Web Signals...' : 'Fetch Live Updates'}
        </button>
      </header>

      {/* Filter Tabs + Topic Focus Search */}
      <section
        aria-label="Filter and search live tech signals"
        className="sleek-card rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Signal category filter">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleFetchLiveSignals} className="flex items-center gap-2 w-full lg:w-auto lg:min-w-[340px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              value={customQuery}
              onChange={(e) => setCustomQuery(e.target.value)}
              placeholder="Optional topic (e.g. MCP, React 19, AI evals)"
              aria-label="Optional topic focus for live tech signals"
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-blue-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-3.5 py-2 text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded-lg hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Search
          </button>
        </form>
      </section>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {error}
        </div>
      )}

      {lastFetchedLabel && !error && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>{lastFetchedLabel}</span>
        </div>
      )}

      {/* Signal Briefing Cards */}
      {visibleSignals.length === 0 ? (
        <div className="sleek-card rounded-xl p-8 text-center space-y-3">
          <Radio className="w-6 h-6 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-800">
            No cached signals in {selectedCategory} yet.
          </p>
          <button
            type="button"
            onClick={() => handleFetchLiveSignals()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            Fetch Live {selectedCategory} Updates
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visibleSignals.map((signal) => {
            const safeSources = signal.sources.filter((src) => isSafeExternalUrl(src.uri));
            return (
              <article
                key={signal.id}
                className="sleek-card rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className={`font-semibold ${CATEGORY_TEXT_STYLE[signal.category]}`}>
                      {signal.category}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {signal.publishedLabel}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold tracking-tight text-slate-900 leading-snug">
                    {signal.title}
                  </h2>

                  <p className="text-sm text-slate-700 leading-relaxed">
                    {signal.summary}
                  </p>

                  <div className="p-3.5 rounded-xl bg-sky-50/75 border border-sky-200/80 space-y-1">
                    <div className="text-xs font-semibold text-sky-950">
                      Why This Matters for Your Path
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {signal.whyItMatters}
                    </p>
                  </div>

                  {safeSources.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                        Verified Sources
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {safeSources.map((src, idx) => (
                          <a
                            key={`${signal.id}-src-${idx}`}
                            href={src.uri}
                            target="_blank"
                            rel="noreferrer"
                            referrerPolicy="no-referrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-800 bg-blue-50/70 border border-blue-200 rounded-md hover:bg-blue-100/70 transition-colors"
                          >
                            <span className="truncate max-w-[220px]">{src.title}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAgent(signal.actionPrompt)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                    Connect via AI Agent
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAgent(
                        `Based on "${signal.title}", suggest one Roadmap milestone or Learn & Upskill topic I should add.`
                      )
                    }
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    Turn Into Milestone →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
