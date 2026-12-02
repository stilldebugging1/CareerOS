import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import type { CareerOSState, OpportunityItem } from '../types';
import { fetchOpportunityPitch } from '../services/careerApi';
import { isTrackRelevantToOpportunity } from '../utils/osHelpers';

interface OpportunitiesSectionProps {
  state: CareerOSState;
  onUpdateOpportunityStatus: (id: string, status: OpportunityItem['status']) => void;
  onSaveOpportunityPitch: (id: string, pitch: string) => void;
}

const CATEGORIES: Array<'All' | OpportunityItem['category']> = [
  'All',
  'Hackathon',
  'Fellowship',
  'Open Source',
  'Research Grant',
  'Competition',
];

export const OpportunitiesSection: React.FC<OpportunitiesSectionProps> = ({
  state,
  onUpdateOpportunityStatus,
  onSaveOpportunityPitch,
}) => {
  const [category, setCategory] = useState<'All' | OpportunityItem['category']>('All');
  const [onlyRelevant, setOnlyRelevant] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = state.opportunities.filter((opp) => {
    if (category !== 'All' && opp.category !== category) return false;
    if (onlyRelevant && !isTrackRelevantToOpportunity(opp, state.profile.targetTrack, state.discoveredTracks)) {
      return false;
    }
    return true;
  });

  const handleGeneratePitch = async (opp: OpportunityItem) => {
    setLoadingId(opp.id);
    setError(null);
    try {
      const res = await fetchOpportunityPitch(opp, state);
      onSaveOpportunityPitch(opp.id, res.pitch);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate pitch angle.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Opportunities</h1>
          <p className="text-sm font-medium text-amber-700">Where can I participate?</p>
          <p className="text-sm text-slate-600 max-w-2xl pt-0.5">
            Hackathons, fellowships, open-source programs, and research grants filtered against your <span className="font-medium text-slate-900">{state.profile.targetTrack}</span> track. Generate a submission angle grounded in your actual projects.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={onlyRelevant}
            onChange={(e) => setOnlyRelevant(e.target.checked)}
            className="rounded border-slate-300 text-amber-700 focus:ring-amber-600"
          />
          <span>Show only {state.profile.targetTrack} matches</span>
        </label>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full" role="group" aria-label="Filter opportunities by category">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              category === cat
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
          {error}
        </div>
      )}

      {/* Opportunity Cards */}
      <div className="space-y-4">
        {visible.length === 0 && (
          <div className="sleek-card rounded-xl p-8 text-center text-sm text-slate-500">
            No opportunities match the active filters. Clear the track filter or select All categories.
          </div>
        )}

        {visible.map((opp) => {
          const isMatch = isTrackRelevantToOpportunity(
            opp,
            state.profile.targetTrack,
            state.discoveredTracks
          );
          return (
            <div key={opp.id} className="sleek-card rounded-xl p-6 space-y-4 hover:border-slate-300 transition-colors">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span className="font-semibold text-amber-800">{opp.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{opp.organizer}</span>
                    <span aria-hidden="true">·</span>
                    <span>Deadline {opp.deadline}</span>
                    {isMatch && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-700 font-semibold">Track Match</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{opp.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{opp.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label={`Status for ${opp.title}`}
                    value={opp.status}
                    onChange={(e) =>
                      onUpdateOpportunityStatus(
                        opp.id,
                        e.target.value as OpportunityItem['status']
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 cursor-pointer"
                  >
                    <option value="exploring">Exploring</option>
                    <option value="preparing">Preparing</option>
                    <option value="submitted">Submitted</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleGeneratePitch(opp)}
                    disabled={loadingId === opp.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {loadingId === opp.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {opp.aiPitchAngle ? 'Refresh Pitch Angle' : 'Build Pitch Angle'}
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-500 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span>{opp.format}</span>
                <span className="font-medium text-slate-700">Outcome: {opp.prizeOrOutcome}</span>
              </div>

              {opp.aiPitchAngle && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  <div className="font-semibold text-slate-900 mb-1">
                    AI Submission & Project Angle
                  </div>
                  {opp.aiPitchAngle}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
