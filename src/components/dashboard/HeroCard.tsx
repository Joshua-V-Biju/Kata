import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { getTodayStr, getDayOfWeekIndex, formatDateDisplay } from '../../utils/dates';
import { getStatusTitle, getXpForLevel } from '../../utils/gamification';
import { AnimeMascot } from './AnimeMascot';
import { Flame, Zap, Sparkles, TrendingUp, Calendar } from 'lucide-react';

export const HeroCard: React.FC = () => {
  const { habits, dayLogs, userStats, selectedDate, setSelectedDate, comboMultiplier } = useKataStore();
  const todayStr = getTodayStr();
  const isToday = selectedDate === todayStr;

  // Compute yesterday string
  const yesterdayObj = new Date();
  yesterdayObj.setDate(yesterdayObj.getDate() - 1);
  const yYear = yesterdayObj.getFullYear();
  const yMonth = String(yesterdayObj.getMonth() + 1).padStart(2, '0');
  const yDay = String(yesterdayObj.getDate()).padStart(2, '0');
  const yesterdayStr = `${yYear}-${yMonth}-${yDay}`;
  const yesterdayLog = dayLogs[yesterdayStr];
  const yesterdayDoneCount = yesterdayLog?.completedHabitIds?.length || 0;

  const currentLog = dayLogs[selectedDate] || { date: selectedDate, completedHabitIds: [] };
  const dayOfWeek = getDayOfWeekIndex(selectedDate);
  const scheduledHabits = habits.filter(h => !h.archived && h.scheduleDays.includes(dayOfWeek));

  const totalCount = scheduledHabits.length || 1;
  const completedCount = scheduledHabits.filter(h => currentLog.completedHabitIds.includes(h.id)).length;
  const completionRate = Math.min(1, completedCount / totalCount);

  const status = getStatusTitle(completionRate, userStats.currentStreak);
  const nextLevelXp = getXpForLevel(userStats.level);
  const xpPercent = Math.min(100, Math.round((userStats.xp / nextLevelXp) * 100));

  return (
    <div className="relative z-20 rounded-3xl glass-card p-4 sm:p-6 md:p-8 border border-white/10 shadow-2xl">
      {/* Background Anime Kanwa / Cyber Watermark safely clipped inside with Ambient Glow */}
      <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
        <div className="absolute -right-8 -bottom-10 text-[120px] sm:text-[140px] font-display font-black text-slate-900/[0.045] dark:text-white/[0.035] select-none leading-none">
          鍛錬
        </div>
        {/* Ambient subtle light glow behind kanji */}
        <div className="absolute -right-12 -bottom-12 w-48 h-48 rounded-full bg-cyan-500/20 dark:bg-cyan-400/15 blur-3xl pointer-events-none" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-5 sm:gap-8">
        
        {/* Left: Mascot & Interactive Performance Aura */}
        <div className="shrink-0 flex flex-col items-center">
          <AnimeMascot completionRate={completionRate} streak={userStats.currentStreak} />
          <div className="mt-2 text-center">
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">Companion Kata</span>
          </div>
        </div>

        {/* Center: Hero Performance Status */}
        <div className="flex-1 w-full min-w-0 text-center lg:text-left space-y-3">
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
            {/* Seamless Date Switcher Pills: Today & Yesterday */}
            <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 max-w-full">
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-xl text-[11px] sm:text-xs font-semibold tracking-wider uppercase transition cursor-pointer ${
                  isToday
                    ? 'bg-cyan-100 dark:bg-cyan-500/20 border border-cyan-400 dark:border-cyan-500/40 text-cyan-950 dark:text-cyan-300 shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-cyan-900 dark:text-cyan-300 shrink-0" />
                <span>Today ({formatDateDisplay(todayStr)})</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedDate(yesterdayStr)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-xl text-[11px] sm:text-xs font-semibold tracking-wider uppercase transition cursor-pointer ${
                  selectedDate === yesterdayStr
                    ? 'bg-purple-100 dark:bg-purple-500/20 border border-purple-400 dark:border-purple-500/40 text-purple-950 dark:text-purple-300 shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="View or log habits for yesterday"
              >
                <span>Yesterday ({yesterdayDoneCount} done)</span>
              </button>
            </div>

            {/* Streak Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-semibold">
              <Flame className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 fill-amber-500 dark:fill-amber-400 animate-pulse" />
              <span>{userStats.currentStreak}-Day Streak</span>
            </div>

            {/* Combo Multiplier Pill */}
            {comboMultiplier > 1 && (
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-pink-500/15 border border-pink-500/30 text-pink-800 dark:text-pink-300 text-xs font-bold animate-pulse">
                <Sparkles className="w-3 h-3 text-pink-500 dark:text-pink-400" />
                <span>{comboMultiplier.toFixed(1)}x Combo</span>
              </div>
            )}
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-display font-extrabold text-slate-900 dark:text-white tracking-tight break-words">
              {status.title}
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-300/80 mt-1 max-w-xl mx-auto lg:mx-0 font-normal">
              {status.subtitle}
            </p>
          </div>

          {/* Level & XP Progression Bar */}
          <div className="pt-2 w-full max-w-md mx-auto lg:mx-0">
            <div className="flex justify-between items-center text-xs mb-1.5 font-medium gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-bold text-slate-900 dark:text-white text-sm shrink-0">Lv.{userStats.level}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 text-[11px] truncate">
                  {userStats.rankTitle} <span className="hidden sm:inline">• {userStats.rankKanji}</span>
                </span>
              </div>
              <div className="flex items-center gap-1 font-mono text-cyan-700 dark:text-cyan-400 text-xs font-bold shrink-0">
                <Zap className="w-3 h-3 fill-current" />
                <span>{userStats.xp} / {nextLevelXp} XP</span>
              </div>
            </div>

            {/* Glowing Surge XP Bar */}
            <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-900/80 rounded-full overflow-hidden p-0.5 border border-slate-300 dark:border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-teal-400 to-pink-500 shadow-[0_0_12px_rgba(0,242,254,0.6)] transition-all duration-700 ease-out"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
