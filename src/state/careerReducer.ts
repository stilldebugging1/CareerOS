import { INITIAL_CAREER_OS_STATE } from '../data/initialState.ts';
import type {
  AgentMessage,
  AgentSuggestedAction,
  ApplicationStage,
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
} from '../types.ts';
import {
  applyAgentActionToState,
  computeStreakFromDates,
  recordDailyActivity,
} from '../utils/osHelpers.ts';

export const STORAGE_KEY = 'careeros_state_v1';

export type CareerOSAction =
  | { type: 'UPDATE_PROFILE'; patch: Partial<CareerOSState['profile']> }
  | { type: 'SET_DISCOVERED_TRACKS'; tracks: DiscoveredTrack[] }
  | { type: 'ADOPT_TRACK'; track: DiscoveredTrack }
  | { type: 'TOGGLE_ROADMAP_TASK'; milestoneId: string; taskId: string }
  | { type: 'ADD_MILESTONE'; milestone: RoadmapMilestone }
  | { type: 'REPLACE_ROADMAP'; milestones: RoadmapMilestone[] }
  | { type: 'UPDATE_SKILL_STATUS'; skillId: string; status: SkillStatus }
  | { type: 'ADD_SKILL'; skill: SkillItem }
  | { type: 'TOGGLE_PROJECT_MILESTONE'; projectId: string; milestoneId: string }
  | { type: 'UPDATE_PROJECT_STATUS'; projectId: string; status: ProjectItem['status'] }
  | { type: 'TOGGLE_INCLUDE_IN_RESUME'; projectId: string }
  | { type: 'ADD_PROJECT'; project: ProjectItem }
  | { type: 'UPDATE_OPPORTUNITY_STATUS'; id: string; status: OpportunityItem['status'] }
  | { type: 'SAVE_OPPORTUNITY_PITCH'; id: string; pitch: string }
  | { type: 'UPDATE_IDENTITY'; patch: Partial<ProfessionalIdentity> }
  | { type: 'UPDATE_JOB_STAGE'; jobId: string; stage: ApplicationStage }
  | { type: 'ADD_JOB'; job: JobApplication }
  | { type: 'SAVE_JOB_STRATEGY'; jobId: string; strategy: string }
  | { type: 'APPEND_AGENT_MESSAGES'; userMsg: AgentMessage; assistantMsg: AgentMessage }
  | { type: 'CHECK_IN_TODAY' }
  | { type: 'UPDATE_SIGNALS'; signals: CareerSignal[] }
  | { type: 'APPLY_AGENT_ACTION'; messageId: string; action: AgentSuggestedAction }
  | { type: 'RESET_STATE' };

