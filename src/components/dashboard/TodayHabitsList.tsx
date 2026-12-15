import React, { useState } from 'react';
import { useKataStore } from '../../store/useKataStore';
import { getDayOfWeekIndex, getTodayStr, getDaysInMonth, formatDateDisplay } from '../../utils/dates';
import { IconRenderer } from '../common/IconRenderer';
import { Check, ChevronLeft, ChevronRight, Plus, Sliders, Zap } from 'lucide-react';
import { HabitCategory } from '../../types';

interface TodayHabitsListProps {
  onOpenHabitManager: () => void;
  onOpenHabitForm: () => void;
}

export const TodayHabitsList: React.FC<TodayHabitsListProps> = ({
  onOpenHabitManager,
  onOpenHabitForm,
}) => {
  const { habits, dayLogs, selectedDate, setSelectedDate, toggleHabit } = useKataStore();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const todayStr = getTodayStr();
  const isToday = selectedDate === todayStr;
  const currentLog = dayLogs[selectedDate] || { date: selectedDate, completedHabitIds: [] };
  const dayOfWeek = getDayOfWeekIndex(selectedDate);

  const activeHabits = habits
    .filter((h) => !h.archived)
    .sort((a, b) => a.order - b.order);

  const categories: (HabitCategory | 'All')[] = [
    'All',
    'Mind',
    'Body',
    'Craft',
    'Lifestyle',
    'Finance',
  ];

  const now = new Date();
  const monthDays = getDaysInMonth(now.getFullYear(), now.getMonth());

  const getMonthlyCount = (habitId: string) =>
    monthDays.reduce(
      (acc, day) => (dayLogs[day]?.completedHabitIds?.includes(habitId) ? acc + 1 : acc),
      0
    );

  const stepDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + days);
    const ny = date.getFullYear();
    const nm = String(date.getMonth() + 1).padStart(2, '0');
    const nd = String(date.getDate()).padStart(2, '0');
    setSelectedDate(`${ny}-${nm}-${nd}`);
  };

  const filteredHabits = activeHabits.filter(
    (h) => selectedCategory === 'All' || h.category === selectedCategory
  );

  const scheduledDone = filteredHabits.filter((h) =>
    currentLog.completedHabitIds.includes(h.id)
  ).length;

  return (
    <div className="space-y-4">
      {/* Main Frosted Glass Card Matching Reference TODAY'S HABITS */}
      <section className="rounded-[28px] glass-card p-5 sm:p-7 space-y-5">
        {/* Card Header: Micro-Label + < TODAY > Pill Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="micro-label text-[#5c5070] dark:text-white/60 block">
              TODAY&apos;S HABITS
            </span>
            <p className="font-editorial text-2xl sm:text-[28px] font-medium text-[#1f172b] dark:text-[#f7f5fb] mt-0.5 leading-tight">
              {isToday ? 'Daily Rituals' : formatDateDisplay(selectedDate)}{' '}
              <span className="text-base sm:text-lg font-normal text-[#5c5070] dark:text-white/50">
                ({scheduledDone}/{filteredHabits.length})
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* < TODAY > Pill Date Switcher */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-black/[0.04] dark:bg-white/[0.07] border border-black/10 dark:border-white/15">
              <button
                type="button"
                onClick={() => stepDate(-1)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#5c5070] dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                title="Previous day"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className={`px-3 py-1 rounded-full text-[10px] font-semibold tracking-[0.15em] uppercase transition cursor-pointer ${
                  isToday
                    ? 'cream-pill'
                    : 'text-[#1f172b] dark:text-white/85 hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {isToday ? 'TODAY' : formatDateDisplay(selectedDate)}
              </button>
              <button
                type="button"
                onClick={() => stepDate(1)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#5c5070] dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
                title="Next day"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenHabitManager}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/10 dark:border-white/15 text-xs font-medium text-[#1f172b] dark:text-white/85 transition cursor-pointer"
              title="Reorder or manage habits"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Manage</span>
            </button>

            <button
              type="button"
              onClick={onOpenHabitForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full cream-pill text-xs font-semibold transition hover:scale-[1.02] active:scale-95 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Habit</span>
            </button>
          </div>
        </div>

        {/* Minimal Category Filter Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                selectedCategory === cat
                  ? 'cream-pill border-transparent font-semibold'
                  : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/5 dark:border-white/10 text-[#5c5070] dark:text-white/60 hover:text-[#1f172b] dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Hairline-Separated Habit Rows */}
        {filteredHabits.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="font-editorial italic text-xl text-[#5c5070] dark:text-white/65">
              No rituals in this category yet.
            </p>
            <button
              type="button"
              onClick={onOpenHabitForm}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full cream-pill text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Habit</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-black/[0.07] dark:divide-white/[0.09]">
            {filteredHabits.map((habit) => {
              const isDone = currentLog.completedHabitIds.includes(habit.id);
              const isScheduledToday = habit.scheduleDays.includes(dayOfWeek);
              const monthCount = getMonthlyCount(habit.id);
              const goal = habit.monthlyGoal || 20;

              return (
                <div
                  key={habit.id}
                  onClick={() => toggleHabit(habit.id, selectedDate)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleHabit(habit.id, selectedDate);
                    }
                  }}
                  className="group py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3.5 cursor-pointer select-none transition-opacity"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Rounded-Square Icon Badge (Glows Warm Cream when completed) */}
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border transition-all duration-200 ${
                        isDone
                          ? 'cream-pill border-transparent scale-[1.03]'
                          : 'bg-black/[0.04] dark:bg-white/[0.08] border-black/10 dark:border-white/15 text-[#5c5070] dark:text-white/75 group-hover:border-black/20 dark:group-hover:border-white/30'
                      }`}
                    >
                      <IconRenderer name={habit.icon} className="w-5 h-5" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm sm:text-[15px] font-medium truncate transition-colors ${
                            isDone
                              ? 'text-[#1f172b] dark:text-[#ebe9d8]'
                              : 'text-[#1f172b] dark:text-[#f7f5fb] group-hover:text-[#1f172b] dark:group-hover:text-white'
                          }`}
                        >
                          {habit.name}
                        </span>
                        {habit.voltronSprintSlot && (
                          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[10px] text-[#5c5070] dark:text-[#d6e2c6]">
                            <Zap className="w-2.5 h-2.5" />
                            Sprint
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[#5c5070] dark:text-white/50 mt-0.5">
                        <span>{habit.category}</span>
                        <span>•</span>
                        <span className="font-mono tabular-nums">
                          {monthCount}/{goal} mo
                        </span>
                        {!isScheduledToday && (
                          <>
                            <span>•</span>
                            <span className="italic">Optional today</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Circular Right-Side Check Button */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border transition-all duration-200 ${
                      isDone
                        ? 'cream-pill border-transparent animate-pop'
                        : 'border-black/20 dark:border-white/25 bg-transparent text-transparent group-hover:border-black/40 dark:group-hover:border-white/50'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
