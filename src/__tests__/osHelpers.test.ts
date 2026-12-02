import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CAREER_OS_STATE } from '../data/initialState.ts';
import type { AgentSuggestedAction, CareerOSState } from '../types.ts';
import {
  applyAgentActionToState,
  buildOSSnapshot,
  computeConsistencyBadges,
  computeJobReadiness,
  computeRoadmapProgress,
  computeStreakFromDates,
  getLocalDateKey,
  getOffsetDateKey,
  getRecentDateKeys,
  isTrackRelevantToOpportunity,
  recordDailyActivity,
} from '../utils/osHelpers.ts';

function cloneState(): CareerOSState {
  return structuredClone(INITIAL_CAREER_OS_STATE);
}

describe('Date & Streak Helpers', () => {
  it('formats local date keys and recent date ranges accurately', () => {
    const base = new Date(2026, 11, 2); // Dec 2, 2026 local
    assert.equal(getLocalDateKey(base), '2026-12-02');
    assert.equal(getOffsetDateKey(1, base), '2026-12-01');
    assert.equal(getOffsetDateKey(2, base), '2026-11-30');

    const recent = getRecentDateKeys(3, base);
    assert.deepEqual(recent, ['2026-11-30', '2026-12-01', '2026-12-02']);
  });

  it('computes current and best streak across active dates, ignoring invalid formats', () => {
    const today = new Date(2026, 11, 2);
    const result = computeStreakFromDates(
      ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', 'bad-date', '2026-11-30', '2026-12-01'],
      today
    );
    // Yesterday (Dec 1) + Nov 30 = 2-day active streak, earlier 4-day best streak
    assert.equal(result.currentStreakDays, 2);
    assert.equal(result.bestStreakDays, 4);

    const broken = computeStreakFromDates(['2026-11-25', '2026-11-26'], today);
    assert.equal(broken.currentStreakDays, 0);
    assert.equal(broken.bestStreakDays, 2);
  });

  it('records daily activity idempotently per day while incrementing action count', () => {
    const today = new Date(2026, 11, 2);
    const initial = {
      currentStreakDays: 2,
      bestStreakDays: 5,
      lastActiveDate: '2026-12-01',
      activeDates: ['2026-11-30', '2026-12-01'],
      totalActionsLogged: 10,
    };

    const once = recordDailyActivity(initial, today);
    assert.equal(once.currentStreakDays, 3);
    assert.equal(once.bestStreakDays, 5);
    assert.equal(once.lastActiveDate, '2026-12-02');
    assert.equal(once.activeDates.length, 3);
    assert.equal(once.totalActionsLogged, 11);

    const twice = recordDailyActivity(once, today);
    assert.equal(twice.currentStreakDays, 3);
    assert.equal(twice.activeDates.length, 3);
    assert.equal(twice.totalActionsLogged, 12);
  });
});

describe('Consistency Badges & Progress Calculations', () => {
  it('calculates consistency badges and unlocks thresholds dynamically', () => {
    const state = cloneState();
    const initialBadges = computeConsistencyBadges(state);
    assert.equal(initialBadges.length, 6);

    const streakBadge = initialBadges.find((b) => b.id === 'badge-streak-7');
    assert.equal(streakBadge?.earned, false);

    state.consistency.currentStreakDays = 7;
    state.consistency.totalActionsLogged = 22;
    state.skills.forEach((s) => {
      s.status = 'proficient';
    });

    const updatedBadges = computeConsistencyBadges(state);
    assert.equal(updatedBadges.find((b) => b.id === 'badge-streak-7')?.earned, true);
    assert.equal(updatedBadges.find((b) => b.id === 'badge-deep-consistency')?.earned, true);
    assert.equal(updatedBadges.find((b) => b.id === 'badge-skills-3')?.earned, true);
  });

  it('computes roadmap progress and handles empty roadmaps safely', () => {
    assert.deepEqual(computeRoadmapProgress([]), {
      completedTasks: 0,
      totalTasks: 0,
      percent: 0,
    });

    const state = cloneState();
    const stats = computeRoadmapProgress(state.roadmap);
    assert.equal(stats.totalTasks > 0, true);
    assert.equal(stats.percent >= 0 && stats.percent <= 100, true);
  });

  it('computes job readiness with proficient matches, learning bonuses, and clamping', () => {
    const state = cloneState();
    const job = {
      id: 'job-test',
      company: 'TestCo',
      role: 'AI Intern',
      type: 'Internship' as const,
      location: 'Remote',
      deadline: '2027-02-01',
      stage: 'Saved' as const,
      requirements: [
        'typescript & react architecture', // proficient
        'LLM Evaluation Harnesses', // learning (+0.45)
        'System Design & Caching', // not_started (0)
      ],
      notes: '',
    };

    const fit = computeJobReadiness(job, state);
    assert.deepEqual(fit.matched, ['typescript & react architecture']);
    assert.deepEqual(fit.missing, ['LLM Evaluation Harnesses', 'System Design & Caching']);
    // (1 + 0.45) / 3 = 48.33 -> 48%
    assert.equal(fit.percent, 48);

    const zeroMatchJob = {
      ...job,
      requirements: ['Rust Kernel Development', 'FPGA Synthesis'],
    };
    assert.equal(computeJobReadiness(zeroMatchJob, state).percent, 15);
  });
});