export function loadInitialState(
  storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage !== 'undefined'
    ? localStorage
    : undefined
): CareerOSState {
  if (!storage) return INITIAL_CAREER_OS_STATE;
  try {
    const raw = storage.getItem(STORAGE_KEY);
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

export function careerReducer(state: CareerOSState, action: CareerOSAction): CareerOSState {
  switch (action.type) {
    case 'UPDATE_PROFILE':
      return {
        ...state,
        profile: { ...state.profile, ...action.patch },
      };

    case 'SET_DISCOVERED_TRACKS':
      return {
        ...state,
        discoveredTracks: action.tracks,
      };

    case 'ADOPT_TRACK': {
      const existingNames = new Set(state.skills.map((s) => s.name.toLowerCase()));
      const newSkills: SkillItem[] = action.track.coreSkills
        .filter((skillName) => !existingNames.has(skillName.toLowerCase()))
        .map((skillName, idx) => ({
          id: `sk-track-${Date.now()}-${idx}`,
          name: skillName,
          category: action.track.title,
          status: 'learning',
          priority: 'core',
          estimatedHours: 14,
          completedHours: 0,
          resourceTitle: `${action.track.title}: ${skillName} Study Path`,
          resourceType: 'Course',
          deliverable: `Build proof-of-work demonstrating ${skillName}`,
        }));

      return {
        ...state,
        profile: { ...state.profile, targetTrack: action.track.title },
        skills: [...state.skills, ...newSkills],
        consistency: recordDailyActivity(state.consistency),
      };
    }

    case 'TOGGLE_ROADMAP_TASK':
      return {
        ...state,
        roadmap: state.roadmap.map((ms) => {
          if (ms.id !== action.milestoneId) return ms;
          const nextTasks = ms.tasks.map((t) =>
            t.id === action.taskId ? { ...t, done: !t.done } : t
          );
          const allDone = nextTasks.length > 0 && nextTasks.every((t) => t.done);
          const anyDone = nextTasks.some((t) => t.done);
          return {
            ...ms,
            tasks: nextTasks,
            status: allDone ? 'completed' : anyDone ? 'in_progress' : 'upcoming',
          };
        }),
        consistency: recordDailyActivity(state.consistency),
      };

    case 'ADD_MILESTONE':
      return {
        ...state,
        roadmap: [...state.roadmap, action.milestone],
        consistency: recordDailyActivity(state.consistency),
      };

    case 'REPLACE_ROADMAP':
      return {
        ...state,
        roadmap: action.milestones,
        consistency: recordDailyActivity(state.consistency),
      };

    case 'UPDATE_SKILL_STATUS':
      return {
        ...state,
        skills: state.skills.map((s) =>
          s.id === action.skillId
            ? {
                ...s,
                status: action.status,
                completedHours:
                  action.status === 'proficient'
                    ? s.estimatedHours
                    : action.status === 'learning'
                      ? Math.max(s.completedHours, Math.round(s.estimatedHours / 2))
                      : 0,
              }
            : s
        ),
        consistency: recordDailyActivity(state.consistency),
      };

    case 'ADD_SKILL':
      return {
        ...state,
        skills: [...state.skills, action.skill],
        consistency: recordDailyActivity(state.consistency),
      };

    case 'TOGGLE_PROJECT_MILESTONE':
      return {
        ...state,
        projects: state.projects.map((p) => {
          if (p.id !== action.projectId) return p;
          return {
            ...p,
            milestones: p.milestones.map((m) =>
              m.id === action.milestoneId ? { ...m, done: !m.done } : m
            ),
          };
        }),
        consistency: recordDailyActivity(state.consistency),
      };

    case 'UPDATE_PROJECT_STATUS':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === action.projectId ? { ...p, status: action.status } : p
        ),
        consistency: recordDailyActivity(state.consistency),
      };

    case 'TOGGLE_INCLUDE_IN_RESUME':
      return {
        ...state,
        projects: state.projects.map((p) =>
          p.id === action.projectId
            ? { ...p, includeInResume: !p.includeInResume }
            : p
        ),
      };

    case 'ADD_PROJECT':
      return {
        ...state,
        projects: [action.project, ...state.projects],
        consistency: recordDailyActivity(state.consistency),
      };

    case 'UPDATE_OPPORTUNITY_STATUS':
      return {
        ...state,
        opportunities: state.opportunities.map((o) =>
          o.id === action.id ? { ...o, status: action.status } : o
        ),
        consistency: recordDailyActivity(state.consistency),
      };

    case 'SAVE_OPPORTUNITY_PITCH':
      return {
        ...state,
        opportunities: state.opportunities.map((o) =>
          o.id === action.id ? { ...o, aiPitchAngle: action.pitch } : o
        ),
      };

    case 'UPDATE_IDENTITY':
      return {
        ...state,
        identity: { ...state.identity, ...action.patch },
        consistency: recordDailyActivity(state.consistency),
      };

    case 'UPDATE_JOB_STAGE':
      return {
        ...state,
        jobs: state.jobs.map((j) =>
          j.id === action.jobId ? { ...j, stage: action.stage } : j
        ),
        consistency: recordDailyActivity(state.consistency),
      };

    case 'ADD_JOB':
      return {
        ...state,
        jobs: [action.job, ...state.jobs],
        consistency: recordDailyActivity(state.consistency),
      };

    case 'SAVE_JOB_STRATEGY':
      return {
        ...state,
        jobs: state.jobs.map((j) =>
          j.id === action.jobId ? { ...j, aiPrepStrategy: action.strategy } : j
        ),
      };

    case 'APPEND_AGENT_MESSAGES':
      return {
        ...state,
        agentMessages: [...state.agentMessages, action.userMsg, action.assistantMsg],
        consistency: recordDailyActivity(state.consistency),
      };

    case 'CHECK_IN_TODAY':
      return {
        ...state,
        consistency: recordDailyActivity(state.consistency),
      };

    case 'UPDATE_SIGNALS':
      return {
        ...state,
        careerSignals: action.signals,
        consistency: recordDailyActivity(state.consistency),
      };

    case 'APPLY_AGENT_ACTION': {
      const updated = applyAgentActionToState(state, action.action);
      return {
        ...updated,
        consistency: recordDailyActivity(updated.consistency),
        agentMessages: updated.agentMessages.map((m) =>
          m.id === action.messageId
            ? {
                ...m,
                suggestedActions: m.suggestedActions?.map((a) =>
                  a.id === action.action.id ? { ...a, applied: true } : a
                ),
              }
            : m
        ),
      };
    }

    case 'RESET_STATE':
      return INITIAL_CAREER_OS_STATE;

    default:
      return state;
  }
}
