import type {
  AgentSuggestedAction,
  CareerOSState,
  ConsistencyBadge,
  ConsistencyState,
  DiscoveredTrack,
  JobApplication,
  OpportunityItem,
  RoadmapMilestone,
} from '../types';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateKey(daysAgo: number, baseDate = new Date()): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - daysAgo);
  return getLocalDateKey(d);
}

export function getRecentDateKeys(days = 14, baseDate = new Date()): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    keys.push(getOffsetDateKey(i, baseDate));
  }
  return keys;
}

export function computeStreakFromDates(
  activeDates: string[],
  today = new Date()
): { currentStreakDays: number; bestStreakDays: number } {
  const dateSet = new Set(activeDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  const todayKey = getLocalDateKey(today);
  const yesterdayKey = getOffsetDateKey(1, today);

  let currentStreakDays = 0;
  let offset = dateSet.has(todayKey) ? 0 : dateSet.has(yesterdayKey) ? 1 : -1;
  if (offset >= 0) {
    while (dateSet.has(getOffsetDateKey(offset, today))) {
      currentStreakDays += 1;
      offset += 1;
    }
  }

  const sorted = Array.from(dateSet).sort();
  let bestStreakDays = currentStreakDays;
  let run = 0;
  let prevTime: number | null = null;
  for (const key of sorted) {
    const [y, m, d] = key.split('-').map(Number);
    const utcDay = Date.UTC(y, m - 1, d);
    if (prevTime !== null && utcDay - prevTime === 86_400_000) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreakDays) bestStreakDays = run;
    prevTime = utcDay;
  }

  return { currentStreakDays, bestStreakDays };
}

export function recordDailyActivity(
  consistency: ConsistencyState,
  today = new Date()
): ConsistencyState {
  const todayKey = getLocalDateKey(today);
  const dateSet = new Set(consistency.activeDates);
  dateSet.add(todayKey);
  const nextDates = Array.from(dateSet).sort().slice(-60);
  const { currentStreakDays, bestStreakDays } = computeStreakFromDates(nextDates, today);

  return {
    currentStreakDays,
    bestStreakDays: Math.max(consistency.bestStreakDays, bestStreakDays),
    lastActiveDate: todayKey,
    activeDates: nextDates,
    totalActionsLogged: consistency.totalActionsLogged + 1,
  };
}

export function computeConsistencyBadges(state: CareerOSState): ConsistencyBadge[] {
  const streak = Math.max(
    state.consistency.currentStreakDays,
    state.consistency.bestStreakDays
  );
  const roadmap = computeRoadmapProgress(state.roadmap);
  const proficientSkills = state.skills.filter((s) => s.status === 'proficient').length;
  const shippedProjects = state.projects.filter((p) => p.status === 'shipped').length;
  const activeMarketItems =
    state.opportunities.filter((o) => o.status !== 'exploring').length +
    state.jobs.filter((j) => j.stage !== 'Saved').length;

  return [
    {
      id: 'badge-streak-7',
      title: '7-Day Momentum',
      criteria: 'Log CareerOS progress on 7 consecutive days',
      earned: streak >= 7,
      progressLabel: `${Math.min(streak, 7)}/7 days`,
      tier: 'streak',
    },
    {
      id: 'badge-roadmap-8',
      title: 'Milestone Finisher',
      criteria: 'Complete at least 8 roadmap action tasks',
      earned: roadmap.completedTasks >= 8,
      progressLabel: `${Math.min(roadmap.completedTasks, 8)}/8 tasks`,
      tier: 'execution',
    },
    {
      id: 'badge-skills-3',
      title: 'Skill Verifier',
      criteria: 'Verify proficiency across 3 or more core skills',
      earned: proficientSkills >= 3,
      progressLabel: `${Math.min(proficientSkills, 3)}/3 skills`,
      tier: 'mastery',
    },
    {
      id: 'badge-shipped-2',
      title: 'Proof Builder',
      criteria: 'Ship 2+ evaluated projects in Build & Showcase',
      earned: shippedProjects >= 2,
      progressLabel: `${Math.min(shippedProjects, 2)}/2 shipped`,
      tier: 'mastery',
    },
    {
      id: 'badge-market-active',
      title: 'Market Active',
      criteria: 'Advance 4+ opportunities or job applications',
      earned: activeMarketItems >= 4,
      progressLabel: `${Math.min(activeMarketItems, 4)}/4 active`,
      tier: 'market',
    },
    {
      id: 'badge-deep-consistency',
      title: 'Compound Habit',
      criteria: 'Complete 20+ tracked career actions across modules',
      earned: state.consistency.totalActionsLogged >= 20,
      progressLabel: `${Math.min(state.consistency.totalActionsLogged, 20)}/20 actions`,
      tier: 'streak',
    },
  ];
}

