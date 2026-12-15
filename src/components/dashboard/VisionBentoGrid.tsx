import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { getDayOfWeekIndex, getDayShortName, getPastDays, getTodayStr } from '../../utils/dates';
import { soundEngine } from '../../utils/sound';
import { HabitCategory } from '../../types';
import { IconRenderer } from '../common/IconRenderer';
import { ArrowRight, Shuffle, Sparkles } from 'lucide-react';
import { EnergyRulerCard } from './EnergyRulerCard';
import { AfterCollegeReminderBar } from './AfterCollegeReminderBar';

interface VisionBentoGridProps {
  onNavigateTab: (tab: 'today' | 'habits' | 'todo' | 'journal') => void;
}

const CATEGORY_COLORS: Record<HabitCategory, string> = {
  Mind: '#ebe9d8',
  Body: '#d6e2c6',
  Craft: '#c4b5fd',
  Lifestyle: '#fbcfe8',
  Finance: '#a5f3fc',
};

export const VisionBentoGrid: React.FC<VisionBentoGridProps> = ({ onNavigateTab }) => {
  const {
    habits,
    dayLogs,
    selectedDate,
    setSelectedDate,
    currentQuote,
    openDailyQuoteModal,
    rollNewQuote,
    openAfterCollegeBriefing,
    userStats,
  } = useKataStore();

  const todayStr = getTodayStr();
  const past7 = getPastDays(7, todayStr);
  const activeHabits = habits.filter((h) => !h.archived);

  // 1. Year Progress Calculation
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);
  const endOfYear = new Date(now.getFullYear() + 1, 0, 1);
  const yearElapsedPct = Math.round(
    ((now.getTime() - startOfYear.getTime()) / (endOfYear.getTime() - startOfYear.getTime())) * 100
  );
  const weeksLeft = Math.max(0, Math.ceil((endOfYear.getTime() - now.getTime()) / (7 * 86_400_000)));

  // 2. Tasks / Rituals This Week Stacked Bar
  const weekBars = past7.map((dateStr) => {
    const log = dayLogs[dateStr];
    const tasks = log?.tasks || [];
    const dow = getDayOfWeekIndex(dateStr);
    const sched = activeHabits.filter((h) => h.scheduleDays.includes(dow)).length || 1;
    const doneHabits = log?.completedHabitIds?.length || 0;
    const totalItems = tasks.length > 0 ? tasks.length : sched;
    const doneItems = tasks.length > 0 ? tasks.filter((t) => t.completed).length : doneHabits;
    const pct = Math.min(100, Math.round((doneItems / Math.max(1, totalItems)) * 100));
    return {
      dateStr,
      dayLabel: getDayShortName(dow).slice(0, 3).toUpperCase(),
      doneItems,
      totalItems,
      pct,
    };
  });

  const weeklyDoneTotal = weekBars.reduce((a, b) => a + b.doneItems, 0);
  const weeklyGoalTotal = Math.max(1, weekBars.reduce((a, b) => a + b.totalItems, 0));
  const weeklyPct = Math.min(100, Math.round((weeklyDoneTotal / weeklyGoalTotal) * 100));

  // 3. Habits This Week Smooth Wave SVG
  const habitSeries = past7.map((d) => ({
    dateStr: d,
    count: dayLogs[d]?.completedHabitIds?.length || 0,
  }));
  const maxWave = Math.max(4, ...habitSeries.map((x) => x.count));
  const waveW = 320;
  const waveH = 120;
  const wavePts = habitSeries.map((pt, idx) => {
    const x = 16 + (idx / Math.max(1, habitSeries.length - 1)) * (waveW - 32);
    const y = waveH - 20 - (pt.count / maxWave) * (waveH - 40);
    return { x, y, ...pt };
  });

  let wavePath = `M ${wavePts[0].x} ${wavePts[0].y}`;
  for (let i = 0; i < wavePts.length - 1; i++) {
    const p0 = wavePts[i === 0 ? i : i - 1];
    const p1 = wavePts[i];
    const p2 = wavePts[i + 1];
    const p3 = wavePts[i + 2 < wavePts.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    wavePath += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }
  const waveArea = `${wavePath} L ${wavePts[wavePts.length - 1].x} ${waveH - 16} L ${wavePts[0].x} ${waveH - 16} Z`;

  // 4. Life Balance Category Breakdown
  const categories: HabitCategory[] = ['Mind', 'Body', 'Craft', 'Lifestyle', 'Finance'];
  const catStats = categories.map((cat) => {
    const catHabits = activeHabits.filter((h) => h.category === cat);
    const hits = past7.reduce((acc, d) => {
      const doneIds = dayLogs[d]?.completedHabitIds || [];
      return acc + catHabits.filter((h) => doneIds.includes(h.id)).length;
    }, 0);
    return { cat, hits, color: CATEGORY_COLORS[cat] };
  });
  const totalCatHits = Math.max(1, catStats.reduce((a, b) => a + b.hits, 0));

  return (
    <div className="space-y-5">
      {/* Row 1: Wide Mantra Vision Card + Year In Numbers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Mantra Card */}
        <div
          onClick={openDailyQuoteModal}
          className="lg:col-span-7 rounded-[26px] glass-card p-6 sm:p-7 flex flex-col justify-between gap-4 cursor-pointer group"
          title="Click to open today's reflection prompt"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="micro-label text-[#5c5070] dark:text-white/55">
              PROJECT YOU • VISION
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playCheckmark();
                  rollNewQuote();
                }}
                className="p-1.5 rounded-full bg-black/5 dark:bg-white/[0.08] hover:bg-black/10 dark:hover:bg-white/[0.15] text-[#5c5070] dark:text-white/70 transition cursor-pointer"
                title="Shuffle mantra"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[#5c5070] dark:text-[#ebe9d8]">
                {userStats.currentStreak}d streak
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-editorial italic text-sm text-[#5c5070] dark:text-white/60">
              You are your greatest project
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#1f172b] dark:text-[#f7f5fb] leading-snug">
              {currentQuote?.text || 'Today, I choose to live, not just to achieve.'}
            </h2>
          </div>
        </div>

        {/* Year In Numbers */}
        <div className="lg:col-span-5 rounded-[26px] glass-card p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="micro-label text-[#5c5070] dark:text-white/55">
              {now.getFullYear()} IN NUMBERS
            </span>
            <span className="font-editorial text-xl text-[#1f172b] dark:text-[#ebe9d8]">
              {yearElapsedPct}%
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="h-9 rounded-xl cream-pill transition-all duration-500"
              style={{ width: `${Math.max(18, yearElapsedPct)}%` }}
            />
            <div className="h-9 flex-1 rounded-xl bg-black/[0.06] dark:bg-white/[0.08] border border-black/5 dark:border-white/10 flex items-center justify-center">
              <span className="text-[11px] font-mono text-[#5c5070] dark:text-white/55">
                {weeksLeft}w left
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#5c5070] dark:text-white/60">
            <span>Level {userStats.level} • {userStats.rankTitle}</span>
            <span>{activeHabits.length} active rituals</span>
          </div>
        </div>
      </div>

      {/* Row 2: Bento Analytics (Tasks This Week + Habits Wave + Life Balance + Weekly Quick Preview) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 sm:gap-5">
        {/* Tasks / Rituals This Week Stacked Bar */}
        <div className="xl:col-span-3 rounded-[26px] glass-card p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="micro-label text-[#5c5070] dark:text-white/55 block">
                RITUALS THIS WEEK
              </span>
              <p className="text-xs text-[#5c5070] dark:text-white/75 mt-1 tabular-nums">
                {weeklyDoneTotal} of {weeklyGoalTotal} done
              </p>
            </div>
            <div className="w-10 h-10 rounded-full border-2 border-[#241d31]/30 dark:border-[#ebe9d8]/60 flex items-center justify-center text-[11px] font-semibold text-[#1f172b] dark:text-[#ebe9d8] tabular-nums">
              {weeklyPct}%
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 items-end h-28 pt-2">
            {weekBars.map((bar) => {
              const segments = 6;
              const filledSegs = Math.round((bar.pct / 100) * segments);
              return (
                <button
                  key={bar.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(bar.dateStr)}
                  title={`${bar.dayLabel}: ${bar.pct}%`}
                  className="flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
                >
                  <div className="w-full flex flex-col-reverse gap-1">
                    {Array.from({ length: segments }).map((_, i) => (
                      <span
                        key={i}
                        className={`block w-full h-2.5 rounded-sm transition-all ${
                          i < filledSegs
                            ? 'bg-[#241d31] dark:bg-[#ebe9d8]'
                            : 'bg-black/[0.08] dark:bg-white/[0.1]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[9px] font-mono text-[#5c5070] dark:text-white/50 group-hover:text-[#1f172b] dark:group-hover:text-white">
                    {bar.dayLabel.slice(0, 2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Habits This Week Smooth Wave Chart */}
        <div className="xl:col-span-3 rounded-[26px] glass-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="micro-label text-[#5c5070] dark:text-white/55">
              HABITS THIS WEEK
            </span>
            <Sparkles className="w-3.5 h-3.5 text-[#5c5070] dark:text-[#d6e2c6]" />
          </div>

          <svg viewBox={`0 0 ${waveW} ${waveH}`} className="w-full h-32 overflow-visible">
            <defs>
              <linearGradient id="twilightWaveFill" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#d6e2c6" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#d6e2c6" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path d={waveArea} fill="url(#twilightWaveFill)" />
            <path
              d={wavePath}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className="text-[#241d31] dark:text-[#ebe9d8]"
            />
            {wavePts.map((pt) => (
              <circle
                key={pt.dateStr}
                cx={pt.x}
                cy={pt.y}
                r={pt.dateStr === selectedDate ? 4.5 : 2.5}
                className="fill-[#241d31] dark:fill-[#ebe9d8] cursor-pointer"
                onClick={() => setSelectedDate(pt.dateStr)}
              />
            ))}
          </svg>
        </div>

        {/* Life Balance Radial Breakdown */}
        <div className="xl:col-span-3 rounded-[26px] glass-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-baseline justify-between">
            <h3 className="font-editorial text-xl font-medium text-[#1f172b] dark:text-[#f7f5fb]">
              Life Balance
            </h3>
            <span className="text-[11px] text-[#5c5070] dark:text-white/55">7 days</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Soft Polar / Multi-Arc SVG */}
            <svg viewBox="0 0 120 120" className="w-24 h-24 shrink-0">
              <circle cx="60" cy="60" r="46" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
              {catStats.map((item, idx) => {
                const r = 18 + idx * 6.5;
                const circ = 2 * Math.PI * r;
                const pct = Math.max(0.08, item.hits / totalCatHits);
                return (
                  <circle
                    key={item.cat}
                    cx="60"
                    cy="60"
                    r={r}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    strokeDasharray={`${circ * pct} ${circ}`}
                    transform={`rotate(${idx * 65 - 90} 60 60)`}
                    opacity={item.hits > 0 ? 0.9 : 0.25}
                  />
                );
              })}
            </svg>

            <div className="flex-1 space-y-1.5 min-w-0">
              {catStats.slice(0, 4).map((item) => (
                <div key={item.cat} className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 text-[#2b213a] dark:text-white/80 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.cat}
                  </span>
                  <span className="font-mono text-[#5c5070] dark:text-white/55 tabular-nums">
                    {Math.round((item.hits / totalCatHits) * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* All Habits Quick Summary */}
        <div className="xl:col-span-3 rounded-[26px] glass-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="micro-label text-[#5c5070] dark:text-white/55">
              ALL HABITS • THIS WEEK
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('habits')}
              className="text-[11px] font-medium text-[#5c5070] dark:text-[#ebe9d8] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          <div className="space-y-2">
            {activeHabits.slice(0, 4).map((habit) => {
              const hits = past7.filter((d) =>
                dayLogs[d]?.completedHabitIds?.includes(habit.id)
              ).length;
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => onNavigateTab('today')}
                  className="w-full flex items-center justify-between gap-2 py-1 text-left hover:translate-x-0.5 transition-transform cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0 text-xs text-[#1f172b] dark:text-white/85">
                    <IconRenderer name={habit.icon} className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    <span className="truncate">{habit.name}</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#5c5070] dark:text-white/55 shrink-0">
                    {hits}/7
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Tactile Energy Ruler + Action Pills & After-College Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-6">
          <EnergyRulerCard />
        </div>

        <div className="lg:col-span-6 space-y-3">
          <button
            type="button"
            onClick={() => onNavigateTab('journal')}
            className="w-full rounded-[20px] glass-card px-5 py-3.5 flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-[#241d31] dark:bg-[#ebe9d8]" />
              <span className="text-sm font-medium text-[#1f172b] dark:text-[#f7f5fb]">
                Your Sunday Letter &amp; Weekly Reflection
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-[#5c5070] dark:text-white/60 group-hover:translate-x-1 transition-transform" />
          </button>

          <button
            type="button"
            onClick={openAfterCollegeBriefing}
            className="w-full rounded-[20px] glass-card px-5 py-3.5 flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 dark:bg-[#d6e2c6]" />
              <span className="text-sm font-medium text-[#1f172b] dark:text-[#f7f5fb]">
                After-College Briefing &amp; Pending Tasks
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-[#5c5070] dark:text-white/60 group-hover:translate-x-1 transition-transform" />
          </button>

          <AfterCollegeReminderBar compact />
        </div>
      </div>
    </div>
  );
};
