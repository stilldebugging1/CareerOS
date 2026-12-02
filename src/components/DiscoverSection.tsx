import React, { useState } from 'react';
import { Check, Compass, Loader2, Plus, Sparkles, X } from 'lucide-react';
import type { BlockId, CareerOSState, DiscoveredTrack } from '../types';
import { fetchDiscoveredTracks } from '../services/careerApi';

interface DiscoverSectionProps {
  state: CareerOSState;
  onUpdateProfile: (patch: Partial<CareerOSState['profile']>) => void;
  onSetDiscoveredTracks: (tracks: DiscoveredTrack[]) => void;
  onAdoptTrack: (track: DiscoveredTrack) => void;
  onNavigate: (block: BlockId) => void;
}

export const DiscoverSection: React.FC<DiscoverSectionProps> = ({
  state,
  onUpdateProfile,
  onSetDiscoveredTracks,
  onAdoptTrack,
  onNavigate,
}) => {
  const [curiosityPrompt, setCuriosityPrompt] = useState(
    'I enjoy building interactive web products and working with AI models, but I want a path with strong ownership and concrete engineering proof.'
  );
  const [newInterest, setNewInterest] = useState('');
  const [newStrength, setNewStrength] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDiscoveredTracks(state.profile, curiosityPrompt);
      if (Array.isArray(data.tracks) && data.tracks.length > 0) {
        onSetDiscoveredTracks(data.tracks);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate career discovery tracks.');
    } finally {
      setLoading(false);
    }
  };

  const addInterest = () => {
    const trimmed = newInterest.trim();
    if (!trimmed || state.profile.interests.includes(trimmed)) return;
    onUpdateProfile({ interests: [...state.profile.interests, trimmed] });
    setNewInterest('');
  };

  const removeInterest = (item: string) => {
    onUpdateProfile({
      interests: state.profile.interests.filter((i) => i !== item),
    });
  };

  const addStrength = () => {
    const trimmed = newStrength.trim();
    if (!trimmed || state.profile.strengths.includes(trimmed)) return;
    onUpdateProfile({ strengths: [...state.profile.strengths, trimmed] });
    setNewStrength('');
  };

  const removeStrength = (item: string) => {
    onUpdateProfile({
      strengths: state.profile.strengths.filter((s) => s !== item),
    });
  };

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Discover</h1>
          <p className="text-sm font-medium text-blue-700">Where should I start?</p>
          <p className="text-sm text-slate-600 max-w-2xl pt-0.5">
            Map your academic background, strengths, and curiosities into realistic career tracks. Adopting a track recalibrates your Roadmap, Skill Gaps, and Project Studio across CareerOS.
          </p>
        </div>
        <div className="text-xs text-slate-600 shrink-0">
          Active track: <span className="font-semibold text-blue-700">{state.profile.targetTrack}</span>
        </div>
      </div>

      {/* Two-Column Compass + Discovery Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Student Profile & Compass Inputs */}
        <div className="lg:col-span-5 sleek-card rounded-xl p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Career Compass Inputs</h2>
            <p className="text-xs text-slate-500 mt-1">
              Keep your baseline signal accurate so every module stays aligned.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Your Name</span>
              <input
                type="text"
                value={state.profile.name}
                onChange={(e) => onUpdateProfile({ name: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">University</span>
              <input
                type="text"
                value={state.profile.university}
                onChange={(e) => onUpdateProfile({ university: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Major / Focus</span>
              <input
                type="text"
                value={state.profile.major}
                onChange={(e) => onUpdateProfile({ major: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Graduation & Weekly Hrs</span>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Graduation Year"
                  value={state.profile.graduationYear}
                  onChange={(e) => onUpdateProfile({ graduationYear: e.target.value })}
                  className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
                <input
                  type="number"
                  aria-label="Weekly Prep Hours"
                  min={2}
                  max={60}
                  value={state.profile.weeklyHours}
                  onChange={(e) => onUpdateProfile({ weeklyHours: Number(e.target.value) || 10 })}
                  className="w-full px-2.5 py-2 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-blue-600"
                />
              </div>
            </label>
          </div>

          {/* Interests Editor */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">Domains & Curiosities</div>
            <div className="flex flex-wrap gap-2">
              {state.profile.interests.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => removeInterest(item)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-blue-900 bg-blue-50/80 hover:bg-blue-100 rounded-md transition-colors cursor-pointer"
                  title="Click to remove"
                >
                  <span>{item}</span>
                  <X className="w-3 h-3 text-blue-500" />
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Add domain or curiosity"
                placeholder="Add domain (e.g. Robotics, FinTech)"
                value={newInterest}
                onChange={(e) => setNewInterest(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addInterest())}
                className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={addInterest}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Strengths Editor */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">Core Strengths</div>
            <div className="flex flex-wrap gap-2">
              {state.profile.strengths.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => removeStrength(item)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-teal-900 bg-teal-50/80 hover:bg-teal-100 rounded-md transition-colors cursor-pointer"
                  title="Click to remove"
                >
                  <span>{item}</span>
                  <X className="w-3 h-3 text-teal-600" />
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                aria-label="Add core strength"
                placeholder="Add strength (e.g. Data Storytelling)"
                value={newStrength}
                onChange={(e) => setNewStrength(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addStrength())}
                className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={addStrength}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Curiosity Prompt Form */}
          <form onSubmit={handleDiscover} className="space-y-3 pt-4 border-t border-slate-100">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                What feels confusing or exciting right now?
              </span>
              <textarea
                rows={3}
                value={curiosityPrompt}
                onChange={(e) => setCuriosityPrompt(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                placeholder="Describe what kind of work energizes you or roles you are torn between..."
              />
            </label>
            {error && (
              <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-700 to-indigo-700 text-white text-sm font-medium rounded-lg hover:from-blue-800 hover:to-indigo-800 disabled:opacity-60 shadow-sm transition-all cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
              {loading ? 'Synthesizing career tracks...' : 'Discover Matching Career Tracks'}
            </button>
          </form>
        </div>

        {/* Right: Discovered Tracks Comparison */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recommended Career Tracks</h2>
            <span className="text-xs text-slate-500">
              Select a track to sync your entire CareerOS
            </span>
          </div>

          <div className="space-y-4">
            {state.discoveredTracks.map((track) => {
              const isAdopted =
                state.profile.targetTrack.toLowerCase() === track.title.toLowerCase();
              return (
                <div
                  key={track.id}
                  className={`rounded-xl p-6 transition-all border ${
                    isAdopted
                      ? 'bg-gradient-to-br from-white via-white to-blue-50/40 border-blue-600 ring-1 ring-blue-600/15 shadow-sm'
                      : 'sleek-card hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>{isAdopted ? 'Active OS Track' : 'Candidate Track'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{track.coreSkills.slice(0, 3).join(' / ')}</span>
                      </div>
                      <h3 className="text-lg font-semibold text-slate-900">{track.title}</h3>
                      <p className="text-sm text-slate-600">{track.tagline}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onAdoptTrack(track);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isAdopted
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {isAdopted ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Active Track
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" /> Adopt This Track
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">Why this fits you</div>
                      <p className="text-slate-700 text-xs leading-relaxed">{track.fitReason}</p>
                    </div>
                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">Day-in-the-life reality</div>
                      <p className="text-slate-700 text-xs leading-relaxed">{track.dayInTheLife}</p>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="text-slate-600">
                      <span className="font-medium text-slate-800">First 30 days:</span>{' '}
                      {track.first30Days}
                    </div>
                    {isAdopted && (
                      <button
                        type="button"
                        onClick={() => onNavigate('roadmap')}
                        className="text-blue-700 font-medium hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        View connected Roadmap →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
