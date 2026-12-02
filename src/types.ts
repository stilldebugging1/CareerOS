export type BlockId =
  | 'overview'
  | 'discover'
  | 'roadmap'
  | 'learn'
  | 'build'
  | 'opportunities'
  | 'identity'
  | 'jobs'
  | 'signals'
  | 'agent';

export type SignalCategory =
  | 'AI & Models'
  | 'Engineering & Tooling'
  | 'Hiring & Industry'
  | 'Open Source';

export interface SignalSource {
  title: string;
  uri: string;
}

export interface CareerSignal {
  id: string;
  title: string;
  category: SignalCategory;
  publishedLabel: string;
  summary: string;
  whyItMatters: string;
  actionPrompt: string;
  sources: SignalSource[];
}

export interface ConsistencyState {
  currentStreakDays: number;
  bestStreakDays: number;
  lastActiveDate: string;
  activeDates: string[];
  totalActionsLogged: number;
}

export interface ConsistencyBadge {
  id: string;
  title: string;
  criteria: string;
  earned: boolean;
  progressLabel: string;
  tier: 'streak' | 'execution' | 'mastery' | 'market';
}

export type SkillStatus = 'not_started' | 'learning' | 'proficient';
export type SkillPriority = 'core' | 'differentiator' | 'optional';

export interface SkillItem {
  id: string;
  name: string;
  category: string;
  status: SkillStatus;
  priority: SkillPriority;
  estimatedHours: number;
  completedHours: number;
  resourceTitle: string;
  resourceType: 'Course' | 'Docs' | 'Hands-on Lab' | 'Book';
  deliverable: string;
}

export interface RoadmapTask {
  id: string;
  label: string;
  done: boolean;
}

export interface RoadmapMilestone {
  id: string;
  phase: 'Phase 1: Foundation' | 'Phase 2: Applied Proof' | 'Phase 3: Market Readiness' | 'Phase 4: Selection';
  title: string;
  timeframe: string;
  linkedModule: Exclude<BlockId, 'overview' | 'agent' | 'signals'>;
  status: 'completed' | 'in_progress' | 'upcoming';
  tasks: RoadmapTask[];
}

export interface ProjectItem {
  id: string;
  title: string;
  summary: string;
  status: 'idea' | 'building' | 'shipped';
  stack: string[];
  targetSkills: string[];
  milestones: { id: string; label: string; done: boolean }[];
  repoUrl: string;
  demoUrl: string;
  impactMetric: string;
  imageUrl?: string;
  includeInResume: boolean;
}

export interface OpportunityItem {
  id: string;
  title: string;
  organizer: string;
  category: 'Hackathon' | 'Fellowship' | 'Open Source' | 'Research Grant' | 'Competition';
  deadline: string;
  format: string;
  relevanceTracks: string[];
  description: string;
  prizeOrOutcome: string;
  status: 'exploring' | 'preparing' | 'submitted';
  aiPitchAngle?: string;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  organization: string;
  period: string;
  bullets: string[];
}

export interface ProfessionalIdentity {
  headline: string;
  bio: string;
  elevatorPitch: string;
  githubHandle: string;
  linkedinHandle: string;
  portfolioSlug: string;
  experiences: ExperienceEntry[];
}

export type ApplicationStage = 'Saved' | 'Applied' | 'Interviewing' | 'Offer';

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  type: 'Internship' | 'New Grad' | 'Co-op';
  location: string;
  deadline: string;
  stage: ApplicationStage;
  requirements: string[];
  notes: string;
  aiPrepStrategy?: string;
}

export interface DiscoveredTrack {
  id: string;
  title: string;
  tagline: string;
  fitReason: string;
  dayInTheLife: string;
  coreSkills: string[];
  starterProjectIdea: string;
  first30Days: string;
}

export interface StudentProfile {
  name: string;
  email: string;
  university: string;
  major: string;
  graduationYear: string;
  location: string;
  avatarUrl: string;
  targetTrack: string;
  weeklyHours: number;
  interests: string[];
  strengths: string[];
  workPreference: string;
}

export interface AgentSuggestedAction {
  id: string;
  type:
    | 'add_skill'
    | 'add_milestone'
    | 'add_project'
    | 'add_job'
    | 'update_headline'
    | 'switch_track';
  label: string;
  summary: string;
  payload: Record<string, unknown>;
  applied?: boolean;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedActions?: AgentSuggestedAction[];
}

export interface CareerOSState {
  profile: StudentProfile;
  discoveredTracks: DiscoveredTrack[];
  roadmap: RoadmapMilestone[];
  skills: SkillItem[];
  projects: ProjectItem[];
  opportunities: OpportunityItem[];
  identity: ProfessionalIdentity;
  jobs: JobApplication[];
  agentMessages: AgentMessage[];
  consistency: ConsistencyState;
  careerSignals: CareerSignal[];
}
