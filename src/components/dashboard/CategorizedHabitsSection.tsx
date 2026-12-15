import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { getDayOfWeekIndex, getPastDays, getTodayStr } from '../../utils/dates';
import { IconRenderer } from '../common/IconRenderer';
import { HabitCategory } from '../../types';
import { Flame, Plus } from 'lucide-react';

interface CategorizedHabitsSectionProps {
  onOpenHabitForm?: () => void;
}

const CATEGORY_ORDER: HabitCategory[] = ['Mind', 'Body', 'Craft', 'Lifestyle', 'Finance'];

function formatScheduleSubtitle(days: number[]): string {
  if (!days || days.length >= 7) return 'every day';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'weekends';
  return `${days.length}× a week`;
}

export const CategorizedHabitsSection: React.FC<CategorizedHabitsSectionProps> = ({
  onOpenHabitForm,
}) => {
  const { habits, dayLogs, selectedDate, toggleHabit } = useKataStore();
  const todayStr = getTodayStr();
  const past7Days = getPastDays(7, selectedDate || todayStr);
  const currentLog = dayLogs[selectedDate] || { date: selectedDate, completedHabitIds: [] };
  const selectedDow = getDayOfWeekIndex(selectedDate);

  const activeHabits = habits
    .filter((h) => !h.archived)
    .sort((a, b) => a.order - b.order);

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    items: activeHabits.filter((h) => h.category === category),
  })).filter((g) => g.items.length > 0);

  if (activeHabits.length === 0) {
    return (
      <div className="rounded-[26px] glass-card p-8 text-center space-y-3">
        <p className="font-editorial text-2xl text-[#1f172b] dark:text-[#f7f5fb]">
          No habits created yet
        </p>
        <p className="text-xs text-[#5c5070] dark:text-white/60">
          Add your first daily ritual to begin tracking weekly rhythm.
        </p>
        {onOpenHabitForm && (
          <button
            type="button"
            onClick={onOpenHabitForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full cream-pill text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Habit</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {grouped.map(({ category, items }) => {
        const scheduledItems = items.filter((h) => h.scheduleDays.includes(selectedDow));
        const basis = scheduledItems.length > 0 ? scheduledItems : items;
        const completeCount = basis.filter((h) =>
          currentLog.completedHabitIds.includes(h.id)
        ).length;

        return (
          <section
            key={category}
            className="rounded-[26px] glass-card p-5 sm:p-6 space-y-4"
          >
            {/* Category Header: Serif Title Left + X of Y complete Right */}
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-editorial text-2xl sm:text-[26px] font-medium text-[#1f172b] dark:text-[#f7f5fb] leading-none">
                {category}
              </h3>
              <span className="text-xs font-medium text-[#5c5070] dark:text-white/60 tabular-nums">
                {completeCount} of {basis.length} complete
              </span>
            </div>

            {/* Habit Rows Separated by Hairline Dividers */}
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {items.map((habit) => {
                const isDoneSelected = currentLog.completedHabitIds.includes(habit.id);
                const weekTarget = Math.max(1, habit.scheduleDays?.length || 7);
                const weekCompletions = past7Days.filter((d) =>
                  dayLogs[d]?.completedHabitIds?.includes(habit.id)
                ).length;
                const goalHit = weekCompletions >= weekTarget;

                return (
                  <div key={habit.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex items-center gap-3.5">
                      {/* Clickable Rounded-Square Icon Tile */}
                      <button
                        type="button"
                        onClick={() => toggleHabit(habit.id, selectedDate)}
                        title={isDoneSelected ? `Uncheck ${habit.name}` : `Complete ${habit.name}`}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-all duration-200 cursor-pointer ${
                          isDoneSelected
                            ? 'cream-pill border-transparent scale-100'
                            : 'bg-black/[0.04] dark:bg-white/[0.07] border-black/10 dark:border-white/15 text-[#5c5070] dark:text-white/75 hover:border-black/20 dark:hover:border-white/30'
                        }`}
                      >
                        <IconRenderer name={habit.icon} className="w-[18px] h-[18px]" />
                      </button>

                      {/* Title + Right Count */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-sm sm:text-[15px] font-medium text-[#1f172b] dark:text-[#f7f5fb] truncate">
                            {habit.name}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs text-[#5c5070] dark:text-white/60 shrink-0 tabular-nums">
                            <span>
                              {weekCompletions} of {weekTarget} days
                            </span>
                            {goalHit && (
                              <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-[#ebe9d8]" />
                            )}
                          </span>
                        </div>

                        {/* 7-Segment Horizontal Pill Progress Bar */}
                        <div className="grid grid-cols-7 gap-1.5">
                          {past7Days.map((dayStr) => {
                            const doneOnDay = Boolean(
                              dayLogs[dayStr]?.completedHabitIds?.includes(habit.id)
                            );
                            return (
                              <button
                                key={dayStr}
                                type="button"
                                onClick={() => toggleHabit(habit.id, dayStr)}
                                title={`${habit.name} • ${dayStr}`}
                                className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                                  doneOnDay
                                    ? 'bg-[#241d31] dark:bg-gradient-to-r dark:from-[#d6e2c6] dark:to-[#ebe9d8] shadow-[0_0_10px_rgba(235,233,216,0.3)]'
                                    : 'bg-black/[0.08] dark:bg-white/[0.12] hover:bg-black/[0.15] dark:hover:bg-white/[0.22]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Schedule Micro Subtitle */}
                    <div className="pl-[54px] flex items-center justify-between text-[11px] text-[#5c5070] dark:text-white/50">
                      <span>{formatScheduleSubtitle(habit.scheduleDays)}</span>
                      {!habit.scheduleDays.includes(selectedDow) && (
                        <span className="text-[10px] opacity-80">Rest day</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};
