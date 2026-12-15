import React from 'react';
import { useKataStore } from '../../store/useKataStore';
import { Target, Zap, CheckCircle2, ShieldCheck, Flame } from 'lucide-react';

export const DailyQuestsCard: React.FC = () => {
  const { dailyQuests, comboMultiplier } = useKataStore();

  return (
    <div className="rounded-[26px] glass-card p-5 sm:p-6 space-y-4 flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.08] border border-black/10 dark:border-white/15 flex items-center justify-center text-[#1f172b] dark:text-[#ebe9d8] shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="font-editorial text-xl font-medium text-[#1f172b] dark:text-[#f7f5fb] truncate">
              Daily Quests
            </h2>
            <p className="text-[11px] text-[#5c5070] dark:text-white/55 truncate">
              Complete rituals today for bonus XP
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] border border-black/10 dark:border-white/15 text-[#1f172b] dark:text-[#ebe9d8] text-xs font-medium">
          <Flame className="w-3.5 h-3.5" />
          <span>{comboMultiplier.toFixed(1)}x</span>
        </div>
      </div>

      <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] flex-1">
        {dailyQuests.map((quest) => (
          <div
            key={quest.id}
            className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="shrink-0 mt-0.5">
                {quest.completed ? (
                  <div className="w-6 h-6 rounded-full cream-pill flex items-center justify-center">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/15 flex items-center justify-center text-[#5c5070] dark:text-white/50">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-0.5">
                <span
                  className={`text-xs font-semibold block truncate ${
                    quest.completed
                      ? 'text-[#1f172b] dark:text-[#d6e2c6]'
                      : 'text-[#1f172b] dark:text-[#f7f5fb]'
                  }`}
                >
                  {quest.title}
                </span>
                <p className="text-[11px] text-[#5c5070] dark:text-white/55 line-clamp-1 font-normal">
                  {quest.description}
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right space-y-0.5">
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#1f172b] dark:text-[#ebe9d8] bg-black/[0.04] dark:bg-white/[0.08] px-2 py-0.5 rounded-full border border-black/10 dark:border-white/15">
                <Zap className="w-2.5 h-2.5" />
                +{quest.xpReward}
              </span>
              <span
                className={`block text-[9px] font-mono tracking-wider uppercase ${
                  quest.completed
                    ? 'text-emerald-700 dark:text-[#d6e2c6]'
                    : 'text-[#5c5070] dark:text-white/45'
                }`}
              >
                {quest.completed ? 'Claimed' : 'Active'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
