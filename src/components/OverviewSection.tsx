import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  Compass,
  Flame,
  FolderKanban,
  Loader2,
  Map,
  Radio,
  RefreshCw,
  Sparkles,
  Trophy,
  UserCheck,
} from 'lucide-react';
import type { BlockId, CareerOSState, CareerSignal } from '../types';
import {
  computeConsistencyBadges,
  computeJobReadiness,
  computeRoadmapProgress,
  getLocalDateKey,
  getRecentDateKeys,
} from '../utils/osHelpers';
import { fetchCareerSignals } from '../services/careerApi';

interface OverviewSectionProps {
  state: CareerOSState;
  onNavigate: (block: BlockId) => void;
  onOpenAgent: (prefillPrompt?: string) => void;
  onCheckInToday: () => void;
  onUpdateSignals: (signals: CareerSignal[]) => void;
}

export const OverviewSection: React.FC<OverviewSectionProps> = ({
  state,
  onNavigate,
  onOpenAgent,
  onCheckInToday,
  onUpdateSignals,
}) => {
  const [hoveredStageId, setHoveredStageId] = useState<BlockId | null>(null);
  const [refreshingSignals, setRefreshingSignals] = useState(false);
  const [signalsError, setSignalsError] = useState<string | null>(null);

  const todayKey = getLocalDateKey();
  const checkedInToday = state.consistency.activeDates.includes(todayKey);

  const { recentDays, activeDateSet, badges, earnedBadgeCount } = useMemo(() => {
    const days = getRecentDateKeys(14);
    const dateSet = new Set(state.consistency.activeDates);
    const computedBadges = computeConsistencyBadges(state);
    return {
      recentDays: days,
      activeDateSet: dateSet,
      badges: computedBadges,
      earnedBadgeCount: computedBadges.filter((b) => b.earned).length,
    };
  }, [state]);

  const handleQuickRefreshSignals = async () => {
    setRefreshingSignals(true);
    setSignalsError(null);
    try {
      const data = await fetchCareerSignals(state, 'All', '');
      if (Array.isArray(data.signals) && data.signals.length > 0) {
        onUpdateSignals(data.signals);
      }
    } catch (err) {
      setSignalsError(err instanceof Error ? err.message : 'Unable to refresh signals.');
    } finally {
      setRefreshingSignals(false);
    }
  };

  // SVG chart dimensions
  const chartWidth = 640;
  const chartHeight = 176;
  const padX = 44;
  const padTop = 22;
  const padBottom = 26;
  const usableWidth = chartWidth - padX * 2;
  const usableHeight = chartHeight - padTop - padBottom;

  const {
    roadmapStats,
    proficientSkills,
    learningSkills,
    skillPercent,
    projectMilestoneTotals,
    buildPercent,
    avgJobReadiness,
    overallProgress,
    activeMilestone,
    stageProgressData,
    trajectoryPoints,
    linePath,
    areaPath,
    journeyNodes,
  } = useMemo(() => {
    const rStats = computeRoadmapProgress(state.roadmap);

    const profSkills = state.skills.filter((s) => s.status === 'proficient');
    const learnSkills = state.skills.filter((s) => s.status === 'learning');
    const skPercent =
      state.skills.length > 0
        ? Math.round(
            ((profSkills.length + learnSkills.length * 0.4) / state.skills.length) * 100
          )
        : 0;

    const shipped = state.projects.filter((p) => p.status === 'shipped');
    const building = state.projects.filter((p) => p.status === 'building');
    const pmTotals = state.projects.reduce(
      (acc, p) => {
        acc.total += p.milestones.length;
        acc.done += p.milestones.filter((m) => m.done).length;
        return acc;
      },
      { total: 0, done: 0 }
    );
    const bPercent =
      pmTotals.total > 0 ? Math.round((pmTotals.done / pmTotals.total) * 100) : 0;

    const dPercent = Math.min(
      100,
      (state.profile.targetTrack ? 50 : 0) +
        (state.profile.interests.length > 0 ? 25 : 0) +
        (state.profile.strengths.length > 0 ? 25 : 0)
    );

    const activeOpps = state.opportunities.filter((o) => o.status !== 'exploring');
    const submittedOpps = state.opportunities.filter((o) => o.status === 'submitted');
    const oppsPercent =
      state.opportunities.length > 0
        ? Math.min(
            100,
            Math.round(
              ((submittedOpps.length * 1.2 + activeOpps.length * 0.6) /
                Math.max(2, state.opportunities.length * 0.6)) *
                100
            )
          )
        : 0;

    const resProjects = state.projects.filter((p) => p.includeInResume);
    const identityChecks = [
      Boolean(state.identity.headline.trim()),
      Boolean(state.identity.bio.trim()),
      Boolean(state.identity.elevatorPitch.trim()),
      state.identity.experiences.length > 0,
      resProjects.length >= 2,
    ];
    const idPercent = Math.round(
      (identityChecks.filter(Boolean).length / identityChecks.length) * 100
    );

    const jobScores = state.jobs.map((j) => computeJobReadiness(j, state).percent);
    const avgReadiness =
      jobScores.length > 0
        ? Math.round(jobScores.reduce((sum, val) => sum + val, 0) / jobScores.length)
        : 0;

    const activeJobs = state.jobs.filter((j) => j.stage !== 'Saved').length;
    const totalProgress = Math.round(
      (dPercent +
        rStats.percent +
        skPercent +
        bPercent +
        oppsPercent +
        idPercent +
        avgReadiness) /
        7
    );

    const actMilestone =
      state.roadmap.find((m) => m.status === 'in_progress') ?? state.roadmap[0];
    const nextOpp =
      state.opportunities.find((o) => o.status === 'preparing') ?? state.opportunities[0];
    const topJob =
      state.jobs.find((j) => j.stage === 'Interviewing') ?? state.jobs[0];
    const topJobFit = topJob ? computeJobReadiness(topJob, state) : null;

    const stages: Array<{
      id: BlockId;
      shortLabel: string;
      fullName: string;
      percent: number;
      barHex: string;
      barClass: string;
      summary: string;
    }> = [
      {
        id: 'discover',
        shortLabel: 'Discover',
        fullName: 'Discover',
        percent: dPercent,
        barHex: '#2563EB',
        barClass: 'bg-blue-600',
        summary: `Track locked: ${state.profile.targetTrack}`,
      },
      {
        id: 'roadmap',
        shortLabel: 'Roadmap',
        fullName: 'Roadmap',
        percent: rStats.percent,
        barHex: '#0D9488',
        barClass: 'bg-teal-600',
        summary: `${rStats.completedTasks}/${rStats.totalTasks} tasks complete`,
      },
      {
        id: 'learn',
        shortLabel: 'Learn',
        fullName: 'Learn & Upskill',
        percent: skPercent,
        barHex: '#059669',
        barClass: 'bg-emerald-600',
        summary: `${profSkills.length} proficient, ${learnSkills.length} learning`,
      },
      {
        id: 'build',
        shortLabel: 'Build',
        fullName: 'Build & Showcase',
        percent: bPercent,
        barHex: '#4F46E5',
        barClass: 'bg-indigo-600',
        summary: `${shipped.length} shipped, ${building.length} building`,
      },
      {
        id: 'opportunities',
        shortLabel: 'Opps',
        fullName: 'Opportunities',
        percent: oppsPercent,
        barHex: '#D97706',
        barClass: 'bg-amber-600',
        summary: `${activeOpps.length} active submissions`,
      },
      {
        id: 'identity',
        shortLabel: 'Identity',
        fullName: 'Professional Identity',
        percent: idPercent,
        barHex: '#0891B2',
        barClass: 'bg-cyan-600',
        summary: `${resProjects.length} synced resume projects`,
      },
      {
        id: 'jobs',
        shortLabel: 'Jobs',
        fullName: 'Internships & Jobs',
        percent: avgReadiness,
        barHex: '#E11D48',
        barClass: 'bg-rose-600',
        summary: `${activeJobs} applied/interviewing · ${avgReadiness}% avg fit`,
      },
    ];

    const points = stages.map((stage, idx) => {
      const x = padX + (idx / Math.max(1, stages.length - 1)) * usableWidth;
      const y = padTop + ((100 - stage.percent) / 100) * usableHeight;
      return { ...stage, x, y };
    });

    const line = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${points[points.length - 1].x.toFixed(1)} ${(
      chartHeight - padBottom
    ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(chartHeight - padBottom).toFixed(1)} Z`;

    const nodes: Array<{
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
    }> = [
      {
        id: 'discover',
        name: 'Discover',
        question: 'Where should I start?',
        liveMetric: state.profile.targetTrack,
        detail: `${state.discoveredTracks.length} career tracks mapped to your strengths`,
        progress: dPercent,
        icon: Compass,
        cardClass: 'bg-blue-50/85 border-blue-200 hover:bg-blue-50 hover:border-blue-300',
        iconBoxClass: 'bg-blue-600 text-white',
        barColorClass: 'bg-blue-600',
        ctaClass: 'text-blue-800',
      },
      {
        id: 'roadmap',
        name: 'Roadmap',
        question: "What's next?",
        liveMetric: `${rStats.percent}% complete`,
        detail: `${rStats.completedTasks} of ${rStats.totalTasks} milestone actions finished`,
        progress: rStats.percent,
        icon: Map,
        cardClass: 'bg-teal-50/85 border-teal-200 hover:bg-teal-50 hover:border-teal-300',
        iconBoxClass: 'bg-teal-600 text-white',
        barColorClass: 'bg-teal-600',
        ctaClass: 'text-teal-800',
      },
      {
        id: 'learn',
        name: 'Learn & Upskill',
        question: 'What should I learn?',
        liveMetric: `${profSkills.length}/${state.skills.length} proficient`,
        detail: `${learnSkills.length} active focus skills closing role gaps`,
        progress: skPercent,
        icon: BookOpen,
        cardClass: 'bg-emerald-50/85 border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300',
        iconBoxClass: 'bg-emerald-600 text-white',
        barColorClass: 'bg-emerald-600',
        ctaClass: 'text-emerald-800',
      },
      {
        id: 'build',
        name: 'Build & Showcase',
        question: 'What can I create?',
        liveMetric: `${shipped.length} shipped · ${state.projects.length} total`,
        detail: 'Synced directly into your resume & portfolio',
        progress: bPercent,
        icon: FolderKanban,
        cardClass: 'bg-indigo-50/85 border-indigo-200 hover:bg-indigo-50 hover:border-indigo-300',
        iconBoxClass: 'bg-indigo-600 text-white',
        barColorClass: 'bg-indigo-600',
        ctaClass: 'text-indigo-800',
      },
      {
        id: 'opportunities',
        name: 'Opportunities',
        question: 'Where can I participate?',
        liveMetric: `${activeOpps.length} active`,
        detail: nextOpp ? `Next: ${nextOpp.title}` : 'Browse hackathons & grants',
        progress: oppsPercent,
        icon: Trophy,
        cardClass: 'bg-amber-50/85 border-amber-200 hover:bg-amber-50 hover:border-amber-300',
        iconBoxClass: 'bg-amber-600 text-white',
        barColorClass: 'bg-amber-600',
        ctaClass: 'text-amber-900',
      },
      {
        id: 'identity',
        name: 'Professional Identity',
        question: 'How do I present myself?',
        liveMetric: `${resProjects.length} resume projects`,
        detail: 'Live resume, portfolio bio & recruiter outreach',
        progress: idPercent,
        icon: UserCheck,
        cardClass: 'bg-cyan-50/85 border-cyan-200 hover:bg-cyan-50 hover:border-cyan-300',
        iconBoxClass: 'bg-cyan-700 text-white',
        barColorClass: 'bg-cyan-700',
        ctaClass: 'text-cyan-900',
      },
      {
        id: 'jobs',
        name: 'Internships & Jobs',
        question: 'How do I get selected?',
        liveMetric: `${state.jobs.length} roles tracked`,
        detail:
          topJob && topJobFit
            ? `${topJob.company} (${topJob.stage}) · ${topJobFit.percent}% fit`
            : 'Track roles & run mock interviews',
        progress: avgReadiness,
        icon: Briefcase,
        cardClass: 'bg-rose-50/85 border-rose-200 hover:bg-rose-50 hover:border-rose-300',
        iconBoxClass: 'bg-rose-600 text-white',
        barColorClass: 'bg-rose-600',
        ctaClass: 'text-rose-900',
      },
      {
        id: 'agent',
        name: 'AI Career Agent',
        question: 'Make everything connected',
        liveMetric: 'Live OS Copilot',
        detail: 'Audits gaps & updates modules in one click',
        progress: totalProgress,
        icon: Sparkles,
        cardClass: 'bg-slate-900 text-white border-slate-800 hover:bg-slate-800 hover:border-slate-700',
        iconBoxClass: 'bg-sky-400 text-slate-950',
        barColorClass: 'bg-sky-400',
        ctaClass: 'text-sky-300',
      },
    ];

    return {
      roadmapStats: rStats,
      proficientSkills: profSkills,
      learningSkills: learnSkills,
      skillPercent: skPercent,
      projectMilestoneTotals: pmTotals,
      buildPercent: bPercent,
      avgJobReadiness: avgReadiness,
      overallProgress: totalProgress,
      activeMilestone: actMilestone,
      stageProgressData: stages,
      trajectoryPoints: points,
      linePath: line,
      areaPath: area,
      journeyNodes: nodes,
    };
  }, [state, usableWidth, usableHeight]);

  const activeStageTooltip = hoveredStageId
    ? stageProgressData.find((s) => s.id === hoveredStageId)
    : null;

  return (
    <div className="space-y-8">
      {/* Sleek Midnight Editorial Hero Banner */}
      <section
        aria-label="Student Career Summary"
        className="relative overflow-hidden bg-gradient-to-br from-[#0B1220] via-[#111C33] to-[#13263E] text-white rounded-2xl p-6 lg:p-8 border border-slate-800 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full bg-teal-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-28 -bottom-24 w-64 h-64 rounded-full bg-blue-500/15 blur-3xl"
        />

        <div className="relative space-y-2.5 max-w-2xl">
          <div className="text-xs font-medium text-slate-300 tracking-wide">
            Active North Star · {state.profile.university} · Class of {state.profile.graduationYear}
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-white text-balance">
            {state.profile.name}, your ecosystem is aligned toward{' '}
            <span className="text-teal-300">{state.profile.targetTrack}</span>
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Every skill you verify, project you ship, and milestone you check off updates your progress graph, consistency streak, resume readiness, and internship match scores automatically.
          </p>
        </div>

        <div className="relative flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              onOpenAgent(
                'Review my current CareerOS state and tell me the single highest-leverage action I should take this week.'
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-gradient-to-r from-blue-600 to-teal-500 text-white text-sm font-medium rounded-lg hover:from-blue-500 hover:to-teal-400 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Run Weekly OS Audit
          </button>
          <button
            type="button"
            onClick={() => onNavigate('roadmap')}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white/10 border border-white/15 text-white text-sm font-medium rounded-lg hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Roadmap
          </button>
        </div>
      </section>

      {/* Person's Progress Graph + Readiness Breakdown */}
      <section aria-labelledby="progress-graph-heading" className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Trajectory & Stage Graph */}
        <div className="xl:col-span-8 sleek-card rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 id="progress-graph-heading" className="text-base font-semibold text-slate-900">
                {state.profile.name && state.profile.name.toLowerCase() !== 'hi'
                  ? `${state.profile.name}'s Career Progress Graph`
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

              {/* Horizontal Gridlines */}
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

              {/* Smooth Area & Line */}
              <path d={areaPath} fill="url(#progressFill)" />
              <path
                d={linePath}
                fill="none"
                stroke="url(#progressStroke)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Stage Nodes & Labels */}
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

            {/* Accessible Live Stage Detail Bar */}
            <div className="mt-2 pt-2.5 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
              {activeStageTooltip ? (
                <>
                  <span>
                    <strong className="text-slate-900">{activeStageTooltip.fullName}:</strong>{' '}
                    {activeStageTooltip.summary}
                  </span>
                  <span className="font-mono font-semibold text-blue-700 tabular-nums">
                    {activeStageTooltip.percent}% complete · Click node to open
                  </span>
                </>
              ) : (
                <>
                  <span>Hover or click any stage point to inspect progress and jump to that block.</span>
                  <span className="font-mono text-slate-500 tabular-nums">
                    Next focus: {activeMilestone ? activeMilestone.title : 'Set roadmap'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Clickable Horizontal Stage Bars for Keyboard & Screen Reader Accessibility */}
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

        {/* Right: Quick Action Progress Summary */}
        <div className="xl:col-span-4 sleek-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Milestones & Readiness</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Live totals calculated from your active workspace.
              </p>
            </div>

            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Roadmap Tasks</span>
                  <span className="font-mono font-semibold text-teal-700 tabular-nums">
                    {roadmapStats.completedTasks}/{roadmapStats.totalTasks} ({roadmapStats.percent}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-600 rounded-full transition-all duration-300"
                    style={{ width: `${roadmapStats.percent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Skills Verified</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {proficientSkills.length}/{state.skills.length} ({skillPercent}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                    style={{ width: `${skillPercent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Build Milestones</span>
                  <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                    {projectMilestoneTotals.done}/{projectMilestoneTotals.total} ({buildPercent}%)
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                    style={{ width: `${buildPercent}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Average Internship Fit</span>
                  <span className="font-mono font-semibold text-rose-700 tabular-nums">
                    {avgJobReadiness}% across {state.jobs.length} roles
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-600 rounded-full transition-all duration-300"
                    style={{ width: `${avgJobReadiness}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Next up: <strong className="text-slate-900">{activeMilestone?.title ?? 'Explore tracks'}</strong>
            </span>
            <button
              type="button"
              onClick={() => onNavigate(activeMilestone ? activeMilestone.linkedModule : 'discover')}
              className="font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Continue →
            </button>
          </div>
        </div>
      </section>

      {/* Streak & Consistency Badges */}
      <section
        aria-labelledby="consistency-heading"
        className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch"
      >
        {/* Daily Momentum & 14-Day Streak Strip */}
        <div className="xl:col-span-5 sleek-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="consistency-heading" className="text-base font-semibold text-slate-900">
                Streak & Daily Consistency
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Every task, skill verification, or check-in extends your daily streak.
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-amber-600" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
              <div className="text-[11px] font-medium text-amber-900">Current Streak</div>
              <div className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {state.consistency.currentStreakDays}d
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-medium text-slate-600">Best Streak</div>
              <div className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {state.consistency.bestStreakDays}d
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-medium text-slate-600">Actions Logged</div>
              <div className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {state.consistency.totalActionsLogged}
              </div>
            </div>
          </div>

          {/* 14-Day Consistency Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-medium">Last 14 Days Activity</span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {recentDays.filter((d) => activeDateSet.has(d)).length}/14 active days
              </span>
            </div>
            <div
              className="grid grid-cols-7 gap-2"
              role="list"
              aria-label="14-day career consistency tracker"
            >
              {recentDays.map((dateKey) => {
                const isActive = activeDateSet.has(dateKey);
                const isToday = dateKey === todayKey;
                const dayNum = dateKey.slice(-2);
                return (
                  <div
                    key={dateKey}
                    role="listitem"
                    title={`${dateKey}: ${isActive ? 'Active' : 'No activity'}`}
                    aria-label={`${dateKey}: ${isActive ? 'Completed career activity' : 'Inactive'}`}
                    className={`h-8 rounded-lg border flex items-center justify-center text-[11px] font-mono tabular-nums transition-colors ${
                      isActive
                        ? 'bg-emerald-600 border-emerald-700 text-white font-semibold'
                        : isToday
                          ? 'bg-amber-50 border-amber-300 text-amber-900 font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    {dayNum}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              {checkedInToday
                ? 'Today is logged toward your streak.'
                : 'Log today to keep your streak climbing.'}
            </span>
            <button
              type="button"
              onClick={onCheckInToday}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                checkedInToday
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              {checkedInToday ? 'Checked In Today' : 'Check In Today'}
            </button>
          </div>
        </div>

        {/* Consistency Badges Showcase */}
        <div className="xl:col-span-7 sleek-card rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Consistency Badges
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Earned automatically as you maintain daily streaks, verify skills, and ship proof.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums shrink-0">
              {earnedBadgeCount}/{badges.length} unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 transition-colors ${
                  badge.earned
                    ? 'bg-blue-50/60 border-blue-200'
                    : 'bg-slate-50/70 border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        badge.earned
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {badge.earned ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Award className="w-4 h-4" />
                      )}
                    </span>
                    <span className="text-xs font-bold text-slate-900 leading-tight">
                      {badge.title}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 leading-snug">
                  {badge.criteria}
                </p>

                <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
                  <span
                    className={`font-semibold ${
                      badge.earned ? 'text-blue-800' : 'text-slate-500'
                    }`}
                  >
                    {badge.earned ? 'Earned' : 'In Progress'}
                  </span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {badge.progressLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Career Signals — Relevant Current Tech Updates */}
      <section aria-labelledby="signals-preview-heading" className="sleek-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0 mt-0.5">
              <Radio className="w-4 h-4 text-sky-700" />
            </div>
            <div>
              <h2 id="signals-preview-heading" className="text-base font-semibold text-slate-900">
                Career Signals · Relevant Tech Updates
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Current ecosystem shifts curated for {state.profile.targetTrack} and mapped directly to your next moves.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleQuickRefreshSignals}
              disabled={refreshingSignals}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {refreshingSignals ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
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
          {state.careerSignals.slice(0, 3).map((signal) => (
            <article
              key={signal.id}
              className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-sky-800">{signal.category}</span>
                  <span className="font-mono text-slate-500 tabular-nums">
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

      {/* The 8 Colored & Accessible Building Blocks Grid */}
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
                      <Icon className="w-4 h-4" />
                    </span>
                  </div>

                  <div
                    className={`text-sm font-semibold tabular-nums ${
                      isDark ? 'text-sky-300' : 'text-slate-800'
                    }`}
                  >
                    {node.liveMetric}
                  </div>

                  {/* Thin stage progress bar */}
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
                  <span className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap shrink-0 ${node.ctaClass}`}>
                    Open
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
