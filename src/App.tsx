import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Compass,
  FolderKanban,
  LayoutGrid,
  Map,
  Menu,
  Radio,
  RotateCcw,
  Sparkles,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { INITIAL_CAREER_OS_STATE } from './data/initialState';
import type {
  AgentMessage,
  AgentSuggestedAction,
  ApplicationStage,
  BlockId,
  CareerOSState,
  CareerSignal,
  DiscoveredTrack,
  JobApplication,
  OpportunityItem,
  ProfessionalIdentity,
  ProjectItem,
  RoadmapMilestone,
  SkillItem,
  SkillStatus,
} from './types';
import {
  applyAgentActionToState,
  computeStreakFromDates,
  getLocalDateKey,
  recordDailyActivity,
} from './utils/osHelpers';
import { OverviewSection } from './components/OverviewSection';

const DiscoverSection = lazy(() =>
  import('./components/DiscoverSection').then((m) => ({ default: m.DiscoverSection }))
);
const RoadmapSection = lazy(() =>
  import('./components/RoadmapSection').then((m) => ({ default: m.RoadmapSection }))
);
const LearnSection = lazy(() =>
  import('./components/LearnSection').then((m) => ({ default: m.LearnSection }))
);
const BuildSection = lazy(() =>
  import('./components/BuildSection').then((m) => ({ default: m.BuildSection }))
);
const OpportunitiesSection = lazy(() =>
  import('./components/OpportunitiesSection').then((m) => ({ default: m.OpportunitiesSection }))
);
const IdentitySection = lazy(() =>
  import('./components/IdentitySection').then((m) => ({ default: m.IdentitySection }))
);
const JobsSection = lazy(() =>
  import('./components/JobsSection').then((m) => ({ default: m.JobsSection }))
);
const SignalsSection = lazy(() =>
  import('./components/SignalsSection').then((m) => ({ default: m.SignalsSection }))
);
const AgentPanel = lazy(() =>
  import('./components/AgentPanel').then((m) => ({ default: m.AgentPanel }))
);

const STORAGE_KEY = 'careeros_state_v1';

interface NavItem {
  id: BlockId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Command Center', icon: LayoutGrid, accentClass: 'text-sky-400' },
  { id: 'discover', label: 'Discover', icon: Compass, accentClass: 'text-blue-400' },
  { id: 'roadmap', label: 'Roadmap', icon: Map, accentClass: 'text-teal-400' },
  { id: 'learn', label: 'Learn & Upskill', icon: BookOpen, accentClass: 'text-emerald-400' },
  { id: 'build', label: 'Build & Showcase', icon: FolderKanban, accentClass: 'text-indigo-400' },
  { id: 'opportunities', label: 'Opportunities', icon: Trophy, accentClass: 'text-amber-400' },
  { id: 'identity', label: 'Professional Identity', icon: UserCheck, accentClass: 'text-cyan-400' },
  { id: 'jobs', label: 'Internships & Jobs', icon: Briefcase, accentClass: 'text-rose-400' },
  { id: 'signals', label: 'Career Signals', icon: Radio, accentClass: 'text-sky-400' },
  { id: 'agent', label: 'AI Career Agent', icon: Sparkles, accentClass: 'text-sky-300' },
];

