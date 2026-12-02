import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  ApplicationStage,
  BlockId,
  CareerOSState,
  JobApplication,
} from '../types';
import { computeJobReadiness } from '../utils/osHelpers';
import { fetchJobCoachStrategy, sendMockInterviewTurn } from '../services/careerApi';

interface JobsSectionProps {
  state: CareerOSState;
  onUpdateJobStage: (jobId: string, stage: ApplicationStage) => void;
  onAddJob: (job: JobApplication) => void;
  onSaveJobStrategy: (jobId: string, strategy: string) => void;
  onNavigate: (block: BlockId) => void;
}

const STAGES: ApplicationStage[] = ['Saved', 'Applied', 'Interviewing', 'Offer'];

export const JobsSection: React.FC<JobsSectionProps> = ({
  state,
  onUpdateJobStage,
  onAddJob,
  onSaveJobStrategy,
  onNavigate,
}) => {
  const [stageFilter, setStageFilter] = useState<'All' | ApplicationStage>('All');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(
    state.jobs[0]?.id ?? null
  );
  const [showAdd, setShowAdd] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newLocation, setNewLocation] = useState('San Francisco, CA');
  const [newDeadline, setNewDeadline] = useState('2027-02-28');
  const [newReqs, setNewReqs] = useState('TypeScript & React Architecture, LLM Evaluation Harnesses');

  // Selection Strategy + Mock Interview state
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);
  const [interviewMessages, setInterviewMessages] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([]);
  const [interviewInput, setInterviewInput] = useState('');
  const [interviewLoading, setInterviewLoading] = useState(false);

  const jobReadinessMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeJobReadiness>>();
    for (const job of state.jobs) {
      map.set(job.id, computeJobReadiness(job, state));
    }
    return map;
  }, [state]);

  const selectedJob = state.jobs.find((j) => j.id === selectedJobId) ?? null;
  const selectedReadiness = selectedJob
    ? (jobReadinessMap.get(selectedJob.id) ?? computeJobReadiness(selectedJob, state))
    : null;

  const filteredJobs = useMemo(
    () =>
      stageFilter === 'All'
        ? state.jobs
        : state.jobs.filter((j) => j.stage === stageFilter),
    [state.jobs, stageFilter]
  );

  const handleSelectJob = (jobId: string) => {
    setSelectedJobId(jobId);
    setInterviewMessages([]);
    setCoachError(null);
  };

  const handleGenerateStrategy = async (job: JobApplication) => {
    setCoachLoading(true);
    setCoachError(null);
    try {
      const res = await fetchJobCoachStrategy(job, state);
      onSaveJobStrategy(job.id, res.strategy);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : 'Unable to generate coaching strategy.');
    } finally {
      setCoachLoading(false);
    }
  };

  const startMockInterview = async (job: JobApplication) => {
    setInterviewLoading(true);
    setCoachError(null);
    try {
      const res = await sendMockInterviewTurn(job, [], state);
      setInterviewMessages([{ role: 'assistant', content: res.reply }]);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : 'Unable to start mock interview.');
    } finally {
      setInterviewLoading(false);
    }
  };

  const sendInterviewReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob || !interviewInput.trim() || interviewLoading) return;
    const nextHistory = [
      ...interviewMessages,
      { role: 'user' as const, content: interviewInput.trim() },
    ];
    setInterviewMessages(nextHistory);
    setInterviewInput('');
    setInterviewLoading(true);
    setCoachError(null);
    try {
      const res = await sendMockInterviewTurn(selectedJob, nextHistory, state);
      setInterviewMessages([
        ...nextHistory,
        { role: 'assistant', content: res.reply },
      ]);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : 'Mock interview reply failed.');
    } finally {
      setInterviewLoading(false);
    }
  };

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.trim() || !newRole.trim()) return;
    const created: JobApplication = {
      id: `job-${Date.now()}`,
      company: newCompany.trim(),
      role: newRole.trim(),
      type: 'Internship',
      location: newLocation.trim() || 'Remote',
      deadline: newDeadline || '2027-03-01',
      stage: 'Saved',
      requirements: newReqs
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean),
      notes: '',
    };
    onAddJob(created);
    setSelectedJobId(created.id);
    setNewCompany('');
    setNewRole('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Internships & Jobs</h1>
          <p className="text-sm font-medium text-rose-700">How do I get selected?</p>
          <p className="text-sm text-slate-600 max-w-2xl pt-0.5">
            Every role’s readiness score updates live as you master skills in Learn & Upskill and ship projects in Build & Showcase. Select any role to run tailored interview prep.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Target Role
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreateJob}
          className="sleek-card rounded-xl p-5 space-y-3"
        >
          <div className="text-sm font-semibold text-slate-900">Add Internship or New Grad Role</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              aria-label="Company name"
              placeholder="Company"
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              required
              aria-label="Role title"
              placeholder="Role Title"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              aria-label="Role location"
              placeholder="Location"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="date"
              aria-label="Application deadline"
              value={newDeadline}
              onChange={(e) => setNewDeadline(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg tabular-nums"
            />
          </div>
          <input
            type="text"
            aria-label="Required skills"
            placeholder="Key required skills (comma-separated, matching Learn & Upskill)"
            value={newReqs}
            onChange={(e) => setNewReqs(e.target.value)}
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
              Add to Pipeline
            </button>
          </div>
        </form>
      )}

      {/* Stage Filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit" role="group" aria-label="Filter applications by stage">
        {(['All', ...STAGES] as const).map((stage) => (
          <button
            key={stage}
            type="button"
            aria-pressed={stageFilter === stage}
            onClick={() => setStageFilter(stage)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              stageFilter === stage
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {stage}
          </button>
        ))}
      </div>

      {/* Main Split: High-Density Table + Selection Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 sleek-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Company & Role</th>
                  <th className="py-3 px-3">Deadline</th>
                  <th className="py-3 px-3">Stage</th>
                  <th className="py-3 px-4 text-right">Skill Fit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredJobs.map((job) => {
                  const readiness =
                    jobReadinessMap.get(job.id) ?? computeJobReadiness(job, state);
                  const isSelected = job.id === selectedJobId;
                  const fitTone =
                    readiness.percent >= 75
                      ? 'text-emerald-700'
                      : readiness.percent >= 50
                        ? 'text-blue-700'
                        : 'text-amber-700';

                  return (
                    <tr
                      key={job.id}
                      onClick={() => handleSelectJob(job.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectJob(job.id);
                          }}
                          aria-pressed={isSelected}
                          aria-label={`Inspect ${job.company} — ${job.role}`}
                          className="text-left w-full cursor-pointer"
                        >
                          <div className="font-semibold text-slate-900">{job.company}</div>
                          <div className="text-xs text-slate-600">{job.role}</div>
                        </button>
                      </td>
                      <td className="py-3.5 px-3 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                        {job.deadline}
                      </td>
                      <td
                        className="py-3.5 px-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Stage for ${job.company}`}
                          value={job.stage}
                          onChange={(e) =>
                            onUpdateJobStage(job.id, e.target.value as ApplicationStage)
                          }
                          className="px-2 py-1 text-xs font-medium border border-slate-200 rounded-md bg-white text-slate-700 cursor-pointer"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={`py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums ${fitTone}`}>
                        {readiness.percent}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Selection Readiness Studio */}
        {selectedJob && selectedReadiness ? (
          <div className="xl:col-span-5 sleek-card rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs text-slate-500">
                  {selectedJob.type} · {selectedJob.location} · Due {selectedJob.deadline}
                </div>
                <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
                  {selectedJob.company} — {selectedJob.role}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJobId(null)}
                aria-label="Close selection readiness panel"
                className="p-1 text-slate-500 hover:text-slate-800 xl:hidden cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Matched vs Missing Skills */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">Role Fit Breakdown</span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {selectedReadiness.percent}% match
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-emerald-600 rounded-full transition-all duration-300"
                  style={{ width: `${selectedReadiness.percent}%` }}
                />
              </div>
              <div className="text-slate-600">
                <span className="font-medium text-emerald-700">Verified: </span>
                {selectedReadiness.matched.length > 0
                  ? selectedReadiness.matched.join(', ')
                  : 'None yet'}
              </div>
              <div className="text-slate-600">
                <span className="font-medium text-amber-700">To strengthen: </span>
                {selectedReadiness.missing.length > 0
                  ? selectedReadiness.missing.join(', ')
                  : 'All listed skills verified'}
              </div>
              {selectedReadiness.missing.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('learn')}
                  className="inline-flex items-center gap-1 text-blue-700 font-medium hover:text-blue-800 cursor-pointer"
                >
                  Close these skill gaps in Learn & Upskill <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {coachError && (
              <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                {coachError}
              </div>
            )}

            {/* Tailored Strategy & Cover Note */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Selection Strategy & Application Note
                </span>
                <button
                  type="button"
                  onClick={() => handleGenerateStrategy(selectedJob)}
                  disabled={coachLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {coachLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {selectedJob.aiPrepStrategy ? 'Refresh Brief' : 'Generate Strategy'}
                </button>
              </div>
              {selectedJob.aiPrepStrategy ? (
                <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3.5 whitespace-pre-line leading-relaxed">
                  {selectedJob.aiPrepStrategy}
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Generate a custom application brief referencing your actual shipped projects and missing skills.
                </p>
              )}
            </div>

            {/* Interactive AI Mock Interview */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  Interactive Mock Interview
                </span>
                <button
                  type="button"
                  onClick={() => startMockInterview(selectedJob)}
                  disabled={interviewLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {interviewMessages.length > 0 ? 'Restart Interview' : 'Start Mock Interview'}
                </button>
              </div>

              {interviewMessages.length > 0 && (
                <div className="space-y-3">
                  <div className="max-h-60 overflow-y-auto space-y-2.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    {interviewMessages.map((msg, i) => (
                      <div
                        key={i}
                        className={`text-xs leading-relaxed p-2.5 rounded-lg ${
                          msg.role === 'assistant'
                            ? 'bg-white border border-slate-200 text-slate-800'
                            : 'bg-blue-700 text-white ml-6'
                        }`}
                      >
                        <div className="font-semibold mb-0.5 opacity-80">
                          {msg.role === 'assistant' ? `${selectedJob.company} Interviewer` : 'You'}
                        </div>
                        <div className="whitespace-pre-line">{msg.content}</div>
                      </div>
                    ))}
                  </div>

                  {interviewLoading && (
                    <div role="status" aria-live="polite" className="sr-only">
                      Generating interviewer response...
                    </div>
                  )}

                  <form onSubmit={sendInterviewReply} className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Interview answer"
                      value={interviewInput}
                      onChange={(e) => setInterviewInput(e.target.value)}
                      placeholder="Type your interview answer..."
                      className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="submit"
                      disabled={interviewLoading || !interviewInput.trim()}
                      className="px-3 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                      aria-label="Send interview answer"
                    >
                      {interviewLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
            Select any internship or job row to open its Selection Readiness Studio.
          </div>
        )}
      </div>
    </div>
  );
};