describe('Agent Actions, Opportunity Matching & Snapshot', () => {
  it('applies all supported agent actions and prevents duplicate skills', () => {
    let state = cloneState();
    const initialSkillCount = state.skills.length;

    const addSkillAction: AgentSuggestedAction = {
      id: 'act-1',
      type: 'add_skill',
      label: 'Add GraphQL',
      summary: 'Learn schema federation',
      payload: {
        name: 'GraphQL Federation',
        category: 'Backend',
        priority: 'differentiator',
        estimatedHours: 10,
      },
    };

    state = applyAgentActionToState(state, addSkillAction);
    assert.equal(state.skills.length, initialSkillCount + 1);
    assert.equal(state.skills[state.skills.length - 1].name, 'GraphQL Federation');

    // Case-insensitive duplicate prevention
    const dupState = applyAgentActionToState(state, {
      ...addSkillAction,
      payload: { name: 'graphql federation' },
    });
    assert.equal(dupState.skills.length, state.skills.length);

    // Add milestone with invalid phase/module falling back safely
    const beforeMs = state.roadmap.length;
    state = applyAgentActionToState(state, {
      id: 'act-2',
      type: 'add_milestone',
      label: 'Add Milestone',
      summary: 'Eval milestone',
      payload: {
        title: 'Ship CI Eval Harness',
        phase: 'Invalid Phase',
        linkedModule: 'unknown',
        tasks: ['Write 20 prompts', 'Verify latency'],
      },
    });
    assert.equal(state.roadmap.length, beforeMs + 1);
    assert.equal(state.roadmap[state.roadmap.length - 1].phase, 'Phase 2: Applied Proof');
    assert.equal(state.roadmap[state.roadmap.length - 1].linkedModule, 'build');
    assert.equal(state.roadmap[state.roadmap.length - 1].tasks.length, 2);

    // Add project
    const beforeProj = state.projects.length;
    state = applyAgentActionToState(state, {
      id: 'act-3',
      type: 'add_project',
      label: 'Add Project',
      summary: 'New capstone',
      payload: { title: 'TraceBench', stack: ['TypeScript', 'Node.js'] },
    });
    assert.equal(state.projects.length, beforeProj + 1);
    assert.equal(state.projects[0].title, 'TraceBench');

    // Add job
    const beforeJobs = state.jobs.length;
    state = applyAgentActionToState(state, {
      id: 'act-4',
      type: 'add_job',
      label: 'Add Job',
      summary: 'New role',
      payload: { company: 'Anthropic', role: 'Product Engineering Intern', type: 'Internship' },
    });
    assert.equal(state.jobs.length, beforeJobs + 1);
    assert.equal(state.jobs[0].company, 'Anthropic');

    // Update headline & switch track
    state = applyAgentActionToState(state, {
      id: 'act-5',
      type: 'update_headline',
      label: 'Update Headline',
      summary: 'Sharpen headline',
      payload: { headline: 'Systems & AI Engineer @ Berkeley' },
    });
    assert.equal(state.identity.headline, 'Systems & AI Engineer @ Berkeley');

    state = applyAgentActionToState(state, {
      id: 'act-6',
      type: 'switch_track',
      label: 'Switch Track',
      summary: 'Switch to ML systems',
      payload: { trackTitle: 'Applied ML & Data Systems Engineer' },
    });
    assert.equal(state.profile.targetTrack, 'Applied ML & Data Systems Engineer');
  });

  it('matches opportunities against target tracks and builds concise OS snapshot', () => {
    const state = cloneState();
    const matchingOpp = state.opportunities[0];
    assert.equal(
      isTrackRelevantToOpportunity(matchingOpp, 'ai product engineer', state.discoveredTracks),
      true
    );
    assert.equal(
      isTrackRelevantToOpportunity(matchingOpp, 'Quantum Hardware', state.discoveredTracks),
      false
    );

    const snapshot = buildOSSnapshot(state);
    assert.equal(snapshot.profile.targetTrack, state.profile.targetTrack);
    assert.equal(snapshot.skills.length, state.skills.length);
    assert.equal(snapshot.consistency.currentStreakDays, state.consistency.currentStreakDays);
  });
});