function loadInitialState(): CareerOSState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_CAREER_OS_STATE;
    const parsed = JSON.parse(raw) as Partial<CareerOSState>;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.skills)) {
      return INITIAL_CAREER_OS_STATE;
    }
    const merged: CareerOSState = {
      ...INITIAL_CAREER_OS_STATE,
      ...parsed,
      consistency:
        parsed.consistency && Array.isArray(parsed.consistency.activeDates)
          ? parsed.consistency
          : INITIAL_CAREER_OS_STATE.consistency,
      careerSignals:
        Array.isArray(parsed.careerSignals) && parsed.careerSignals.length > 0
          ? parsed.careerSignals
          : INITIAL_CAREER_OS_STATE.careerSignals,
    };

    const recalculated = computeStreakFromDates(merged.consistency.activeDates);
    merged.consistency = {
      ...merged.consistency,
      currentStreakDays: recalculated.currentStreakDays,
      bestStreakDays: Math.max(
        merged.consistency.bestStreakDays,
        recalculated.bestStreakDays
      ),
    };

    if (merged.profile.name === 'Maya Lin') {
      merged.profile = {
        ...merged.profile,
        name: 'Hi',
        email:
          merged.profile.email === 'maya.lin@berkeley.edu'
            ? 'student@berkeley.edu'
            : merged.profile.email,
      };
    }
    if (merged.identity) {
      merged.identity = {
        ...merged.identity,
        githubHandle:
          merged.identity.githubHandle === 'github.com/mayalin'
            ? 'github.com/student'
            : merged.identity.githubHandle,
        linkedinHandle:
          merged.identity.linkedinHandle === 'linkedin.com/in/mayalin-berkeley'
            ? 'linkedin.com/in/student-berkeley'
            : merged.identity.linkedinHandle,
        portfolioSlug:
          merged.identity.portfolioSlug === 'mayalin.dev'
            ? 'portfolio.dev'
            : merged.identity.portfolioSlug,
        elevatorPitch: merged.identity.elevatorPitch.replace(/^I’m Maya,\s*/i, 'I’m '),
      };
    }
    return merged;
  } catch {
    return INITIAL_CAREER_OS_STATE;
  }
}