export function computeJobReadiness(job: JobApplication, state: CareerOSState): {
  percent: number;
  matched: string[];
  missing: string[];
} {
  const skillStatusMap = new Map(state.skills.map((s) => [s.name.toLowerCase(), s.status]));
  const matched: string[] = [];
  const missing: string[] = [];

  for (const req of job.requirements) {
    const status = skillStatusMap.get(req.toLowerCase());
    if (status === 'proficient') {
      matched.push(req);
    } else {
      missing.push(req);
    }
  }

  const total = job.requirements.length || 1;
  const partialBonus = job.requirements.reduce((acc, req) => {
    const status = skillStatusMap.get(req.toLowerCase());
    return status === 'learning' ? acc + 0.45 : acc;
  }, 0);

  const raw = Math.round(((matched.length + partialBonus) / total) * 100);
  return {
    percent: Math.min(100, Math.max(15, raw)),
    matched,
    missing,
  };
}

export function computeRoadmapProgress(roadmap: RoadmapMilestone[]): {
  completedTasks: number;
  totalTasks: number;
  percent: number;
} {
  let completedTasks = 0;
  let totalTasks = 0;
  for (const ms of roadmap) {
    for (const t of ms.tasks) {
      totalTasks += 1;
      if (t.done) completedTasks += 1;
    }
  }
  const percent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  return { completedTasks, totalTasks, percent };
}

export function buildOSSnapshot(state: CareerOSState) {
  return {
    profile: {
      name: state.profile.name,
      university: state.profile.university,
      major: state.profile.major,
      graduationYear: state.profile.graduationYear,
      targetTrack: state.profile.targetTrack,
      weeklyHours: state.profile.weeklyHours,
      interests: state.profile.interests,
      strengths: state.profile.strengths,
    },
    roadmapSummary: state.roadmap.map((m) => ({
      title: m.title,
      phase: m.phase,
      status: m.status,
      linkedModule: m.linkedModule,
    })),
    skills: state.skills.map((s) => ({
      name: s.name,
      status: s.status,
      priority: s.priority,
    })),
    projects: state.projects.map((p) => ({
      title: p.title,
      status: p.status,
      impactMetric: p.impactMetric,
      stack: p.stack,
    })),
    opportunities: state.opportunities.map((o) => ({
      title: o.title,
      category: o.category,
      deadline: o.deadline,
      status: o.status,
    })),
    identityHeadline: state.identity.headline,
    jobs: state.jobs.map((j) => ({
      company: j.company,
      role: j.role,
      stage: j.stage,
      deadline: j.deadline,
      requirements: j.requirements,
    })),
    consistency: {
      currentStreakDays: state.consistency.currentStreakDays,
      bestStreakDays: state.consistency.bestStreakDays,
      totalActionsLogged: state.consistency.totalActionsLogged,
    },
  };
}

