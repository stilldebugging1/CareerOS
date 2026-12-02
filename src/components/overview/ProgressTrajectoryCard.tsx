import React, { useState } from 'react';
import type { BlockId } from '../../types';

export interface StageProgressDatum {
  id: BlockId;
  shortLabel: string;
  fullName: string;
  percent: number;
  barHex: string;
  barClass: string;
  summary: string;
}

export interface TrajectoryPoint extends StageProgressDatum {
  x: number;
  y: number;
}

interface ProgressTrajectoryCardProps {
  studentName: string;
  overallProgress: number;
  stageProgressData: StageProgressDatum[];
  trajectoryPoints: TrajectoryPoint[];
  linePath: string;
  areaPath: string;
  chartWidth: number;
  chartHeight: number;
  padX: number;
  padTop: number;
  padBottom: number;
  usableHeight: number;
  nextMilestoneTitle?: string;
  onNavigate: (block: BlockId) => void;
}

export const ProgressTrajectoryCard: React.FC<ProgressTrajectoryCardProps> = React.memo(
  ({
    studentName,
    overallProgress,
    stageProgressData,
    trajectoryPoints,
    linePath,
    areaPath,
    chartWidth,
    chartHeight,
    padX,
    padTop,
    padBottom,
    usableHeight,
    nextMilestoneTitle,
    onNavigate,
  }) => {
    const [hoveredStageId, setHoveredStageId] = useState<BlockId | null>(null);

    const activeStageTooltip = hoveredStageId
      ? stageProgressData.find((s) => s.id === hoveredStageId)
      : null;

    return (
      <div className="xl:col-span-8 sleek-card rounded-2xl p-6 flex flex-col justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 id="progress-graph-heading" className="text-base font-semibold text-slate-900">
              {studentName && studentName.toLowerCase() !== 'hi'
                ? `${studentName}'s Career Progress Graph`
                : 'Your Career Progress Graph'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Live completion across all 7 execution blocks — click any stage to jump straight to it.
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs text-slate-500">Overall OS Progress</div>
            <div className="text-xl font-semibold font-mono text-blue-700 tabular-nums">
              {overallProgress}%
            </div>
          </div>
        </div>

        {/* Interactive SVG Progress Curve */}
        <div className="relative bg-slate-50/70 border border-slate-200/80 rounded-xl p-3">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-44 overflow-visible"
            role="img"
            aria-label={`Progress graph showing completion percentages across stages: ${stageProgressData
              .map((s) => `${s.fullName} ${s.percent}%`)
              .join(', ')}`}
          >
            <title>CareerOS Stage Progress Graph</title>
            <defs>
              <linearGradient id="progressFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0D9488" stopOpacity="0.02" />
              </linearGradient>
              <linearGradient id="progressStroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="50%" stopColor="#0D9488" />
                <stop offset="100%" stopColor="#4F46E5" />
              </linearGradient>
            </defs>

            {[0, 25, 50, 75, 100].map((tick) => {
              const y = padTop + ((100 - tick) / 100) * usableHeight;
              return (
                <g key={tick}>
                  <line
                    x1={padX}
                    x2={chartWidth - padX}
                    y1={y}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                    strokeWidth="1"
                  />
                  <text
                    x={padX - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono tabular-nums"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            <path d={areaPath} fill="url(#progressFill)" />
            <path
              d={linePath}
              fill="none"
              stroke="url(#progressStroke)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {trajectoryPoints.map((pt) => {
              const isHovered = hoveredStageId === pt.id;
              return (
                <g
                  key={pt.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`${pt.fullName}: ${pt.percent}% complete. ${pt.summary}. Press Enter to open.`}
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setHoveredStageId(pt.id)}
                  onMouseLeave={() => setHoveredStageId(null)}
                  onFocus={() => setHoveredStageId(pt.id)}
                  onBlur={() => setHoveredStageId(null)}
                  onClick={() => onNavigate(pt.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNavigate(pt.id);
                    }
                  }}
                >
                  <line
                    x1={pt.x}
                    x2={pt.x}
                    y1={pt.y}
                    y2={chartHeight - padBottom}
                    stroke={pt.barHex}
                    strokeOpacity={isHovered ? 0.55 : 0.2}
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 6.5 : 5}
                    fill="#FFFFFF"
                    stroke={pt.barHex}
                    strokeWidth="2.5"
                  />
                  <text
                    x={pt.x}
                    y={pt.y - 11}
                    textAnchor="middle"
                    className="fill-slate-800 text-[10px] font-mono font-semibold tabular-nums"
                  >
                    {pt.percent}%
                  </text>
                  <text
                    x={pt.x}
                    y={chartHeight - 6}
                    textAnchor="middle"
                    className="fill-slate-600 text-[10px] font-medium"
                  >
                    {pt.shortLabel}
                  </text>
                </g>
              );
            })}
          </svg>

          <div
            role="status"
            aria-live="polite"
            className="mt-2 pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1"
          >
            {activeStageTooltip ? (
              <>
                <span>
                  <strong className="text-slate-900">{activeStageTooltip.fullName}:</strong>{' '}
                  {activeStageTooltip.summary}
                </span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {activeStageTooltip.percent}% complete · Select node to open
                </span>
              </>
            ) : (
              <>
                <span>Focus, hover, or click any stage point to inspect progress and jump to that block.</span>
                <span className="font-mono text-slate-500 tabular-nums">
                  Next focus: {nextMilestoneTitle ?? 'Set roadmap'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
          {stageProgressData.map((stage) => (
            <button
              key={stage.id}
              type="button"
              onClick={() => onNavigate(stage.id)}
              className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer"
              aria-label={`${stage.fullName}: ${stage.percent}% complete. ${stage.summary}`}
            >
              <div className="text-[11px] font-medium text-slate-700 truncate">
                {stage.shortLabel}
              </div>
              <div className="text-xs font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {stage.percent}%
              </div>
              <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${stage.barClass}`}
                  style={{ width: `${stage.percent}%` }}
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }
);
