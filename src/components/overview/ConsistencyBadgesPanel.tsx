import React from 'react';
import { Award, CalendarCheck2, CheckCircle2, Flame } from 'lucide-react';
import type { ConsistencyBadge, ConsistencyState } from '../../types';

interface ConsistencyBadgesPanelProps {
  consistency: ConsistencyState;
  todayKey: string;
  checkedInToday: boolean;
  recentDays: string[];
  activeDateSet: Set<string>;
  badges: ConsistencyBadge[];
  earnedBadgeCount: number;
  onCheckInToday: () => void;
}

export const ConsistencyBadgesPanel: React.FC<ConsistencyBadgesPanelProps> = React.memo(
  ({
    consistency,
    todayKey,
    checkedInToday,
    recentDays,
    activeDateSet,
    badges,
    earnedBadgeCount,
    onCheckInToday,
  }) => {
    return (
      <section
        aria-labelledby="consistency-heading"
        className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch"
      >
        {/* Daily Momentum & 14-Day Streak Strip */}
        <div className="xl:col-span-5 sleek-card rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="consistency-heading" className="text-base font-semibold text-slate-900">
                Streak & Daily Consistency
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Every task, skill verification, or check-in extends your daily streak.
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-amber-600" aria-hidden="true" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80">
              <div className="text-[11px] font-medium text-amber-900">Current Streak</div>
              <div className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {consistency.currentStreakDays}d
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-medium text-slate-600">Best Streak</div>
              <div className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {consistency.bestStreakDays}d
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="text-[11px] font-medium text-slate-600">Actions Logged</div>
              <div className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-0.5">
                {consistency.totalActionsLogged}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-medium">Last 14 Days Activity</span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {recentDays.filter((d) => activeDateSet.has(d)).length}/14 active days
              </span>
            </div>
            <div
              className="grid grid-cols-7 gap-2"
              role="list"
              aria-label="14-day career consistency tracker"
            >
              {recentDays.map((dateKey) => {
                const isActive = activeDateSet.has(dateKey);
                const isToday = dateKey === todayKey;
                const dayNum = dateKey.slice(-2);
                return (
                  <div
                    key={dateKey}
                    role="listitem"
                    title={`${dateKey}: ${isActive ? 'Active' : 'No activity'}`}
                    aria-label={`${dateKey}: ${isActive ? 'Completed career activity' : 'Inactive'}`}
                    className={`h-8 rounded-lg border flex items-center justify-center text-[11px] font-mono tabular-nums transition-colors ${
                      isActive
                        ? 'bg-emerald-600 border-emerald-700 text-white font-semibold'
                        : isToday
                          ? 'bg-amber-50 border-amber-300 text-amber-900 font-medium'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    {dayNum}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">
              {checkedInToday
                ? 'Today is logged toward your streak.'
                : 'Log today to keep your streak climbing.'}
            </span>
            <button
              type="button"
              onClick={onCheckInToday}
              aria-pressed={checkedInToday}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                checkedInToday
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              {checkedInToday ? 'Checked In Today' : 'Check In Today'}
            </button>
          </div>
        </div>

        {/* Consistency Badges Showcase */}
        <div className="xl:col-span-7 sleek-card rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Consistency Badges
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Earned automatically as you maintain daily streaks, verify skills, and ship proof.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums shrink-0">
              {earnedBadgeCount}/{badges.length} unlocked
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {badges.map((badge) => (
              <div
                key={badge.id}
                className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 transition-colors ${
                  badge.earned
                    ? 'bg-blue-50/60 border-blue-200'
                    : 'bg-slate-50/70 border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        badge.earned
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {badge.earned ? (
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Award className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                    <span className="text-xs font-bold text-slate-900 leading-tight">
                      {badge.title}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 leading-snug">
                  {badge.criteria}
                </p>

                <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
                  <span
                    className={`font-semibold ${
                      badge.earned ? 'text-blue-800' : 'text-slate-600'
                    }`}
                  >
                    {badge.earned ? 'Earned' : 'In Progress'}
                  </span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {badge.progressLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }
);
