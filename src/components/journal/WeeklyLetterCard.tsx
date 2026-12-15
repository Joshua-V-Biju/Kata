import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { getPastDays, getTodayStr } from '../../utils/dates';
import { ArrowRight } from 'lucide-react';

interface WeeklyLetterCardProps {
  onOpenHabits?: () => void;
}

export const WeeklyLetterCard: React.FC<WeeklyLetterCardProps> = ({ onOpenHabits }) => {
  const { habits, dayLogs, userStats } = useKataStore();
  const todayStr = getTodayStr();
  const activeHabits = habits.filter((h) => !h.archived);

  const past14 = getPastDays(14, todayStr);
  const lastWeekDays = past14.slice(0, 7);
  const thisWeekDays = past14.slice(7, 14);

  const sumCompletions = (days: string[]) =>
    days.reduce((acc, d) => acc + (dayLogs[d]?.completedHabitIds?.length || 0), 0);

  const thisWeekCount = sumCompletions(thisWeekDays);
  const lastWeekCount = sumCompletions(lastWeekDays);
  const diff = thisWeekCount - lastWeekCount;

  // Per-habit consistency this week
  const habitStats = activeHabits.map((h) => {
    const doneDays = thisWeekDays.filter((d) =>
      dayLogs[d]?.completedHabitIds?.includes(h.id)
    ).length;
    return { habit: h, doneDays };
  });

  const sortedHigh = [...habitStats].sort((a, b) => b.doneDays - a.doneDays);
  const strongest = sortedHigh[0];
  const quietest = [...habitStats]
    .filter((s) => s.doneDays < 5)
    .sort((a, b) => a.doneDays - b.doneDays)[0];

  const tasksCompletedThisWeek = thisWeekDays.reduce((acc, d) => {
    const tasks = dayLogs[d]?.tasks || [];
    return acc + tasks.filter((t) => t.completed).length;
  }, 0);

  const diffSentence =
    diff > 0
      ? `${diff} more times than last week. Your quiet rhythm is building real momentum.`
      : diff === 0
      ? `matching last week step for step. Consistency is taking root without rushing.`
      : `moving at a gentler pace than last week — and showing up softly still counts.`;

  return (
    <div className="rounded-[28px] glass-card p-6 sm:p-8 space-y-5 relative overflow-hidden">
      <div className="flex items-center justify-between gap-3">
        <span className="micro-label text-[#5c5070] dark:text-white/55">
          YOUR WEEK, IN A LETTER
        </span>
        {onOpenHabits && (
          <button
            type="button"
            onClick={onOpenHabits}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5c5070] dark:text-white/65 hover:text-[#1f172b] dark:hover:text-[#ebe9d8] transition cursor-pointer"
          >
            <span>Open Habits</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <h3 className="font-editorial italic text-2xl sm:text-3xl font-normal text-[#1f172b] dark:text-[#ebe9d8]">
        Dear you,
      </h3>

      <div className="space-y-4 text-sm sm:text-[15px] leading-relaxed text-[#2b213a] dark:text-white/85 font-normal max-w-2xl">
        <p>
          I&apos;ve been quietly watching this week unfold. Across the past seven days you checked off{' '}
          <span className="font-semibold text-[#1f172b] dark:text-[#ebe9d8]">{thisWeekCount} rituals</span>
          {tasksCompletedThisWeek > 0 && (
            <>
              {' '}and completed <span className="font-semibold text-[#1f172b] dark:text-[#ebe9d8]">{tasksCompletedThisWeek} daily tasks</span>
            </>
          )}
          {' '}— {diffSentence}
        </p>

        {strongest && strongest.doneDays > 0 && (
          <p>
            You kept returning to <span className="font-semibold">&ldquo;{strongest.habit.name}&rdquo;</span> ({strongest.doneDays} of 7 days)
            {userStats.currentStreak > 1 ? `, carrying a ${userStats.currentStreak}-day streak with you.` : '.'}
          </p>
        )}

        {quietest && (
          <p>
            I also noticed <span className="font-semibold">&ldquo;{quietest.habit.name}&rdquo;</span> got a little less room this week ({quietest.doneDays} of 7 days). Not because you&apos;re behind — maybe it simply wants a smaller anchor tomorrow.
          </p>
        )}

        <p className="font-editorial italic text-base sm:text-lg text-[#5c5070] dark:text-[#d6e2c6] pt-1">
          Don&apos;t forget to pause inside the moments you worked hard to build. At your own pace — I&apos;m proud of you.
        </p>
      </div>
    </div>
  );
};
