import React, { useState } from 'react';
import { Loader2, Printer, Sparkles } from 'lucide-react';
import type { CareerOSState, ProfessionalIdentity } from '../types';
import { polishIdentityCopy } from '../services/careerApi';

interface IdentitySectionProps {
  state: CareerOSState;
  onUpdateProfile: (patch: Partial<CareerOSState['profile']>) => void;
  onUpdateIdentity: (patch: Partial<ProfessionalIdentity>) => void;
}

export const IdentitySection: React.FC<IdentitySectionProps> = ({
  state,
  onUpdateProfile,
  onUpdateIdentity,
}) => {
  const [activeTab, setActiveTab] = useState<'resume' | 'portfolio' | 'outreach'>('resume');
  const [aiMode, setAiMode] = useState<'bullet' | 'headline' | 'cold_email'>('bullet');
  const [draftInput, setDraftInput] = useState(
    'Built a research explorer app using React and PostgreSQL that helped students search documents faster.'
  );
  const [targetContext, setTargetContext] = useState('Linear — Product Engineering Intern');
  const [aiResult, setAiResult] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const proficientSkills = state.skills.filter((s) => s.status === 'proficient');
  const learningSkills = state.skills.filter((s) => s.status === 'learning');
  const resumeProjects = state.projects.filter((p) => p.includeInResume);

  const handlePolish = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAI(true);
    setError(null);
    try {
      const res = await polishIdentityCopy(aiMode, draftInput, targetContext, state);
      setAiResult(res.result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to polish identity copy.');
    } finally {
      setLoadingAI(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Professional Identity</h1>
          <p className="text-sm font-medium text-cyan-700">How do I present myself?</p>
          <p className="text-sm text-slate-600 max-w-2xl pt-0.5">
            Live connected resume and portfolio synced automatically with your verified skills from Learn & Upskill and shipped projects from Build & Showcase.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Export / Print Resume
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Professional Identity Views"
        className="no-print flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit"
        onKeyDown={(e) => {
          const order: Array<'resume' | 'portfolio' | 'outreach'> = ['resume', 'portfolio', 'outreach'];
          const idx = order.indexOf(activeTab);
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            setActiveTab(order[(idx + 1) % order.length]);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setActiveTab(order[(idx - 1 + order.length) % order.length]);
          }
        }}
      >
        <button
          id="identity-tab-resume"
          type="button"
          role="tab"
          aria-selected={activeTab === 'resume'}
          aria-controls="identity-panel-resume"
          onClick={() => setActiveTab('resume')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
            activeTab === 'resume'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Live Synced Resume
        </button>
        <button
          id="identity-tab-portfolio"
          type="button"
          role="tab"
          aria-selected={activeTab === 'portfolio'}
          aria-controls="identity-panel-portfolio"
          onClick={() => setActiveTab('portfolio')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
            activeTab === 'portfolio'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Public Portfolio & Bio
        </button>
        <button
          id="identity-tab-outreach"
          type="button"
          role="tab"
          aria-selected={activeTab === 'outreach'}
          aria-controls="identity-panel-outreach"
          onClick={() => setActiveTab('outreach')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
            activeTab === 'outreach'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          AI Copy & Outreach Studio
        </button>
      </div>

      {/* Tab 1: Live Synced Resume */}
      {activeTab === 'resume' && (
        <div
          id="identity-panel-resume"
          role="tabpanel"
          aria-labelledby="identity-tab-resume"
          className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
        >
          {/* Printable Resume Sheet */}
          <div className="xl:col-span-8 print-only-area sleek-card rounded-xl p-8 lg:p-10 space-y-6 border-t-4 border-t-slate-900">
            <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {state.profile.name}
                </h2>
                <div className="text-xs text-slate-600 mt-1">
                  {state.profile.location} · {state.profile.email} · {state.identity.githubHandle} ·{' '}
                  {state.identity.portfolioSlug}
                </div>
              </div>
              <div className="text-xs font-medium text-cyan-800 text-right">
                Target: {state.profile.targetTrack}
              </div>
            </div>

            {/* Education */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 tracking-wide">Education</div>
              <div className="flex items-baseline justify-between text-sm">
                <div>
                  <span className="font-semibold text-slate-900">{state.profile.university}</span>
                  <span className="text-slate-600"> — B.S. {state.profile.major}</span>
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  Expected {state.profile.graduationYear}
                </span>
              </div>
            </div>

            {/* Verified Skills (Synced from Block 3) */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 tracking-wide">
                Technical Skills <span className="no-print text-slate-500 font-normal">(Synced from Learn & Upskill)</span>
              </div>
              <div className="text-xs text-slate-700 leading-relaxed">
                <span className="font-medium text-slate-900">Proficient: </span>
                {proficientSkills.map((s) => s.name).join(' · ') || 'Mark skills proficient in Learn & Upskill'}
              </div>
              {learningSkills.length > 0 && (
                <div className="text-xs text-slate-500 leading-relaxed">
                  <span className="font-medium text-slate-700">Active Study: </span>
                  {learningSkills.map((s) => s.name).join(' · ')}
                </div>
              )}
            </div>

            {/* Experience */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-900 tracking-wide">Experience</div>
              {state.identity.experiences.map((exp) => (
                <div key={exp.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <div>
                      <span className="font-semibold text-slate-900">{exp.role}</span>
                      <span className="text-slate-600"> · {exp.organization}</span>
                    </div>
                    <span className="text-xs text-slate-500 tabular-nums shrink-0">
                      {exp.period}
                    </span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700 leading-relaxed">
                    {exp.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            {/* Selected Projects (Synced from Block 4) */}
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-900 tracking-wide">
                Selected Engineering Projects{' '}
                <span className="no-print text-slate-500 font-normal">(Synced from Build & Showcase)</span>
              </div>
              {resumeProjects.map((proj) => (
                <div key={proj.id} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold text-slate-900">{proj.title}</span>
                    <span className="text-xs text-slate-500">{proj.stack.slice(0, 4).join(' · ')}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {proj.summary} <span className="font-medium text-slate-900">{proj.impactMetric}.</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Quick Editor */}
          <div className="no-print xl:col-span-4 sleek-card rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Your Profile & Identity Links</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Full Name</span>
                <input
                  type="text"
                  value={state.profile.name}
                  onChange={(e) => onUpdateProfile({ name: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-600">Location</span>
                <input
                  type="text"
                  value={state.profile.location}
                  onChange={(e) => onUpdateProfile({ location: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600">Email</span>
              <input
                type="email"
                value={state.profile.email}
                onChange={(e) => onUpdateProfile({ email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600">Headline</span>
              <input
                type="text"
                value={state.identity.headline}
                onChange={(e) => onUpdateIdentity({ headline: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600">GitHub URL</span>
              <input
                type="text"
                value={state.identity.githubHandle}
                onChange={(e) => onUpdateIdentity({ githubHandle: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600">LinkedIn URL</span>
              <input
                type="text"
                value={state.identity.linkedinHandle}
                onChange={(e) => onUpdateIdentity({ linkedinHandle: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600">Elevator Pitch (30 sec)</span>
              <textarea
                rows={5}
                value={state.identity.elevatorPitch}
                onChange={(e) => onUpdateIdentity({ elevatorPitch: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg leading-relaxed"
              />
            </label>
          </div>
        </div>
      )}

      {/* Tab 2: Public Portfolio & Bio */}
      {activeTab === 'portfolio' && (
        <div
          id="identity-panel-portfolio"
          role="tabpanel"
          aria-labelledby="identity-tab-portfolio"
          className="sleek-card rounded-xl overflow-hidden"
        >
          <div className="bg-gradient-to-br from-[#0B1220] via-[#111C33] to-[#162742] text-white p-6 lg:p-10 flex flex-col md:flex-row items-start md:items-center gap-6">
            <img
              src={state.profile.avatarUrl}
              alt={state.profile.name}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-xl object-cover border border-slate-700 shrink-0"
            />
            <div className="space-y-1.5">
              <div className="text-xs text-slate-300">
                {state.profile.university} · {state.profile.location} · {state.identity.portfolioSlug}
              </div>
              <h2 className="text-2xl font-semibold text-white">{state.profile.name}</h2>
              <p className="text-sm font-medium text-teal-300">{state.identity.headline}</p>
              <p className="text-sm text-slate-300 max-w-2xl leading-relaxed pt-1">
                {state.identity.bio}
              </p>
            </div>
          </div>

          <div className="p-6 lg:p-10 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Featured Portfolio Work</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {resumeProjects.map((p) => (
                <div key={p.id} className="border border-slate-200 rounded-xl p-5 space-y-2 hover:border-slate-300 transition-colors">
                  <div className="text-xs font-medium text-indigo-700">{p.stack.slice(0, 3).join(' · ')}</div>
                  <div className="text-base font-semibold text-slate-900">{p.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{p.summary}</p>
                  <div className="pt-2 text-xs font-medium text-slate-800">{p.impactMetric}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: AI Copy & Outreach Studio */}
      {activeTab === 'outreach' && (
        <div
          id="identity-panel-outreach"
          role="tabpanel"
          aria-labelledby="identity-tab-outreach"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <form
            onSubmit={handlePolish}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">AI Identity Polisher</h3>
              <div role="tablist" aria-label="AI Identity Polisher Mode" className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    ['bullet', 'Resume Bullet'],
                    ['headline', 'Headline & Bio'],
                    ['cold_email', 'Cold Outreach'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={aiMode === m}
                    onClick={() => setAiMode(m)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      aiMode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                Target Company / Role Context
              </span>
              <input
                type="text"
                value={targetContext}
                onChange={(e) => setTargetContext(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                {aiMode === 'bullet'
                  ? 'Draft Resume Bullet or Project Note'
                  : aiMode === 'headline'
                    ? 'Emphasis / Tone Preferences'
                    : 'Why are you reaching out to this team?'}
              </span>
              <textarea
                rows={4}
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </label>

            {error && (
              <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loadingAI}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              {loadingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {loadingAI ? 'Polishing...' : 'Generate Grounded Copy'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-3 min-h-[260px]">
            <div className="text-sm font-semibold text-slate-900">Refined Output</div>
            {aiResult ? (
              <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {aiResult}
              </div>
            ) : (
              <div className="text-xs text-slate-500 pt-4">
                Generated bullets, headlines, or outreach drafts grounded in your real CareerOS projects will appear here.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
