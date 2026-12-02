import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { BlockId } from '../../types';

export interface JourneyNodeItem {
  id: BlockId;
  name: string;
  question: string;
  liveMetric: string;
  detail: string;
  progress: number;
  icon: React.ComponentType<{ className?: string }>;
  cardClass: string;
  iconBoxClass: string;
  barColorClass: string;
  ctaClass: string;
}

interface BuildingBlocksGridProps {
  journeyNodes: JourneyNodeItem[];
  onNavigate: (block: BlockId) => void;
}

export const BuildingBlocksGrid: React.FC<BuildingBlocksGridProps> = React.memo(
  ({ journeyNodes, onNavigate }) => {
    return (
      <section aria-labelledby="blocks-heading" className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 id="blocks-heading" className="text-lg font-semibold text-slate-900">
              Your 8 Connected Building Blocks
            </h2>
            <p className="text-sm text-slate-600">
              Color-coded stages of your student journey—select any block to work inside it.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {journeyNodes.map((node) => {
            const Icon = node.icon;
            const isDark = node.id === 'agent';
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => onNavigate(node.id)}
                aria-label={`${node.name} — ${node.question}. Current status: ${node.liveMetric}. ${node.detail}.`}
                className={`group text-left border rounded-xl p-5 min-h-[192px] transition-all duration-150 flex flex-col justify-between gap-4 cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:shadow-md ${node.cardClass}`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3
                        className={`text-xl font-bold tracking-tight leading-snug ${
                          isDark ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {node.name}
                      </h3>
                      <p
                        className={`mt-0.5 text-xs font-medium ${
                          isDark ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {node.question}
                      </p>
                    </div>
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-xs transition-transform duration-150 group-hover:scale-105 ${node.iconBoxClass}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>

                  <div
                    className={`text-sm font-semibold tabular-nums ${
                      isDark ? 'text-sky-300' : 'text-slate-800'
                    }`}
                  >
                    {node.liveMetric}
                  </div>

                  <div
                    className={`h-1.5 w-full rounded-full overflow-hidden ${
                      isDark ? 'bg-slate-800' : 'bg-white/90 border border-slate-200/60'
                    }`}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${node.barColorClass}`}
                      style={{ width: `${node.progress}%` }}
                    />
                  </div>
                </div>

                <div
                  className={`pt-3 border-t flex items-center justify-between gap-2 text-xs ${
                    isDark ? 'border-slate-800 text-slate-300' : 'border-slate-900/10 text-slate-700'
                  }`}
                >
                  <span className="truncate">{node.detail}</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 ${node.ctaClass}`}
                  >
                    Open
                    <ArrowRight
                      className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }
);
