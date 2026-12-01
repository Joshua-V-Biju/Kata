import React from 'react';
import { Dumbbell, Calendar, Flame, Activity, Shield } from 'lucide-react';

export type ForgeHubTab = 'workout' | 'tracker' | 'progression' | 'body' | 'armory';

interface Props {
  activeTab: ForgeHubTab;
  onTabChange: (tab: ForgeHubTab) => void;
}

export const ForgeNavigation: React.FC<Props> = ({ activeTab, onTabChange }) => {
  const tabs: { key: ForgeHubTab; label: string; mobileLabel: string; kanji: string; icon: React.ReactNode }[] = [
    {
      key: 'workout',
      label: 'Workouts',
      mobileLabel: 'Train',
      kanji: '鍛錬',
      icon: <Dumbbell className="w-4 h-4" />
    },
    {
      key: 'tracker',
      label: 'Monthly Tracker',
      mobileLabel: 'Tracker',
      kanji: '月間',
      icon: <Calendar className="w-4 h-4" />
    },
    {
      key: 'progression',
      label: 'Progression',
      mobileLabel: 'Skills',
      kanji: '系統樹',
      icon: <Flame className="w-4 h-4" />
    },
    {
      key: 'body',
      label: 'Body Radar',
      mobileLabel: 'Body',
      kanji: '負荷図',
      icon: <Activity className="w-4 h-4" />
    },
    {
      key: 'armory',
      label: 'Armory & Gear',
      mobileLabel: 'Armory',
      kanji: '装備',
      icon: <Shield className="w-4 h-4" />
    }
  ];

  return (
    <nav aria-label="Forge Navigation" className="w-full flex items-center justify-center py-2 px-2.5 sm:px-4 relative z-20">
      <div className="w-full sm:w-auto grid grid-cols-5 sm:flex sm:items-center gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-2xl bg-[#171a22] border border-white/5 shadow-md">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[10px] sm:text-xs font-display font-bold transition-all cursor-pointer whitespace-nowrap min-w-0 sm:shrink-0 ${
                isActive
                  ? 'bg-orange-500/15 text-orange-300 border border-orange-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <div className={`shrink-0 ${isActive ? 'text-orange-400' : 'text-slate-400'}`}>
                {tab.icon}
              </div>
              <span className={`sm:hidden whitespace-nowrap leading-none truncate max-w-full ${isActive ? 'text-orange-200' : 'text-slate-200'}`}>
                {tab.mobileLabel}
              </span>
              <span className={`hidden sm:inline whitespace-nowrap leading-none ${isActive ? 'text-orange-200' : 'text-slate-200'}`}>
                {tab.label}
              </span>
              <span className={`text-[10px] font-mono whitespace-nowrap opacity-60 hidden md:inline ${isActive ? 'text-orange-400' : 'text-slate-400'}`}>
                {tab.kanji}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
