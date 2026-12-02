import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_CAREER_OS_STATE } from '../data/initialState.ts';
import type { AgentMessage, CareerOSState, CareerSignal, DiscoveredTrack } from '../types.ts';
import { careerReducer, loadInitialState, STORAGE_KEY } from '../state/careerReducer.ts';

function cloneInitial(): CareerOSState {
  return structuredClone(INITIAL_CAREER_OS_STATE);
}

function makeMockStorage(initialValue: string | null): Pick<Storage, 'getItem'> {
  return {
    getItem: (key: string) => (key === STORAGE_KEY ? initialValue : null),
  };
}

describe('loadInitialState & Hydration Migration', () => {
  it('returns initial state when storage is undefined or empty', () => {
    assert.deepEqual(loadInitialState(undefined), INITIAL_CAREER_OS_STATE);
    assert.deepEqual(loadInitialState(makeMockStorage(null)), INITIAL_CAREER_OS_STATE);
  });

  it('falls back cleanly on corrupt JSON or malformed schema', () => {
    assert.deepEqual(loadInitialState(makeMockStorage('{invalid-json')), INITIAL_CAREER_OS_STATE);
    assert.deepEqual(
      loadInitialState(makeMockStorage(JSON.stringify({ profile: { name: 'Test' } }))),
      INITIAL_CAREER_OS_STATE
    );
  });

  it('migrates legacy Maya Lin profile and identity fields while preserving user data', () => {
    const legacy = cloneInitial();
    legacy.profile.name = 'Maya Lin';
    legacy.profile.email = 'maya.lin@berkeley.edu';
    legacy.identity.githubHandle = 'github.com/mayalin';
    legacy.identity.linkedinHandle = 'linkedin.com/in/mayalin-berkeley';
    legacy.identity.portfolioSlug = 'mayalin.dev';
    legacy.identity.elevatorPitch = 'I’m Maya, building developer tools.';
    legacy.consistency.bestStreakDays = 9;

    const loaded = loadInitialState(makeMockStorage(JSON.stringify(legacy)));
    assert.equal(loaded.profile.name, 'Hi');
    assert.equal(loaded.profile.email, 'student@berkeley.edu');
    assert.equal(loaded.identity.githubHandle, 'github.com/student');
    assert.equal(loaded.identity.linkedinHandle, 'linkedin.com/in/student-berkeley');
    assert.equal(loaded.identity.portfolioSlug, 'portfolio.dev');
    assert.equal(loaded.identity.elevatorPitch, 'I’m building developer tools.');
    assert.equal(loaded.consistency.bestStreakDays >= 9, true);
  });
});

