import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { getTodayStr, getDayOfWeekIndex, formatDateDisplay } from '../../utils/dates';
import { getStatusTitle, getXpForLevel } from '../../utils/gamification';
import { AnimeMascot } from './AnimeMascot';
import { Flame, Sparkles, Calendar } from 'lucide-react';

export const HeroCard: React.FC = () => {
  const { habits, dayLogs, userStats, selectedDate, setSelectedDate, comboMultiplier } = useKataStore();
  const todayStr = getTodayStr();
  const isToday = selectedDate === todayStr;

  const yesterdayObj = new Date();
  yesterdayObj.setDate(yesterdayObj.getDate() - 1);
  const yesterdayStr = `${yesterdayObj.getFullYear()}-${String(yesterdayObj.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(yesterdayObj.getDate()).padStart(2, '0')}`;
  const yesterdayDoneCount = dayLogs[yesterdayStr]?.completedHabitIds?.length || 0;

  const currentLog = dayLogs[selectedDate] || { date: selectedDate, completedHabitIds: [] };
  const dayOfWeek = getDayOfWeekIndex(selectedDate);
  const scheduledHabits = habits.filter((h) => !h.archived && h.scheduleDays.includes(dayOfWeek));

  const totalCount = scheduledHabits.length || 1;
  const completedCount = scheduledHabits.filter((h) =>
    currentLog.completedHabitIds.includes(h.id)
  ).length;
  const completionRate = Math.min(1, completedCount / totalCount);

  const status = getStatusTitle(completionRate, userStats.currentStreak);
  const nextLevelXp = getXpForLevel(userStats.level);
  const xpPercent = Math.min(100, Math.round((userStats.xp / nextLevelXp) * 100));

  return (
    <div className="relative z-20 rounded-[28px] glass-card p-5 sm:p-7">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
        {/* Mascot */}
        <div className="shrink-0 flex flex-col items-center">
          <AnimeMascot completionRate={completionRate} streak={userStats.currentStreak} />
          <span className="micro-label text-[#5c5070] dark:text-white/50 mt-2">
            Companion Kata
          </span>
        </div>

        {/* Center Status & Date Pills */}
        <div className="flex-1 w-full min-w-0 text-center lg:text-left space-y-3">
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
            <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/15 max-w-full">
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase transition cursor-pointer ${
                  isToday
                    ? 'cream-pill'
                    : 'text-[#5c5070] dark:text-white/65 hover:text-[#1f172b] dark:hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Today ({formatDateDisplay(todayStr)})</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedDate(yesterdayStr)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase transition cursor-pointer ${
                  selectedDate === yesterdayStr
                    ? 'cream-pill'
                    : 'text-[#5c5070] dark:text-white/65 hover:text-[#1f172b] dark:hover:text-white'
                }`}
              >
                <span>Yesterday ({yesterdayDoneCount})</span>
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.07] border border-black/10 dark:border-white/15 text-[#1f172b] dark:text-[#ebe9d8] text-xs font-medium">
              <Flame className="w-3.5 h-3.5" />
              <span>{userStats.currentStreak}-Day Streak</span>
            </div>

            {comboMultiplier > 1 && (
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.07] border border-black/10 dark:border-white/15 text-[#1f172b] dark:text-[#d6e2c6] text-xs font-medium">
                <Sparkles className="w-3 h-3" />
                <span>{comboMultiplier.toFixed(1)}x Combo</span>
              </div>
            )}
          </div>

          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl md:text-4xl font-medium text-[#1f172b] dark:text-[#f7f5fb] tracking-tight">
              {status.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#5c5070] dark:text-white/65 mt-1">
              {status.subtitle}
            </p>
          </div>

          {/* XP Progress Bar */}
          <div className="pt-1 space-y-1.5 max-w-xl mx-auto lg:mx-0">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-semibold text-[#1f172b] dark:text-[#ebe9d8]">
                Lv.{userStats.level} • {userStats.rankTitle}
              </span>
              <span className="text-[#5c5070] dark:text-white/55">
                {userStats.xp} / {nextLevelXp} XP
              </span>
            </div>

            <div className="h-2.5 w-full bg-black/[0.07] dark:bg-white/[0.1] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-[#241d31] dark:bg-gradient-to-r dark:from-[#d6e2c6] dark:to-[#ebe9d8] transition-all duration-700"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Percentage */}
        <div className="hidden xl:flex flex-col items-end justify-center shrink-0 pr-2">
          <span className="font-editorial text-5xl font-medium text-[#1f172b] dark:text-[#ebe9d8] tabular-nums leading-none">
            {Math.round(completionRate * 100)}%
          </span>
          <span className="micro-label text-[#5c5070] dark:text-white/50 mt-2">
            TODAY&apos;S RATE
          </span>
        </div>
      </div>
    </div>
  );
};
