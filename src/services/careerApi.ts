import type {
  AgentMessage,
  AgentSuggestedAction,
  CareerOSState,
  CareerSignal,
  DiscoveredTrack,
  JobApplication,
  OpportunityItem,
  RoadmapMilestone,
} from '../types';
import { buildOSSnapshot } from '../utils/osHelpers';

async function postJson<T>(url: string, body: unknown, timeoutMs = 30000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchDiscoveredTracks(
  profile: CareerOSState['profile'],
  curiosityPrompt: string
): Promise<{ tracks: DiscoveredTrack[] }> {
  return postJson('/api/career/discover', { profile, curiosityPrompt });
}

export async function fetchAdaptiveRoadmap(
  state: CareerOSState,
  goalNote: string
): Promise<{
  milestones: Array<{
    id: string;
    phase: RoadmapMilestone['phase'];
    title: string;
    timeframe: string;
    linkedModule: RoadmapMilestone['linkedModule'];
    status: RoadmapMilestone['status'];
    tasks: string[];
  }>;
}> {
  return postJson('/api/career/roadmap', {
    targetTrack: state.profile.targetTrack,
    profile: state.profile,
    proficientSkills: state.skills.filter((s) => s.status === 'proficient').map((s) => s.name),
    shippedProjects: state.projects.filter((p) => p.status === 'shipped').map((p) => p.title),
    goalNote,
  });
}

export interface DrillQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export async function fetchSkillDrill(
  skillName: string,
  targetTrack: string,
  currentStatus: string
): Promise<{ studyBrief: string; questions: DrillQuestion[] }> {
  return postJson('/api/career/drill', { skillName, targetTrack, currentStatus });
}

export async function fetchAIProjectIdea(
  state: CareerOSState,
  interestFocus: string
): Promise<{
  title: string;
  summary: string;
  stack: string[];
  targetSkills: string[];
  milestones: string[];
  impactMetric: string;
}> {
  return postJson('/api/career/project-idea', {
    targetTrack: state.profile.targetTrack,
    missingSkills: state.skills.filter((s) => s.status !== 'proficient').map((s) => s.name),
    proficientSkills: state.skills.filter((s) => s.status === 'proficient').map((s) => s.name),
    interestFocus,
  });
}

export async function fetchOpportunityPitch(
  opportunity: OpportunityItem,
  state: CareerOSState
): Promise<{ pitch: string }> {
  return postJson('/api/career/opportunity-pitch', {
    opportunity,
    profile: state.profile,
    projects: state.projects.map((p) => `${p.title}: ${p.impactMetric}`),
    proficientSkills: state.skills.filter((s) => s.status === 'proficient').map((s) => s.name),
  });
}

export async function polishIdentityCopy(
  mode: 'bullet' | 'headline' | 'cold_email',
  inputText: string,
  targetContext: string,
  state: CareerOSState
): Promise<{ result: string }> {
  return postJson('/api/career/polish-identity', {
    mode,
    inputText,
    targetContext,
    profile: state.profile,
    skills: state.skills.filter((s) => s.status === 'proficient').map((s) => s.name),
    projects: state.projects.filter((p) => p.includeInResume).map((p) => `${p.title} — ${p.impactMetric}`),
  });
}

export async function fetchJobCoachStrategy(
  job: JobApplication,
  state: CareerOSState
): Promise<{ strategy: string }> {
  return postJson('/api/career/job-coach', {
    job,
    profile: state.profile,
    skills: state.skills.filter((s) => s.status === 'proficient').map((s) => s.name),
    projects: state.projects.map((p) => `${p.title} (${p.impactMetric})`),
  });
}

export async function sendMockInterviewTurn(
  job: JobApplication,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  state: CareerOSState
): Promise<{ reply: string }> {
  return postJson('/api/career/interview', {
    job,
    messages,
    skills: state.skills.filter((s) => s.status === 'proficient').map((s) => s.name),
    projects: state.projects.map((p) => `${p.title}: ${p.summary} (${p.impactMetric})`),
  });
}

export async function sendAgentChat(
  message: string,
  history: AgentMessage[],
  state: CareerOSState
): Promise<{ reply: string; suggestedActions: AgentSuggestedAction[] }> {
  return postJson('/api/agent/chat', {
    message,
    history: history.map((m) => ({ role: m.role, content: m.content })),
    osSnapshot: buildOSSnapshot(state),
  });
}

export async function fetchCareerSignals(
  state: CareerOSState,
  focusCategory: string = 'All',
  customQuery: string = ''
): Promise<{ signals: CareerSignal[] }> {
  return postJson('/api/career/signals', {
    targetTrack: state.profile.targetTrack,
    interests: state.profile.interests,
    skills: state.skills.map((s) => s.name),
    focusCategory,
    customQuery,
  });
}
