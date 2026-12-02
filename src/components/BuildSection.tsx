import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FolderKanban,
  Loader2,
  Plus,
  Sparkles,
} from 'lucide-react';
import type { CareerOSState, ProjectItem } from '../types';
import { fetchAIProjectIdea } from '../services/careerApi';

interface BuildSectionProps {
  state: CareerOSState;
  onToggleProjectMilestone: (projectId: string, milestoneId: string) => void;
  onUpdateProjectStatus: (projectId: string, status: ProjectItem['status']) => void;
  onToggleIncludeInResume: (projectId: string) => void;
  onAddProject: (project: ProjectItem) => void;
}

const STATUS_LABELS: Record<ProjectItem['status'], string> = {
  idea: 'Blueprint',
  building: 'Building',
  shipped: 'Shipped',
};

export const BuildSection: React.FC<BuildSectionProps> = ({
  state,
  onToggleProjectMilestone,
  onUpdateProjectStatus,
  onToggleIncludeInResume,
  onAddProject,
}) => {
  const [filter, setFilter] = useState<'all' | ProjectItem['status']>('all');
  const [interestFocus, setInterestFocus] = useState(
    'Developer productivity or climate telemetry tool that proves evaluation rigor'
  );
  const [aiIdea, setAiIdea] = useState<{
    title: string;
    summary: string;
    stack: string[];
    targetSkills: string[];
    milestones: string[];
    impactMetric: string;
  } | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newStack, setNewStack] = useState('TypeScript, React, PostgreSQL');
  const [newImpact, setNewImpact] = useState('');

  const filtered =
    filter === 'all' ? state.projects : state.projects.filter((p) => p.status === filter);

  const handleGenerateIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAI(true);
    setError(null);
    try {
      const idea = await fetchAIProjectIdea(state, interestFocus);
      setAiIdea(idea);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to design project blueprint.');
    } finally {
      setLoadingAI(false);
    }
  };

  const handleAdoptIdea = () => {
    if (!aiIdea) return;
    onAddProject({
      id: `proj-${Date.now()}`,
      title: aiIdea.title,
      summary: aiIdea.summary,
      status: 'building',
      stack: aiIdea.stack || [],
      targetSkills: aiIdea.targetSkills || [],
      milestones: (aiIdea.milestones || []).map((label, idx) => ({
        id: `pm-${Date.now()}-${idx}`,
        label,
        done: false,
      })),
      repoUrl: '',
      demoUrl: '',
      impactMetric: aiIdea.impactMetric,
      includeInResume: true,
    });
    setAiIdea(null);
  };

  const handleManualCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddProject({
      id: `proj-${Date.now()}`,
      title: newTitle.trim(),
      summary: newSummary.trim() || 'Student portfolio build.',
      status: 'building',
      stack: newStack
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      targetSkills: [],
      milestones: [
        { id: `pm-${Date.now()}-1`, label: 'Core implementation', done: false },
        { id: `pm-${Date.now()}-2`, label: 'Benchmark & documentation', done: false },
      ],
      repoUrl: '',
      demoUrl: '',
      impactMetric: newImpact.trim() || 'Record measurable benchmark upon launch',
      includeInResume: true,
    });
    setNewTitle('');
    setNewSummary('');
    setNewImpact('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Build & Showcase</h1>
          <p className="text-sm font-medium text-indigo-700">What can I create?</p>
          <p className="text-sm text-slate-600 max-w-2xl pt-0.5">
            Turn skills into tangible proof. Projects marked for resume sync flow automatically into your Professional Identity and Internship Selection briefs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> New Project
        </button>
      </div>

      {/* AI Project Architect Bar */}
      <div className="sleek-card rounded-xl p-5 space-y-4">
        <form
          onSubmit={handleGenerateIdea}
          className="flex flex-col md:flex-row md:items-center gap-3"
        >
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-3">
            <span className="text-xs font-semibold text-indigo-700 whitespace-nowrap">
              AI Project Architect:
            </span>
            <input
              type="text"
              aria-label="Project domain or skill gap focus"
              value={interestFocus}
              onChange={(e) => setInterestFocus(e.target.value)}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600"
              placeholder="What domain or gap should this project target?"
            />
          </div>
          <button
            type="submit"
            disabled={loadingAI}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-700 to-blue-700 text-white text-xs font-medium rounded-lg hover:from-indigo-800 hover:to-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loadingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {loadingAI ? 'Designing blueprint...' : 'Generate Gap-Closing Project'}
          </button>
        </form>

        {error && (
          <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </div>
        )}

        {aiIdea && (
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <div className="text-xs text-blue-700 font-medium">
                  Tailored Blueprint · Targets {(aiIdea.targetSkills || []).join(' · ')}
                </div>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">{aiIdea.title}</h3>
                <p className="text-sm text-slate-600 mt-1">{aiIdea.summary}</p>
              </div>
              <button
                type="button"
                onClick={handleAdoptIdea}
                className="px-3.5 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Start Project in Studio
              </button>
            </div>
            <div className="text-xs text-slate-600">
              <span className="font-medium text-slate-800">Stack:</span>{' '}
              {(aiIdea.stack || []).join(', ')} ·{' '}
              <span className="font-medium text-slate-800">Target impact:</span>{' '}
              {aiIdea.impactMetric}
            </div>
          </div>
        )}
      </div>

      {/* Manual Project Form */}
      {showAdd && (
        <form
          onSubmit={handleManualCreate}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <div className="text-sm font-semibold text-slate-900">Add Portfolio Project</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required
              aria-label="Project title"
              placeholder="Project title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              aria-label="Project tech stack"
              placeholder="Stack (comma-separated)"
              value={newStack}
              onChange={(e) => setNewStack(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <textarea
            rows={2}
            aria-label="Project engineering summary"
            placeholder="Concise engineering summary"
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <input
            type="text"
            aria-label="Project benchmark or impact metric"
            placeholder="Impact or benchmark metric (e.g. 95% accuracy at <120ms)"
            value={newImpact}
            onChange={(e) => setNewImpact(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 text-xs text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg cursor-pointer"
            >
              Save Project
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit" role="group" aria-label="Filter projects by status">
        {(['all', 'shipped', 'building', 'idea'] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              filter === key
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {key === 'all' ? 'All Projects' : STATUS_LABELS[key]}
          </button>
        ))}
      </div>

      {/* Project Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filtered.map((project) => {
          const showFallback = !project.imageUrl || failedImages[project.id];
          return (
            <div
              key={project.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                {/* Preview Media Slot (4:3) */}
                <div className="aspect-[16/9] bg-slate-100 border-b border-slate-200 overflow-hidden">
                  {!showFallback ? (
                    <img
                      src={project.imageUrl}
                      alt={`${project.title} showcase`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [project.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 flex flex-col items-center justify-center p-6 text-center">
                      <FolderKanban className="w-8 h-8 text-slate-400 mb-2" />
                      <div className="text-sm font-medium text-slate-700">{project.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {project.stack.slice(0, 3).join(' · ')}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500">
                        {STATUS_LABELS[project.status]} · {project.stack.slice(0, 4).join(' · ')}
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900">{project.title}</h3>
                    </div>

                    <select
                      aria-label={`Project status for ${project.title}`}
                      value={project.status}
                      onChange={(e) =>
                        onUpdateProjectStatus(project.id, e.target.value as ProjectItem['status'])
                      }
                      className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 cursor-pointer"
                    >
                      <option value="idea">Blueprint</option>
                      <option value="building">Building</option>
                      <option value="shipped">Shipped</option>
                    </select>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">{project.summary}</p>

                  <div className="text-xs text-slate-700 bg-slate-50 border border-slate-100 rounded-lg p-3">
                    <span className="font-semibold text-slate-900">Outcome / Benchmark: </span>
                    {project.impactMetric}
                  </div>

                  {/* Milestones */}
                  <div className="space-y-1.5 pt-2">
                    <div className="text-xs font-medium text-slate-500">Build Checklist</div>
                    {project.milestones.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={m.done}
                        onClick={() => onToggleProjectMilestone(project.id, m.id)}
                        className="w-full text-left flex items-center gap-2 py-1 text-xs text-slate-700 hover:text-slate-900 cursor-pointer"
                      >
                        {m.done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        )}
                        <span className={m.done ? 'line-through text-slate-500' : ''}>
                          {m.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={project.includeInResume}
                    onChange={() => onToggleIncludeInResume(project.id)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Sync to Resume & Identity</span>
                </label>

                <div className="flex items-center gap-3 text-slate-500">
                  {project.repoUrl && (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:text-slate-900"
                    >
                      Repo <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {project.demoUrl && (
                    <a
                      href={project.demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800"
                    >
                      Live Demo <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
