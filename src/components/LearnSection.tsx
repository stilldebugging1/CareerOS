import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Loader2, Play, Plus, Sparkles, X } from 'lucide-react';
import type { CareerOSState, SkillItem, SkillStatus } from '../types';
import { fetchSkillDrill, type DrillQuestion } from '../services/careerApi';

interface LearnSectionProps {
  state: CareerOSState;
  onUpdateSkillStatus: (skillId: string, status: SkillStatus) => void;
  onAddSkill: (skill: SkillItem) => void;
}

const STATUS_LABELS: Record<SkillStatus, string> = {
  not_started: 'Not Started',
  learning: 'Learning',
  proficient: 'Proficient',
};

export const LearnSection: React.FC<LearnSectionProps> = ({
  state,
  onUpdateSkillStatus,
  onAddSkill,
}) => {
  const [filter, setFilter] = useState<'all' | SkillStatus>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('AI Engineering');
  const [newResource, setNewResource] = useState('');
  const [newDeliverable, setNewDeliverable] = useState('');

  // Interactive AI Skill Drill state
  const [activeSkill, setActiveSkill] = useState<SkillItem | null>(null);
  const [drillLoading, setDrillLoading] = useState(false);
  const [drillError, setDrillError] = useState<string | null>(null);
  const [studyBrief, setStudyBrief] = useState('');
  const [questions, setQuestions] = useState<DrillQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const proficientCount = state.skills.filter((s) => s.status === 'proficient').length;
  const learningCount = state.skills.filter((s) => s.status === 'learning').length;
  const gapCount = state.skills.filter((s) => s.status === 'not_started').length;

  const filtered =
    filter === 'all' ? state.skills : state.skills.filter((s) => s.status === filter);

  const startDrill = async (skill: SkillItem) => {
    setActiveSkill(skill);
    setDrillLoading(true);
    setDrillError(null);
    setQuestions([]);
    setAnswers({});
    setStudyBrief('');
    try {
      const data = await fetchSkillDrill(
        skill.name,
        state.profile.targetTrack,
        STATUS_LABELS[skill.status]
      );
      setStudyBrief(data.studyBrief);
      setQuestions(data.questions || []);
    } catch (err) {
      setDrillError(err instanceof Error ? err.message : 'Unable to load skill diagnostic.');
    } finally {
      setDrillLoading(false);
    }
  };

  const handleCreateSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddSkill({
      id: `sk-${Date.now()}`,
      name: newName.trim(),
      category: newCategory.trim() || 'Core Engineering',
      status: 'learning',
      priority: 'core',
      estimatedHours: 12,
      completedHours: 0,
      resourceTitle: newResource.trim() || `Hands-on ${newName.trim()} Study Guide`,
      resourceType: 'Hands-on Lab',
      deliverable: newDeliverable.trim() || `Ship one verified demo using ${newName.trim()}`,
    });
    setNewName('');
    setNewResource('');
    setNewDeliverable('');
    setShowAdd(false);
  };

  const correctCount = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correctIndex ? acc + 1 : acc),
    0
  );
  const allAnswered = questions.length > 0 && Object.keys(answers).length === questions.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Learn & Upskill</h1>
          <p className="text-sm font-medium text-emerald-700">What should I learn?</p>
          <p className="text-sm text-slate-600 max-w-2xl pt-0.5">
            Targeted skill matrix for <span className="font-medium text-slate-900">{state.profile.targetTrack}</span>. Verifying proficiency immediately boosts your Job Fit readiness and updates your Resume skills.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums shrink-0">
          <span>
            <strong className="text-emerald-700">{proficientCount}</strong> Proficient ·{' '}
            <strong className="text-blue-700">{learningCount}</strong> Learning ·{' '}
            <strong className="text-slate-900">{gapCount}</strong> Gaps
          </span>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Skill
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreateSkill}
          className="sleek-card rounded-xl p-5 space-y-4"
        >
          <div className="text-sm font-semibold text-slate-900">Add Target Skill</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              aria-label="Skill name"
              placeholder="Skill name (e.g. Redis Caching)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              aria-label="Skill category"
              placeholder="Category"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              aria-label="Primary learning resource"
              placeholder="Primary learning resource"
              value={newResource}
              onChange={(e) => setNewResource(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <input
            type="text"
            aria-label="Concrete proof deliverable"
            placeholder="Concrete proof deliverable (what you will build to prove it)"
            value={newDeliverable}
            onChange={(e) => setNewDeliverable(e.target.value)}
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
              Save Skill
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit" role="group" aria-label="Filter skills by proficiency status">
        {(['all', 'learning', 'not_started', 'proficient'] as const).map((key) => (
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
            {key === 'all' ? 'All Skills' : STATUS_LABELS[key]}
          </button>
        ))}
      </div>

      {/* Main Split: Skill Grid + Interactive AI Drill Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className={`${activeSkill ? 'xl:col-span-7' : 'xl:col-span-12'} space-y-3`}>
          <div className="sleek-card rounded-xl divide-y divide-slate-100 overflow-hidden">
            {filtered.map((skill) => {
              const statusColor =
                skill.status === 'proficient'
                  ? 'text-emerald-700'
                  : skill.status === 'learning'
                    ? 'text-blue-700'
                    : 'text-slate-500';
              const barColor =
                skill.status === 'proficient'
                  ? 'bg-emerald-600'
                  : skill.status === 'learning'
                    ? 'bg-blue-600'
                    : 'bg-slate-300';
              const progressPct = Math.min(
                100,
                Math.round((skill.completedHours / (skill.estimatedHours || 1)) * 100)
              );
              return (
                <div
                  key={skill.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1.5 max-w-xl flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                      <span className="font-medium text-slate-700">{skill.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {skill.priority === 'core' ? 'Core Required' : 'Differentiator'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {skill.completedHours}/{skill.estimatedHours} hrs
                      </span>
                    </div>
                    <div className="text-base font-semibold text-slate-900">{skill.name}</div>
                    <div className="h-1 w-48 max-w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="text-xs text-slate-600">
                      <span className="font-medium text-slate-700">{skill.resourceType}:</span>{' '}
                      {skill.resourceTitle}
                    </div>
                    <div className="text-xs text-slate-500">
                      Proof deliverable: {skill.deliverable}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Status for ${skill.name}`}
                      value={skill.status}
                      onChange={(e) =>
                        onUpdateSkillStatus(skill.id, e.target.value as SkillStatus)
                      }
                      className={`px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg cursor-pointer ${statusColor}`}
                    >
                      <option value="not_started">Not Started</option>
                      <option value="learning">Learning</option>
                      <option value="proficient">Proficient</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => startDrill(skill)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-3 h-3" /> Skill Check
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive AI Skill Check Drawer */}
        {activeSkill && (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs text-blue-700 font-medium flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Applied Skill Diagnostic
                </div>
                <h3 className="text-base font-semibold text-slate-900 mt-1">
                  {activeSkill.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSkill(null)}
                className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                aria-label="Close skill check"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {drillLoading && (
              <div
                role="status"
                aria-live="polite"
                className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-600"
              >
                <Loader2 className="w-5 h-5 animate-spin text-blue-700" aria-hidden="true" />
                Generating applied scenarios for {activeSkill.name}...
              </div>
            )}

            {drillError && (
              <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                {drillError}
              </div>
            )}

            {!drillLoading && !drillError && questions.length > 0 && (
              <div className="space-y-5">
                {studyBrief && (
                  <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                    <span className="font-semibold text-slate-800 block mb-1">
                      Focus Brief
                    </span>
                    {studyBrief}
                  </div>
                )}

                <div className="space-y-5">
                  {questions.map((q, qIdx) => {
                    const selected = answers[qIdx];
                    const hasAnswered = selected !== undefined;
                    return (
                      <div key={qIdx} className="space-y-2.5">
                        <div className="text-sm font-medium text-slate-900">
                          {qIdx + 1}. {q.prompt}
                        </div>
                        <div className="space-y-1.5">
                          {q.options.map((opt, oIdx) => {
                            const isSelected = selected === oIdx;
                            const isCorrect = q.correctIndex === oIdx;
                            let btnStyle =
                              'bg-white border-slate-200 text-slate-700 hover:bg-slate-50';
                            if (hasAnswered) {
                              if (isCorrect) {
                                btnStyle =
                                  'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium';
                              } else if (isSelected) {
                                btnStyle = 'bg-red-50 border-red-300 text-red-900';
                              }
                            }
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                disabled={hasAnswered}
                                onClick={() =>
                                  setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                }
                                className={`w-full text-left px-3 py-2 text-xs border rounded-lg transition-colors cursor-pointer ${btnStyle}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {hasAnswered && (
                          <p className="text-xs text-slate-600 bg-slate-50 rounded-md p-2.5">
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {allAnswered && (
                  <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-700 tabular-nums">
                      Result: <strong>{correctCount}/{questions.length}</strong> scenario matches
                    </div>
                    {activeSkill.status !== 'proficient' && correctCount >= 2 ? (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSkillStatus(activeSkill.id, 'proficient');
                          setActiveSkill({ ...activeSkill, status: 'proficient' });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Proficient
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startDrill(activeSkill)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" /> Retry New Scenarios
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
