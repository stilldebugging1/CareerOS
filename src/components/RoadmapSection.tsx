import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Circle, Loader2, Plus, Sparkles } from 'lucide-react';
import type { BlockId, CareerOSState, RoadmapMilestone } from '../types';
import { fetchAdaptiveRoadmap } from '../services/careerApi';
import { computeRoadmapProgress } from '../utils/osHelpers';

interface RoadmapSectionProps {
  state: CareerOSState;
  onToggleTask: (milestoneId: string, taskId: string) => void;
  onAddMilestone: (milestone: RoadmapMilestone) => void;
  onReplaceRoadmap: (milestones: RoadmapMilestone[]) => void;
  onNavigate: (block: BlockId) => void;
}

const PHASES: RoadmapMilestone['phase'][] = [
  'Phase 1: Foundation',
  'Phase 2: Applied Proof',
  'Phase 3: Market Readiness',
  'Phase 4: Selection',
];

const MODULE_LABELS: Record<RoadmapMilestone['linkedModule'], string> = {
  discover: 'Discover',
  roadmap: 'Roadmap',
  learn: 'Learn & Upskill',
  build: 'Build & Showcase',
  opportunities: 'Opportunities',
  identity: 'Identity',
  jobs: 'Internships & Jobs',
};

export const RoadmapSection: React.FC<RoadmapSectionProps> = ({
  state,
  onToggleTask,
  onAddMilestone,
  onReplaceRoadmap,
  onNavigate,
}) => {
  const [phaseFilter, setPhaseFilter] = useState<'ALL' | RoadmapMilestone['phase']>('ALL');
  const [goalNote, setGoalNote] = useState('Summer 2027 internships opening in January');
  const [loadingAI, setLoadingAI] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPhase, setNewPhase] = useState<RoadmapMilestone['phase']>('Phase 2: Applied Proof');
  const [newTimeframe, setNewTimeframe] = useState('Weeks 10–12');
  const [newLinkedModule, setNewLinkedModule] = useState<RoadmapMilestone['linkedModule']>('build');
  const [newTaskText, setNewTaskText] = useState('');

  const stats = computeRoadmapProgress(state.roadmap);

  const filteredMilestones =
    phaseFilter === 'ALL'
      ? state.roadmap
      : state.roadmap.filter((m) => m.phase === phaseFilter);

  const handleRecalibrate = async () => {
    setLoadingAI(true);
    setError(null);
    try {
      const data = await fetchAdaptiveRoadmap(state, goalNote);
      if (Array.isArray(data.milestones) && data.milestones.length > 0) {
        const mapped: RoadmapMilestone[] = data.milestones.map((m, idx) => ({
          id: m.id || `ms-ai-${Date.now()}-${idx}`,
          phase: PHASES.includes(m.phase) ? m.phase : 'Phase 2: Applied Proof',
          title: m.title,
          timeframe: m.timeframe,
          linkedModule: MODULE_LABELS[m.linkedModule] ? m.linkedModule : 'learn',
          status:
            m.status === 'completed' || m.status === 'in_progress' || m.status === 'upcoming'
              ? m.status
              : idx === 0
                ? 'in_progress'
                : 'upcoming',
          tasks: (m.tasks || []).map((label, tIdx) => ({
            id: `task-ai-${Date.now()}-${idx}-${tIdx}`,
            label,
            done: m.status === 'completed',
          })),
        }));
        onReplaceRoadmap(mapped);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not recalibrate roadmap.');
    } finally {
      setLoadingAI(false);
    }
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const tasks = newTaskText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);
    onAddMilestone({
      id: `ms-custom-${Date.now()}`,
      phase: newPhase,
      title: newTitle.trim(),
      timeframe: newTimeframe.trim() || 'Flexible',
      linkedModule: newLinkedModule,
      status: 'in_progress',
      tasks:
        tasks.length > 0
          ? tasks.map((label, i) => ({ id: `t-${Date.now()}-${i}`, label, done: false }))
          : [{ id: `t-${Date.now()}-0`, label: 'Complete primary deliverable', done: false }],
    });
    setNewTitle('');
    setNewTaskText('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Roadmap</h1>
          <p className="text-sm font-medium text-teal-700">What&apos;s next?</p>
          <p className="text-sm text-slate-600 max-w-2xl pt-0.5">
            Your phased execution timeline for <span className="font-medium text-slate-900">{state.profile.targetTrack}</span>. Every milestone connects directly to the module where you execute it.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm tabular-nums shrink-0">
          <div>
            <span className="text-slate-500">Completion: </span>
            <span className="font-semibold text-teal-700">{stats.percent}%</span>
            <span className="text-slate-500"> ({stats.completedTasks}/{stats.totalTasks} tasks)</span>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Milestone
          </button>
        </div>
      </div>

      {/* Sleek Overall Roadmap Progress Bar */}
      <div className="sleek-card rounded-xl p-4 space-y-3">
        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-teal-600 to-blue-600 rounded-full transition-all duration-300"
            style={{ width: `${stats.percent}%` }}
          />
        </div>
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3">
            <label htmlFor="roadmap-timeline-priority" className="text-xs font-medium text-slate-700 whitespace-nowrap">
              Timeline priority:
            </label>
            <input
              id="roadmap-timeline-priority"
              type="text"
              value={goalNote}
              onChange={(e) => setGoalNote(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              placeholder="e.g., Focus on climate tech internships in 10 weeks"
            />
          </div>
          <button
            type="button"
            onClick={handleRecalibrate}
            disabled={loadingAI}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-teal-700 to-blue-700 text-white text-xs font-medium rounded-lg hover:from-teal-800 hover:to-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loadingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {loadingAI ? 'Recalibrating...' : 'Adapt Roadmap with AI'}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
          {error}
        </div>
      )}

      {/* Custom Milestone Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateCustom}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="text-sm font-semibold text-slate-900">Create Custom Milestone</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              aria-label="Milestone title"
              placeholder="Milestone title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
            <select
              aria-label="Milestone phase"
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value as RoadmapMilestone['phase'])}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {PHASES.map((ph) => (
                <option key={ph} value={ph}>
                  {ph}
                </option>
              ))}
            </select>
            <select
              aria-label="Linked CareerOS module"
              value={newLinkedModule}
              onChange={(e) =>
                setNewLinkedModule(e.target.value as RoadmapMilestone['linkedModule'])
              }
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {Object.entries(MODULE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  Links to {label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              aria-label="Milestone timeframe"
              placeholder="Timeframe (e.g. Weeks 10–12)"
              value={newTimeframe}
              onChange={(e) => setNewTimeframe(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <textarea
              rows={2}
              aria-label="Milestone action items"
              placeholder="Action items (one per line)"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Save Milestone
            </button>
          </div>
        </form>
      )}

      {/* Phase Filter Segmented Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full" role="group" aria-label="Filter milestones by phase">
        <button
          type="button"
          aria-pressed={phaseFilter === 'ALL'}
          onClick={() => setPhaseFilter('ALL')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
            phaseFilter === 'ALL'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          All Phases ({state.roadmap.length})
        </button>
        {PHASES.map((phase) => (
          <button
            key={phase}
            type="button"
            aria-pressed={phaseFilter === phase}
            onClick={() => setPhaseFilter(phase)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              phaseFilter === phase
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {phase}
          </button>
        ))}
      </div>

      {/* Milestone Timeline List */}
      <div className="space-y-4">
        {filteredMilestones.map((ms) => {
          const doneCount = ms.tasks.filter((t) => t.done).length;
          const statusLabel =
            ms.status === 'completed'
              ? 'Completed'
              : ms.status === 'in_progress'
                ? 'In Progress'
                : 'Upcoming';
          const statusTone =
            ms.status === 'completed'
              ? 'text-emerald-700'
              : ms.status === 'in_progress'
                ? 'text-blue-700'
                : 'text-slate-500';

          return (
            <div key={ms.id} className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span className={`font-medium ${statusTone}`}>{statusLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ms.phase}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ms.timeframe}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {doneCount}/{ms.tasks.length} complete
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{ms.title}</h3>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate(ms.linkedModule)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open {MODULE_LABELS[ms.linkedModule]}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                {ms.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    aria-pressed={task.done}
                    onClick={() => onToggleTask(ms.id, task.id)}
                    className="w-full text-left flex items-start gap-2.5 py-1 text-sm text-slate-700 hover:text-slate-900 cursor-pointer"
                  >
                    {task.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className={task.done ? 'line-through text-slate-500' : ''}>
                      {task.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