describe('careerReducer State Transitions', () => {
  it('adopts a track, adds only non-duplicate skills, and logs daily activity', () => {
    const state = cloneInitial();
    const existingSkillName = state.skills[0].name;
    const prevActions = state.consistency.totalActionsLogged;

    const track: DiscoveredTrack = {
      id: 'trk-custom',
      title: 'Distributed Systems Engineer',
      tagline: 'High-throughput services & storage engines',
      fitReason: 'Matches systems curiosity',
      dayInTheLife: 'Profiling consensus and storage latency',
      coreSkills: [existingSkillName.toLowerCase(), 'Raft Consensus', 'Go Concurrency'],
      starterProjectIdea: 'Build a replicated KV store',
      first30Days: 'Implement single-node WAL + Raft leader election',
    };

    const next = careerReducer(state, { type: 'ADOPT_TRACK', track });
    assert.equal(next.profile.targetTrack, 'Distributed Systems Engineer');
    assert.equal(next.skills.length, state.skills.length + 2);
    assert.equal(
      next.skills.some((s) => s.name === 'Raft Consensus' && s.category === 'Distributed Systems Engineer'),
      true
    );
    assert.equal(next.consistency.totalActionsLogged, prevActions + 1);
  });

  it('toggles roadmap tasks and updates milestone completion status accurately', () => {
    const state = cloneInitial();
    const targetMilestone = {
      id: 'ms-test',
      phase: 'Phase 1: Foundation' as const,
      title: 'Test Milestone',
      timeframe: 'Week 1',
      linkedModule: 'learn' as const,
      status: 'upcoming' as const,
      tasks: [
        { id: 't1', label: 'Task 1', done: false },
        { id: 't2', label: 'Task 2', done: false },
      ],
    };

    let next = careerReducer(state, { type: 'ADD_MILESTONE', milestone: targetMilestone });
    next = careerReducer(next, { type: 'TOGGLE_ROADMAP_TASK', milestoneId: 'ms-test', taskId: 't1' });
    let ms = next.roadmap.find((m) => m.id === 'ms-test');
    assert.equal(ms?.status, 'in_progress');

    next = careerReducer(next, { type: 'TOGGLE_ROADMAP_TASK', milestoneId: 'ms-test', taskId: 't2' });
    ms = next.roadmap.find((m) => m.id === 'ms-test');
    assert.equal(ms?.status, 'completed');

    next = careerReducer(next, { type: 'TOGGLE_ROADMAP_TASK', milestoneId: 'ms-test', taskId: 't1' });
    next = careerReducer(next, { type: 'TOGGLE_ROADMAP_TASK', milestoneId: 'ms-test', taskId: 't2' });
    ms = next.roadmap.find((m) => m.id === 'ms-test');
    assert.equal(ms?.status, 'upcoming');
  });

  it('updates skill status and completed hours, project milestones, check-in, and signals', () => {
    let state = cloneInitial();
    const skill = state.skills[0];

    state = careerReducer(state, {
      type: 'UPDATE_SKILL_STATUS',
      skillId: skill.id,
      status: 'not_started',
    });
    assert.equal(state.skills[0].completedHours, 0);

    state = careerReducer(state, {
      type: 'UPDATE_SKILL_STATUS',
      skillId: skill.id,
      status: 'learning',
    });
    assert.equal(state.skills[0].completedHours, Math.round(skill.estimatedHours / 2));

    state = careerReducer(state, {
      type: 'UPDATE_SKILL_STATUS',
      skillId: skill.id,
      status: 'proficient',
    });
    assert.equal(state.skills[0].completedHours, skill.estimatedHours);

    const project = state.projects[0];
    const firstMs = project.milestones[0];
    const beforeDone = firstMs.done;
    state = careerReducer(state, {
      type: 'TOGGLE_PROJECT_MILESTONE',
      projectId: project.id,
      milestoneId: firstMs.id,
    });
    assert.equal(state.projects[0].milestones[0].done, !beforeDone);

    const beforeCheckIn = state.consistency.totalActionsLogged;
    state = careerReducer(state, { type: 'CHECK_IN_TODAY' });
    assert.equal(state.consistency.totalActionsLogged, beforeCheckIn + 1);

    const newSignals: CareerSignal[] = [
      {
        id: 'sig-1',
        title: 'WebGPU Compute Shaders',
        category: 'Engineering & Tooling',
        publishedLabel: 'Dec 2026',
        summary: 'Broader browser support for compute pipelines.',
        whyItMatters: 'Enables local inference demos.',
        actionPrompt: 'Design a browser benchmark demo.',
        sources: [{ title: 'W3C', uri: 'https://www.w3.org' }],
      },
    ];
    state = careerReducer(state, { type: 'UPDATE_SIGNALS', signals: newSignals });
    assert.deepEqual(state.careerSignals, newSignals);
  });

  it('applies agent suggested action and marks only that action applied, plus resets cleanly', () => {
    let state = cloneInitial();
    const userMsg: AgentMessage = {
      id: 'm-user',
      role: 'user',
      content: 'Suggest a skill',
      timestamp: '10:00',
    };
    const action = {
      id: 'act-101',
      type: 'add_skill' as const,
      label: 'Add DuckDB',
      summary: 'Local analytics SQL engine',
      payload: { name: 'DuckDB Analytics', category: 'Data' },
      applied: false,
    };
    const assistantMsg: AgentMessage = {
      id: 'm-assistant',
      role: 'assistant',
      content: 'Try DuckDB.',
      timestamp: '10:01',
      suggestedActions: [action],
    };

    state = careerReducer(state, { type: 'APPEND_AGENT_MESSAGES', userMsg, assistantMsg });
    state = careerReducer(state, {
      type: 'APPLY_AGENT_ACTION',
      messageId: 'm-assistant',
      action,
    });

    assert.equal(state.skills.some((s) => s.name === 'DuckDB Analytics'), true);
    const updatedMsg = state.agentMessages.find((m) => m.id === 'm-assistant');
    assert.equal(updatedMsg?.suggestedActions?.[0]?.applied, true);

    const reset = careerReducer(state, { type: 'RESET_STATE' });
    assert.deepEqual(reset, INITIAL_CAREER_OS_STATE);
  });
});
