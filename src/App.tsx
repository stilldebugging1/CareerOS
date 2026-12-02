import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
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
import { getLocalDateKey } from './utils/osHelpers';
import { careerReducer, loadInitialState, STORAGE_KEY } from './state/careerReducer';
import { useFocusTrap } from './hooks/useFocusTrap';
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

export default function App() {
  const [state, dispatch] = useReducer(careerReducer, undefined, () => loadInitialState());
  const [activeBlock, setActiveBlock] = useState<BlockId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [agentDrawerOpen, setAgentDrawerOpen] = useState(false);
  const [agentPrefill, setAgentPrefill] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);

  const mobileNavRef = useRef<HTMLElement | null>(null);
  const agentDrawerRef = useRef<HTMLDivElement | null>(null);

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

  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const closeAgentDrawer = useCallback(() => setAgentDrawerOpen(false), []);

  useFocusTrap(mobileNavOpen, mobileNavRef, closeMobileNav);
  useFocusTrap(agentDrawerOpen && activeBlock !== 'agent', agentDrawerRef, closeAgentDrawer);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const handleNavigate = useCallback((block: BlockId) => {
    setActiveBlock(block);
    setMobileNavOpen(false);
    if (block === 'agent') {
      setAgentDrawerOpen(false);
    }
  }, []);

  const handleOpenAgent = useCallback(
    (prefillPrompt?: string) => {
      if (prefillPrompt) {
        setAgentPrefill(prefillPrompt);
      }
      if (activeBlock !== 'agent') {
        setAgentDrawerOpen(true);
      }
    },
    [activeBlock]
  );

  const handleClearPrefill = useCallback(() => setAgentPrefill(undefined), []);

  const handleUpdateProfile = useCallback(
    (patch: Partial<CareerOSState['profile']>) =>
      dispatch({ type: 'UPDATE_PROFILE', patch }),
    []
  );

  const handleSetDiscoveredTracks = useCallback(
    (tracks: DiscoveredTrack[]) => dispatch({ type: 'SET_DISCOVERED_TRACKS', tracks }),
    []
  );

  const handleAdoptTrack = useCallback(
    (track: DiscoveredTrack) => {
      dispatch({ type: 'ADOPT_TRACK', track });
      showNotice(
        `Adopted "${track.title}" across your CareerOS Roadmap, Skills, and Opportunities.`
      );
    },
    [showNotice]
  );

  const handleToggleRoadmapTask = useCallback(
    (milestoneId: string, taskId: string) =>
      dispatch({ type: 'TOGGLE_ROADMAP_TASK', milestoneId, taskId }),
    []
  );

  const handleAddMilestone = useCallback(
    (milestone: RoadmapMilestone) => {
      dispatch({ type: 'ADD_MILESTONE', milestone });
      showNotice(`Added milestone "${milestone.title}" to Roadmap.`);
    },
    [showNotice]
  );

  const handleReplaceRoadmap = useCallback(
    (milestones: RoadmapMilestone[]) => {
      dispatch({ type: 'REPLACE_ROADMAP', milestones });
      showNotice(
        `Recalibrated ${milestones.length} milestones for ${latestStateRef.current.profile.targetTrack}.`
      );
    },
    [showNotice]
  );

  const handleUpdateSkillStatus = useCallback(
    (skillId: string, status: SkillStatus) =>
      dispatch({ type: 'UPDATE_SKILL_STATUS', skillId, status }),
    []
  );

  const handleAddSkill = useCallback(
    (skill: SkillItem) => {
      dispatch({ type: 'ADD_SKILL', skill });
      showNotice(`Added "${skill.name}" to Learn & Upskill.`);
    },
    [showNotice]
  );

  const handleToggleProjectMilestone = useCallback(
    (projectId: string, milestoneId: string) =>
      dispatch({ type: 'TOGGLE_PROJECT_MILESTONE', projectId, milestoneId }),
    []
  );

  const handleUpdateProjectStatus = useCallback(
    (projectId: string, status: ProjectItem['status']) =>
      dispatch({ type: 'UPDATE_PROJECT_STATUS', projectId, status }),
    []
  );

  const handleToggleIncludeInResume = useCallback(
    (projectId: string) => dispatch({ type: 'TOGGLE_INCLUDE_IN_RESUME', projectId }),
    []
  );

  const handleAddProject = useCallback(
    (project: ProjectItem) => {
      dispatch({ type: 'ADD_PROJECT', project });
      showNotice(`Added "${project.title}" to Build & Showcase.`);
    },
    [showNotice]
  );

  const handleUpdateOpportunityStatus = useCallback(
    (id: string, status: OpportunityItem['status']) =>
      dispatch({ type: 'UPDATE_OPPORTUNITY_STATUS', id, status }),
    []
  );

  const handleSaveOpportunityPitch = useCallback(
    (id: string, pitch: string) =>
      dispatch({ type: 'SAVE_OPPORTUNITY_PITCH', id, pitch }),
    []
  );

  const handleUpdateIdentity = useCallback(
    (patch: Partial<ProfessionalIdentity>) => dispatch({ type: 'UPDATE_IDENTITY', patch }),
    []
  );

  const handleUpdateJobStage = useCallback(
    (jobId: string, stage: ApplicationStage) =>
      dispatch({ type: 'UPDATE_JOB_STAGE', jobId, stage }),
    []
  );

  const handleAddJob = useCallback(
    (job: JobApplication) => {
      dispatch({ type: 'ADD_JOB', job });
      showNotice(`Added ${job.company} — ${job.role} to Internships & Jobs.`);
    },
    [showNotice]
  );

  const handleSaveJobStrategy = useCallback(
    (jobId: string, strategy: string) =>
      dispatch({ type: 'SAVE_JOB_STRATEGY', jobId, strategy }),
    []
  );

  const handleAppendAgentMessages = useCallback(
    (userMsg: AgentMessage, assistantMsg: AgentMessage) =>
      dispatch({ type: 'APPEND_AGENT_MESSAGES', userMsg, assistantMsg }),
    []
  );

  const handleCheckInToday = useCallback(() => {
    const alreadyCheckedIn = latestStateRef.current.consistency.activeDates.includes(
      getLocalDateKey()
    );
    dispatch({ type: 'CHECK_IN_TODAY' });
    showNotice(
      alreadyCheckedIn
        ? 'Daily consistency logged — keep your momentum going.'
        : 'Checked in for today! Your CareerOS streak is updated.'
    );
  }, [showNotice]);

  const handleUpdateSignals = useCallback(
    (signals: CareerSignal[]) => {
      dispatch({ type: 'UPDATE_SIGNALS', signals });
      showNotice(
        `Loaded ${signals.length} live Career Signals for ${latestStateRef.current.profile.targetTrack}.`
      );
    },
    [showNotice]
  );

  const handleApplyAgentAction = useCallback(
    (messageId: string, action: AgentSuggestedAction) => {
      dispatch({ type: 'APPLY_AGENT_ACTION', messageId, action });
      showNotice(`Applied "${action.label}" to your CareerOS workspace.`);
    },
    [showNotice]
  );

  const handleResetDemo = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    dispatch({ type: 'RESET_STATE' });
    showNotice('Workspace restored to initial student profile.');
  }, [showNotice]);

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
            onClick={closeMobileNav}
          />
          <aside
            ref={mobileNavRef}
            tabIndex={-1}
            className="relative w-64 max-w-[80vw] bg-[#0B1220] text-slate-200 h-full border-r border-slate-800 flex flex-col z-10 focus:outline-none"
          >
            <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between">
              <span className="text-lg font-display font-bold text-white">CareerOS</span>
              <button
                type="button"
                onClick={closeMobileNav}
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
                onClearInitialPrompt={handleClearPrefill}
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
            onClick={closeAgentDrawer}
          />
          <div
            ref={agentDrawerRef}
            tabIndex={-1}
            className="relative w-full max-w-lg bg-white h-full border-l border-slate-200 shadow-xl z-10 focus:outline-none"
          >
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
                onClearInitialPrompt={handleClearPrefill}
                onCloseDrawer={closeAgentDrawer}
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
