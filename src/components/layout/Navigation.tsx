import React from 'react';
import { LayoutDashboard, Calendar, Clock, BarChart3, Trophy, BookOpen } from 'lucide-react';

export type TabKey = 'dashboard' | 'monthly' | 'planner' | 'insights' | 'badges' | 'journal';

interface NavigationProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

export const Navigation: React.FC<NavigationProps> = ({ activeTab, onTabChange }) => {
  const tabs: { key: TabKey; label: string; mobileLabel: string; kanji: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', kanji: '司令部', icon: LayoutDashboard },
    { key: 'monthly', label: 'Monthly Tracker', mobileLabel: 'Monthly', kanji: '月間', icon: Calendar },
    { key: 'planner', label: 'Weekly Planner', mobileLabel: 'Planner', kanji: '週間', icon: Clock },
    { key: 'insights', label: 'Insights', mobileLabel: 'Insights', kanji: '洞察', icon: BarChart3 },
    { key: 'badges', label: 'Hall of Badges', mobileLabel: 'Badges', kanji: '勲章', icon: Trophy },
    { key: 'journal', label: 'Journal & Ledger', mobileLabel: 'Journal', kanji: '日誌', icon: BookOpen },
  ];

  return (
    <>
      {/* Desktop Navigation Pill Bar */}
      <nav aria-label="Main Navigation" className="hidden md:flex items-center justify-center py-4">
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl glass-card border border-white/5 shadow-xl">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;

            return (
              <button
                key={tab.key}
                onClick={() => onTabChange(tab.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-display font-semibold transition-all duration-200 select-none ${
                  isActive
                    ? 'bg-cyan-500/15 dark:bg-gradient-to-r dark:from-cyan-500/20 dark:to-teal-500/20 text-cyan-800 dark:text-cyan-300 border border-cyan-500/40 dark:border-cyan-400/40 shadow-sm dark:shadow-[0_0_15px_rgba(0,242,254,0.15)] font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-700 dark:text-cyan-400' : 'text-slate-500 dark:text-slate-500'}`} />
                <span>{tab.label}</span>
                <span className={`text-[10px] font-mono ${isActive ? 'text-cyan-800/80 dark:text-cyan-400/80' : 'text-slate-500 dark:text-slate-600'}`}>
                  {tab.kanji}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Bottom Glass Navigation Bar */}
      <nav aria-label="Mobile Navigation" className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-panel border-t border-slate-200/80 dark:border-white/10 px-1 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] grid grid-cols-6 gap-0.5 shadow-2xl">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all min-w-0 ${
                isActive ? 'text-cyan-700 dark:text-cyan-400 font-bold' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className={`p-1 rounded-lg transition-colors ${isActive ? 'bg-cyan-500/15' : ''}`}>
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <span className="text-[10px] leading-tight font-display font-semibold mt-0.5 truncate max-w-full">
                {tab.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
