import React, { useState } from 'react';
import {
  Compass,
  CalendarCheck2,
  BarChart2,
  ListTodo,
  CalendarDays,
  Clock,
  TrendingUp,
  Trophy,
  BookOpen,
  Settings,
  MessageSquareHeart,
  MoreHorizontal,
  Sliders,
  X,
} from 'lucide-react';

export type TabKey =
  | 'dashboard'
  | 'today'
  | 'habits'
  | 'todo'
  | 'monthly'
  | 'planner'
  | 'insights'
  | 'badges'
  | 'journal';

interface NavigationProps {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
  onOpenSettings: () => void;
  onOpenHabitManager: () => void;
}

const ALL_TABS: {
  key: TabKey;
  label: string;
  microLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'dashboard', label: 'Vision', microLabel: 'VISION', icon: Compass },
  { key: 'today', label: 'Today', microLabel: 'TODAY', icon: CalendarCheck2 },
  { key: 'habits', label: 'Habits', microLabel: 'HABITS', icon: BarChart2 },
  { key: 'todo', label: 'To-Do & Alerts', microLabel: 'TO-DO', icon: ListTodo },
  { key: 'monthly', label: 'Monthly Grid', microLabel: 'MONTH', icon: CalendarDays },
  { key: 'planner', label: 'Weekly Planner', microLabel: 'PLAN', icon: Clock },
  { key: 'insights', label: 'Insights', microLabel: 'STATS', icon: TrendingUp },
  { key: 'badges', label: 'Hall of Badges', microLabel: 'BADGES', icon: Trophy },
  { key: 'journal', label: 'Journal & Letter', microLabel: 'JOURNAL', icon: BookOpen },
];

const MOBILE_PRIMARY_KEYS: TabKey[] = ['dashboard', 'today', 'habits', 'journal'];

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onTabChange,
  onOpenSettings,
  onOpenHabitManager,
}) => {
  const [showMoreSheet, setShowMoreSheet] = useState(false);

  const primaryMobileTabs = ALL_TABS.filter((t) => MOBILE_PRIMARY_KEYS.includes(t.key));
  const secondaryMobileTabs = ALL_TABS.filter((t) => !MOBILE_PRIMARY_KEYS.includes(t.key));
  const isSecondaryActive = secondaryMobileTabs.some((t) => t.key === activeTab);

  const handleSelect = (key: TabKey) => {
    onTabChange(key);
    setShowMoreSheet(false);
  };

  return (
    <>
      {/* Desktop Floating Vertical Frosted-Glass Pill Sidebar */}
      <aside
        aria-label="Primary Sidebar Navigation"
        className="hidden md:flex fixed left-3 lg:left-5 top-1/2 -translate-y-1/2 z-40"
      >
        <div className="flex flex-col items-center gap-1 py-3 px-2 rounded-[38px] glass-panel w-[76px] max-h-[calc(100vh-5rem)] overflow-y-auto scrollbar-none">
          {/* Prominent Warm-Cream Top Action Button (Weekly Letter / Reflection) */}
          <button
            type="button"
            onClick={() => handleSelect('journal')}
            className="w-11 h-11 rounded-full cream-pill flex items-center justify-center shrink-0 mb-1.5 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            title="Your Week, in a Letter & Reflection"
          >
            <MessageSquareHeart className="w-[18px] h-[18px]" />
          </button>

          {/* Vertical Stack of Minimal Icon + Uppercase Micro-Label Nav Items */}
          <div className="flex flex-col items-center gap-1 w-full">
            {ALL_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelect(tab.key)}
                  title={tab.label}
                  className={`group w-full flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-2xl transition-all duration-200 select-none cursor-pointer ${
                    isActive
                      ? 'bg-white/15 dark:bg-white/[0.13] text-[#1f172b] dark:text-[#f7f5fb] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'text-[#5c5070] dark:text-white/50 hover:text-[#1f172b] dark:hover:text-white/90 hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon
                    className={`w-[17px] h-[17px] transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-[#241d31] dark:text-[#ebe9d8]' : ''
                    }`}
                  />
                  <span className="text-[8.5px] leading-none font-semibold tracking-[0.13em] uppercase">
                    {tab.microLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="w-8 h-px bg-black/10 dark:bg-white/10 my-1 shrink-0" />

          {/* Settings Trigger Inside Sidebar Pill */}
          <button
            type="button"
            onClick={onOpenSettings}
            title="System Settings, Push Notifications & Cloud Sync"
            className="w-full flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-2xl text-[#5c5070] dark:text-white/50 hover:text-[#1f172b] dark:hover:text-white/90 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all cursor-pointer"
          >
            <Settings className="w-[16px] h-[16px]" />
            <span className="text-[8.5px] leading-none font-semibold tracking-[0.13em] uppercase">
              CONFIG
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Floating "More" Frosted Popover Sheet */}
      {showMoreSheet && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowMoreSheet(false)}
        >
          <div
            className="fixed bottom-[84px] left-3 right-3 rounded-[28px] glass-panel p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <span className="micro-label text-[#5c5070] dark:text-white/60">
                More Sanctuaries
              </span>
              <button
                type="button"
                onClick={() => setShowMoreSheet(false)}
                className="p-1.5 rounded-full bg-black/5 dark:bg-white/10 text-[#1f172b] dark:text-white/80"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {secondaryMobileTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelect(tab.key)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border transition-all ${
                      isActive
                        ? 'cream-pill border-transparent font-bold'
                        : 'bg-black/[0.04] dark:bg-white/[0.05] border-black/5 dark:border-white/10 text-[#1f172b] dark:text-white/85'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[11px] font-medium truncate max-w-full">
                      {tab.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setShowMoreSheet(false);
                  onOpenHabitManager();
                }}
                className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border bg-black/[0.04] dark:bg-white/[0.05] border-black/5 dark:border-white/10 text-[#1f172b] dark:text-white/85"
              >
                <Sliders className="w-4 h-4" />
                <span className="text-[11px] font-medium">Manage</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowMoreSheet(false);
                onOpenSettings();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/10 dark:border-white/15 text-xs font-semibold text-[#1f172b] dark:text-[#f7f5fb]"
            >
              <Settings className="w-4 h-4" />
              <span>System Settings &amp; Push Notifications</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Floating Bottom Frosted-Glass Pill Dock (Spacious 5-slot layout) */}
      <nav
        aria-label="Mobile Navigation Dock"
        className="md:hidden fixed bottom-3 left-3 right-3 z-40 rounded-[28px] glass-panel px-2 py-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 shadow-2xl"
      >
        {primaryMobileTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key && !showMoreSheet;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelect(tab.key)}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all min-w-0 ${
                isActive
                  ? 'cream-pill font-semibold'
                  : 'text-[#5c5070] dark:text-white/60 hover:text-[#1f172b] dark:hover:text-white'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" />
              <span className="text-[9px] leading-tight font-semibold tracking-[0.1em] uppercase mt-1 truncate max-w-full">
                {tab.microLabel}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowMoreSheet((prev) => !prev)}
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-2xl transition-all min-w-0 ${
            showMoreSheet || isSecondaryActive
              ? 'cream-pill font-semibold'
              : 'text-[#5c5070] dark:text-white/60 hover:text-[#1f172b] dark:hover:text-white'
          }`}
        >
          <MoreHorizontal className="w-[18px] h-[18px]" />
          <span className="text-[9px] leading-tight font-semibold tracking-[0.1em] uppercase mt-1">
            MORE
          </span>
        </button>
      </nav>
    </>
  );
};