export default function App() {
  const [state, setState] = useState<CareerOSState>(loadInitialState);
  const [activeBlock, setActiveBlock] = useState<BlockId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [agentDrawerOpen, setAgentDrawerOpen] = useState(false);
  const [agentPrefill, setAgentPrefill] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);

  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // Ignore quota errors
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const flushState = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // Ignore quota errors
      }
    };
    window.addEventListener('beforeunload', flushState);
    window.addEventListener('pagehide', flushState);
    return () => {
      window.removeEventListener('beforeunload', flushState);
      window.removeEventListener('pagehide', flushState);
    };
  }, []);

  useEffect(() => {
    if (!mobileNavOpen && !agentDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (agentDrawerOpen) setAgentDrawerOpen(false);
        if (mobileNavOpen) setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen, agentDrawerOpen]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const handleNavigate = (block: BlockId) => {
    setActiveBlock(block);
    setMobileNavOpen(false);
    if (block === 'agent') {
      setAgentDrawerOpen(false);
    }
  };

  const handleOpenAgent = (prefillPrompt?: string) => {
    if (prefillPrompt) {
      setAgentPrefill(prefillPrompt);
    }
    if (activeBlock !== 'agent') {
      setAgentDrawerOpen(true);
    }
  };

  // Connected OS Mutations
  const handleUpdateProfile = (patch: Partial<CareerOSState['profile']>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  };

  const handleSetDiscoveredTracks = (tracks: DiscoveredTrack[]) => {
    setState((prev) => ({ ...prev, discoveredTracks: tracks }));
  };

  const handleAdoptTrack = (track: DiscoveredTrack) => {
    setState((prev) => {
      const existingNames = new Set(prev.skills.map((s) => s.name.toLowerCase()));
      const newSkills: SkillItem[] = track.coreSkills
        .filter((skillName) => !existingNames.has(skillName.toLowerCase()))
        .map((skillName, idx) => ({
          id: `sk-track-${Date.now()}-${idx}`,
          name: skillName,
          category: track.title,
          status: 'learning',
          priority: 'core',
          estimatedHours: 14,
          completedHours: 0,
          resourceTitle: `${track.title}: ${skillName} Study Path`,
          resourceType: 'Course',
          deliverable: `Build proof-of-work demonstrating ${skillName}`,
        }));

      return {
        ...prev,
        profile: { ...prev.profile, targetTrack: track.title },
        skills: [...prev.skills, ...newSkills],
        consistency: recordDailyActivity(prev.consistency),
      };
    });
    showNotice(`Adopted "${track.title}" across your CareerOS Roadmap, Skills, and Opportunities.`);
  };

  const handleToggleRoadmapTask = (milestoneId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      roadmap: prev.roadmap.map((ms) => {
        if (ms.id !== milestoneId) return ms;
        const nextTasks = ms.tasks.map((t) =>
          t.id === taskId ? { ...t, done: !t.done } : t
        );
        const allDone = nextTasks.length > 0 && nextTasks.every((t) => t.done);
        const anyDone = nextTasks.some((t) => t.done);
        return {
          ...ms,
          tasks: nextTasks,
          status: allDone ? 'completed' : anyDone ? 'in_progress' : 'upcoming',
        };
      }),
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleAddMilestone = (milestone: RoadmapMilestone) => {
    setState((prev) => ({
      ...prev,
      roadmap: [...prev.roadmap, milestone],
      consistency: recordDailyActivity(prev.consistency),
    }));
    showNotice(`Added milestone "${milestone.title}" to Roadmap.`);
  };

  const handleReplaceRoadmap = (milestones: RoadmapMilestone[]) => {
    setState((prev) => ({
      ...prev,
      roadmap: milestones,
      consistency: recordDailyActivity(prev.consistency),
    }));
    showNotice(`Recalibrated ${milestones.length} milestones for ${state.profile.targetTrack}.`);
  };

  const handleUpdateSkillStatus = (skillId: string, status: SkillStatus) => {
    setState((prev) => ({
      ...prev,
      skills: prev.skills.map((s) =>
        s.id === skillId
          ? {
              ...s,
              status,
              completedHours:
                status === 'proficient'
                  ? s.estimatedHours
                  : status === 'learning'
                    ? Math.max(s.completedHours, Math.round(s.estimatedHours / 2))
                    : 0,
            }
          : s
      ),
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleAddSkill = (skill: SkillItem) => {
    setState((prev) => ({
      ...prev,
      skills: [...prev.skills, skill],
      consistency: recordDailyActivity(prev.consistency),
    }));
    showNotice(`Added "${skill.name}" to Learn & Upskill.`);
  };

  const handleToggleProjectMilestone = (projectId: string, milestoneId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          milestones: p.milestones.map((m) =>
            m.id === milestoneId ? { ...m, done: !m.done } : m
          ),
        };
      }),
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleUpdateProjectStatus = (projectId: string, status: ProjectItem['status']) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleToggleIncludeInResume = (projectId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId ? { ...p, includeInResume: !p.includeInResume } : p
      ),
    }));
  };

  const handleAddProject = (project: ProjectItem) => {
    setState((prev) => ({
      ...prev,
      projects: [project, ...prev.projects],
      consistency: recordDailyActivity(prev.consistency),
    }));
    showNotice(`Added "${project.title}" to Build & Showcase.`);
  };

  const handleUpdateOpportunityStatus = (
    id: string,
    status: OpportunityItem['status']
  ) => {
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) => (o.id === id ? { ...o, status } : o)),
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleSaveOpportunityPitch = (id: string, pitch: string) => {
    setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) =>
        o.id === id ? { ...o, aiPitchAngle: pitch } : o
      ),
    }));
  };

  const handleUpdateIdentity = (patch: Partial<ProfessionalIdentity>) => {
    setState((prev) => ({
      ...prev,
      identity: { ...prev.identity, ...patch },
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleUpdateJobStage = (jobId: string, stage: ApplicationStage) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === jobId ? { ...j, stage } : j)),
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleAddJob = (job: JobApplication) => {
    setState((prev) => ({
      ...prev,
      jobs: [job, ...prev.jobs],
      consistency: recordDailyActivity(prev.consistency),
    }));
    showNotice(`Added ${job.company} — ${job.role} to Internships & Jobs.`);
  };

  const handleSaveJobStrategy = (jobId: string, strategy: string) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === jobId ? { ...j, aiPrepStrategy: strategy } : j
      ),
    }));
  };

  const handleAppendAgentMessages = (
    userMsg: AgentMessage,
    assistantMsg: AgentMessage
  ) => {
    setState((prev) => ({
      ...prev,
      agentMessages: [...prev.agentMessages, userMsg, assistantMsg],
      consistency: recordDailyActivity(prev.consistency),
    }));
  };

  const handleCheckInToday = () => {
    const alreadyCheckedIn = state.consistency.activeDates.includes(getLocalDateKey());
    setState((prev) => ({
      ...prev,
      consistency: recordDailyActivity(prev.consistency),
    }));
    showNotice(
      alreadyCheckedIn
        ? 'Daily consistency logged — keep your momentum going.'
        : 'Checked in for today! Your CareerOS streak is updated.'
    );
  };

  const handleUpdateSignals = (signals: CareerSignal[]) => {
    setState((prev) => ({
      ...prev,
      careerSignals: signals,
      consistency: recordDailyActivity(prev.consistency),
    }));
    showNotice(`Loaded ${signals.length} live Career Signals for ${state.profile.targetTrack}.`);
  };

  const handleApplyAgentAction = (messageId: string, action: AgentSuggestedAction) => {
    setState((prev) => {
      const updated = applyAgentActionToState(prev, action);
      return {
        ...updated,
        agentMessages: updated.agentMessages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                suggestedActions: m.suggestedActions?.map((a) =>
                  a.id === action.id ? { ...a, applied: true } : a
                ),
              }
            : m
        ),
      };
    });
    showNotice(`Applied "${action.label}" to your CareerOS workspace.`);
  };

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_CAREER_OS_STATE);
    showNotice('Workspace restored to initial student profile.');
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeBlock) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-blue-700 focus:text-white focus:rounded-lg focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* Desktop Left Sidebar — Sleek Midnight Slate */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B1220] border-r border-slate-800/80 text-slate-300">
        <div className="h-16 px-5 border-b border-slate-800/80 flex items-center">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            <span className="w-6 h-6 rounded-md bg-gradient-to-br from-blue-500 to-teal-400 flex items-center justify-center text-[11px] font-bold text-white shadow-sm">
              C
            </span>
            <span>CareerOS</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="CareerOS Modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeBlock === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    isActive ? item.accentClass : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Student Profile Summary Footer */}
        <div className="p-4 border-t border-slate-800/80 space-y-3 bg-[#090F1B]">
          <button
            type="button"
            onClick={() => handleNavigate('discover')}
            className="w-full flex items-center gap-3 text-left p-1.5 -m-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            title="Click to edit your student profile"
          >
            <img
              src={state.profile.avatarUrl}
              alt={state.profile.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-cover border border-slate-700 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {state.profile.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {state.profile.targetTrack}
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-400 hover:text-white hover:bg-white/5 rounded-md transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset Workspace Data
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="CareerOS Navigation Menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0B1220] text-slate-200 h-full border-r border-slate-800 flex flex-col z-10">
            <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between">
              <span className="text-lg font-display font-bold text-white">CareerOS</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Mobile CareerOS Modules">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeBlock === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-white/10 text-white'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? item.accentClass : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900 hidden sm:inline">CareerOS</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-800 truncate">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeBlock !== 'agent' ? (
              <button
                type="button"
                onClick={() => setAgentDrawerOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-gradient-to-r from-blue-700 to-teal-600 text-white rounded-lg hover:from-blue-800 hover:to-teal-700 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {agentDrawerOpen ? 'Hide Career Agent' : 'Ask Career Agent'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('overview')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Command Center
              </button>
            )}
          </div>
        </header>

        {/* Cross-Module Sync Notification */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="no-print mx-4 sm:mx-8 mt-4 px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-lg flex items-center justify-between gap-3"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active Building Block Viewport */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 sm:px-8 py-6 lg:py-8 max-w-[1280px] w-full mx-auto focus:outline-none"
        >
          {activeBlock === 'overview' && (
            <OverviewSection
              state={state}
              onNavigate={handleNavigate}
              onOpenAgent={handleOpenAgent}
              onCheckInToday={handleCheckInToday}
              onUpdateSignals={handleUpdateSignals}
            />
          )}

          <Suspense
            fallback={
              <div
                role="status"
                aria-live="polite"
                className="sleek-card rounded-xl p-8 text-center text-sm text-slate-600"
              >
                Loading {activeNav.label}...
              </div>
            }
          >
            {activeBlock === 'discover' && (
              <DiscoverSection
                state={state}
                onUpdateProfile={handleUpdateProfile}
                onSetDiscoveredTracks={handleSetDiscoveredTracks}
                onAdoptTrack={handleAdoptTrack}
                onNavigate={handleNavigate}
              />
            )}

            {activeBlock === 'roadmap' && (
              <RoadmapSection
                state={state}
                onToggleTask={handleToggleRoadmapTask}
                onAddMilestone={handleAddMilestone}
                onReplaceRoadmap={handleReplaceRoadmap}
                onNavigate={handleNavigate}
              />
            )}

            {activeBlock === 'learn' && (
              <LearnSection
                state={state}
                onUpdateSkillStatus={handleUpdateSkillStatus}
                onAddSkill={handleAddSkill}
              />
            )}

            {activeBlock === 'build' && (
              <BuildSection
                state={state}
                onToggleProjectMilestone={handleToggleProjectMilestone}
                onUpdateProjectStatus={handleUpdateProjectStatus}
                onToggleIncludeInResume={handleToggleIncludeInResume}
                onAddProject={handleAddProject}
              />
            )}

            {activeBlock === 'opportunities' && (
              <OpportunitiesSection
                state={state}
                onUpdateOpportunityStatus={handleUpdateOpportunityStatus}
                onSaveOpportunityPitch={handleSaveOpportunityPitch}
              />
            )}

            {activeBlock === 'identity' && (
              <IdentitySection
                state={state}
                onUpdateProfile={handleUpdateProfile}
                onUpdateIdentity={handleUpdateIdentity}
              />
            )}

            {activeBlock === 'jobs' && (
              <JobsSection
                state={state}
                onUpdateJobStage={handleUpdateJobStage}
                onAddJob={handleAddJob}
                onSaveJobStrategy={handleSaveJobStrategy}
                onNavigate={handleNavigate}
              />
            )}

            {activeBlock === 'signals' && (
              <SignalsSection
                state={state}
                onUpdateSignals={handleUpdateSignals}
                onOpenAgent={handleOpenAgent}
              />
            )}

            {activeBlock === 'agent' && (
              <AgentPanel
                state={state}
                mode="full"
                initialPrompt={agentPrefill}
                onClearInitialPrompt={() => setAgentPrefill(undefined)}
                onAppendAgentMessages={handleAppendAgentMessages}
                onApplyAgentAction={handleApplyAgentAction}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Persistent Contextual AI Career Agent Drawer */}
      {agentDrawerOpen && activeBlock !== 'agent' && (
        <div
          className="no-print fixed inset-0 z-40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="AI Career Agent Drawer"
        >
          <div
            className="fixed inset-0 bg-slate-900/20"
            onClick={() => setAgentDrawerOpen(false)}
          />
          <div className="relative w-full max-w-lg bg-white h-full border-l border-slate-200 shadow-xl z-10">
            <Suspense
              fallback={
                <div
                  role="status"
                  aria-live="polite"
                  className="p-6 text-xs text-slate-600"
                >
                  Opening AI Career Agent...
                </div>
              }
            >
              <AgentPanel
                state={state}
                mode="drawer"
                initialPrompt={agentPrefill}
                onClearInitialPrompt={() => setAgentPrefill(undefined)}
                onCloseDrawer={() => setAgentDrawerOpen(false)}
                onAppendAgentMessages={handleAppendAgentMessages}
                onApplyAgentAction={handleApplyAgentAction}
              />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
}