export function applyAgentActionToState(
  prev: CareerOSState,
  action: AgentSuggestedAction
): CareerOSState {
  const p = action.payload;

  switch (action.type) {
    case 'add_skill': {
      const name = String(p.name || 'New Skill');
      if (prev.skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        skills: [
          ...prev.skills,
          {
            id: `sk-${Date.now()}`,
            name,
            category: String(p.category || 'Core Engineering'),
            status: 'learning',
            priority: p.priority === 'differentiator' ? 'differentiator' : 'core',
            estimatedHours: Number(p.estimatedHours) || 12,
            completedHours: 0,
            resourceTitle: String(p.resourceTitle || `Applied ${name} Practice Guide`),
            resourceType: 'Hands-on Lab',
            deliverable: String(p.deliverable || `Ship a focused demo demonstrating ${name}`),
          },
        ],
      };
    }

    case 'add_milestone': {
      const validPhases = [
        'Phase 1: Foundation',
        'Phase 2: Applied Proof',
        'Phase 3: Market Readiness',
        'Phase 4: Selection',
      ] as const;
      const phase = validPhases.includes(p.phase as (typeof validPhases)[number])
        ? (p.phase as RoadmapMilestone['phase'])
        : 'Phase 2: Applied Proof';

      const validModules = ['discover', 'roadmap', 'learn', 'build', 'opportunities', 'identity', 'jobs'] as const;
      const linkedModule = validModules.includes(p.linkedModule as (typeof validModules)[number])
        ? (p.linkedModule as RoadmapMilestone['linkedModule'])
        : 'build';

      const tasksRaw = Array.isArray(p.tasks) ? p.tasks : ['Define scope and execute first deliverable'];

      return {
        ...prev,
        roadmap: [
          ...prev.roadmap,
          {
            id: `ms-${Date.now()}`,
            phase,
            title: String(p.title || 'New Career Milestone'),
            timeframe: String(p.timeframe || 'Next 2 Weeks'),
            linkedModule,
            status: 'in_progress',
            tasks: tasksRaw.map((t, idx) => ({
              id: `task-${Date.now()}-${idx}`,
              label: String(t),
              done: false,
            })),
          },
        ],
      };
    }

    case 'add_project': {
      const milestonesRaw = Array.isArray(p.milestones)
        ? p.milestones
        : ['Architect core system', 'Build evaluation benchmark', 'Publish demo & README'];
      return {
        ...prev,
        projects: [
          {
            id: `proj-${Date.now()}`,
            title: String(p.title || 'AI Career Capstone'),
            summary: String(p.summary || 'End-to-end applied project closing target role skill gaps.'),
            status: 'idea',
            stack: Array.isArray(p.stack) ? p.stack.map(String) : ['TypeScript', 'React'],
            targetSkills: Array.isArray(p.targetSkills) ? p.targetSkills.map(String) : [],
            milestones: milestonesRaw.map((m, idx) => ({
              id: `pm-${Date.now()}-${idx}`,
              label: String(m),
              done: false,
            })),
            repoUrl: '',
            demoUrl: '',
            impactMetric: String(p.impactMetric || 'Measurable benchmark to be recorded on ship'),
            includeInResume: true,
          },
          ...prev.projects,
        ],
      };
    }

    case 'add_job': {
      return {
        ...prev,
        jobs: [
          {
            id: `job-${Date.now()}`,
            company: String(p.company || 'Target Company'),
            role: String(p.role || `${prev.profile.targetTrack} Intern`),
            type: p.type === 'New Grad' ? 'New Grad' : 'Internship',
            location: String(p.location || 'San Francisco, CA'),
            deadline: String(p.deadline || '2027-02-28'),
            stage: 'Saved',
            requirements: Array.isArray(p.requirements)
              ? p.requirements.map(String)
              : ['TypeScript & React Architecture', 'Structured LLM Pipelines'],
            notes: 'Added via AI Career Agent.',
          },
          ...prev.jobs,
        ],
      };
    }

    case 'update_headline': {
      return {
        ...prev,
        identity: {
          ...prev.identity,
          headline: String(p.headline || prev.identity.headline),
          bio: String(p.bio || prev.identity.bio),
        },
      };
    }

    case 'switch_track': {
      const nextTrack = String(p.trackTitle || prev.profile.targetTrack);
      return {
        ...prev,
        profile: {
          ...prev.profile,
          targetTrack: nextTrack,
        },
      };
    }

    default:
      return prev;
  }
}

export function isTrackRelevantToOpportunity(
  opp: OpportunityItem,
  targetTrack: string,
  discoveredTracks: DiscoveredTrack[]
): boolean {
  const lower = targetTrack.toLowerCase();
  if (opp.relevanceTracks.some((t) => t.toLowerCase() === lower)) return true;
  return discoveredTracks.some(
    (dt) => dt.title.toLowerCase() === lower && opp.relevanceTracks.includes(dt.title)
  );
}
