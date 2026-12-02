import React from 'react';
import { Loader2, Radio, RefreshCw } from 'lucide-react';
import type { BlockId, CareerSignal } from '../../types';

interface CareerSignalsPreviewProps {
  targetTrack: string;
  signals: CareerSignal[];
  refreshingSignals: boolean;
  signalsError: string | null;
  onRefreshSignals: () => void;
  onNavigate: (block: BlockId) => void;
  onOpenAgent: (prefillPrompt?: string) => void;
}

export const CareerSignalsPreview: React.FC<CareerSignalsPreviewProps> = React.memo(
  ({
    targetTrack,
    signals,
    refreshingSignals,
    signalsError,
    onRefreshSignals,
    onNavigate,
    onOpenAgent,
  }) => {
    return (
      <section aria-labelledby="signals-preview-heading" className="sleek-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0 mt-0.5">
              <Radio className="w-4 h-4 text-sky-700" aria-hidden="true" />
            </div>
            <div>
              <h2 id="signals-preview-heading" className="text-base font-semibold text-slate-900">
                Career Signals · Relevant Tech Updates
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Current ecosystem shifts curated for {targetTrack} and mapped directly to your next moves.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onRefreshSignals}
              disabled={refreshingSignals}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {refreshingSignals ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {refreshingSignals ? 'Fetching Live...' : 'Refresh Signals'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('signals')}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
            >
              Open Career Signals →
            </button>
          </div>
        </div>

        {signalsError && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {signalsError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {signals.slice(0, 3).map((signal) => (
            <article
              key={signal.id}
              className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-sky-800">{signal.category}</span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {signal.publishedLabel}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">
                  {signal.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                  {signal.whyItMatters}
                </p>
              </div>

              <div className="pt-2.5 border-t border-slate-200/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenAgent(signal.actionPrompt)}
                  className="text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Apply with Agent
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('signals')}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Read Briefing →
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }
);
