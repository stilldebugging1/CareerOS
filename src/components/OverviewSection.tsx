import React, { useCallback, useMemo, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Compass,
  FolderKanban,
  Map,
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
import {
  ProgressTrajectoryCard,
  type StageProgressDatum,
  type TrajectoryPoint,
} from './overview/ProgressTrajectoryCard';
import { ConsistencyBadgesPanel } from './overview/ConsistencyBadgesPanel';
import { CareerSignalsPreview } from './overview/CareerSignalsPreview';
import { BuildingBlocksGrid, type JourneyNodeItem } from './overview/BuildingBlocksGrid';

interface OverviewSectionProps {
  state: CareerOSState;
  onNavigate: (block: BlockId) => void;
  onOpenAgent: (prefillPrompt?: string) => void;
  onCheckInToday: () => void;
  onUpdateSignals: (signals: CareerSignal[]) => void;
}

const CHART_WIDTH = 640;
const CHART_HEIGHT = 176;
const PAD_X = 44;
const PAD_TOP = 22;
const PAD_BOTTOM = 26;
const USABLE_WIDTH = CHART_WIDTH - PAD_X * 2;
const USABLE_HEIGHT = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

export const OverviewSection: React.FC<OverviewSectionProps> = React.memo(
  ({ state, onNavigate, onOpenAgent, onCheckInToday, onUpdateSignals }) => {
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

    const handleQuickRefreshSignals = useCallback(async () => {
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
    }, [state, onUpdateSignals]);

    const {
      roadmapStats,
      proficientSkills,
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

      const stages: StageProgressDatum[] = [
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

      const points: TrajectoryPoint[] = stages.map((stage, idx) => {
        const x = PAD_X + (idx / Math.max(1, stages.length - 1)) * USABLE_WIDTH;
        const y = PAD_TOP + ((100 - stage.percent) / 100) * USABLE_HEIGHT;
        return { ...stage, x, y };
      });

      const line = points
        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ');
      const area = `${line} L ${points[points.length - 1].x.toFixed(1)} ${(
        CHART_HEIGHT - PAD_BOTTOM
      ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(CHART_HEIGHT - PAD_BOTTOM).toFixed(1)} Z`;

      const nodes: JourneyNodeItem[] = [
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
          cardClass:
            'bg-emerald-50/85 border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300',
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
          cardClass:
            'bg-slate-900 text-white border-slate-800 hover:bg-slate-800 hover:border-slate-700',
          iconBoxClass: 'bg-sky-400 text-slate-950',
          barColorClass: 'bg-sky-400',
          ctaClass: 'text-sky-300',
        },
      ];

      return {
        roadmapStats: rStats,
        proficientSkills: profSkills,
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
    }, [state]);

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
              <Sparkles className="w-4 h-4" aria-hidden="true" />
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

        {/* Progress Graph + Readiness Breakdown */}
        <section
          aria-labelledby="progress-graph-heading"
          className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch"
        >
          <ProgressTrajectoryCard
            studentName={state.profile.name}
            overallProgress={overallProgress}
            stageProgressData={stageProgressData}
            trajectoryPoints={trajectoryPoints}
            linePath={linePath}
            areaPath={areaPath}
            chartWidth={CHART_WIDTH}
            chartHeight={CHART_HEIGHT}
            padX={PAD_X}
            padTop={PAD_TOP}
            padBottom={PAD_BOTTOM}
            usableHeight={USABLE_HEIGHT}
            nextMilestoneTitle={activeMilestone?.title}
            onNavigate={onNavigate}
          />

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
                Next up:{' '}
                <strong className="text-slate-900">
                  {activeMilestone?.title ?? 'Explore tracks'}
                </strong>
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

        <ConsistencyBadgesPanel
          consistency={state.consistency}
          todayKey={todayKey}
          checkedInToday={checkedInToday}
          recentDays={recentDays}
          activeDateSet={activeDateSet}
          badges={badges}
          earnedBadgeCount={earnedBadgeCount}
          onCheckInToday={onCheckInToday}
        />

        <CareerSignalsPreview
          targetTrack={state.profile.targetTrack}
          signals={state.careerSignals}
          refreshingSignals={refreshingSignals}
          signalsError={signalsError}
          onRefreshSignals={handleQuickRefreshSignals}
          onNavigate={onNavigate}
          onOpenAgent={onOpenAgent}
        />

        <BuildingBlocksGrid journeyNodes={journeyNodes} onNavigate={onNavigate} />
      </div>
    );
  }
);
