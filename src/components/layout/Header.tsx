import React, { useState, useEffect } from 'react';
import { useKataStore } from '../../store/useKataStore';
import { useForgeStore } from '../../store/useForgeStore';
import { getTodayStr, formatDateDisplay, getDayOfWeekIndex } from '../../utils/dates';
import { subscribeSyncStatus, SyncStatus } from '../../utils/cloudSync';
import { getSupabaseConfig, getStoredAuthUser } from '../../utils/supabase';
import { soundEngine } from '../../utils/sound';
import {
  Flame,
  Zap,
  Sun,
  Moon,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sliders,
  Dumbbell,
  Cloud,
  CloudOff,
} from 'lucide-react';

interface HeaderProps {
  currentMode: 'kata' | 'forge';
  onModeChange: (mode: 'kata' | 'forge') => void;
  onOpenSettings: () => void;
  onOpenHabitManager: () => void;
  onLaunchSprint: () => void;
  onOpenArmory?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentMode,
  onModeChange,
  onOpenSettings,
  onOpenHabitManager,
  onLaunchSprint,
  onOpenArmory,
}) => {
  const {
    selectedDate,
    setSelectedDate,
    settings,
    updateSettings,
    sprintTimer,
    habits,
    dayLogs,
    addToast,
  } = useKataStore();

  const { activeWorkout } = useForgeStore();
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [isThemeShaking, setIsThemeShaking] = useState(false);

  const handleToggleTheme = () => {
    if (currentMode === 'forge') {
      setIsThemeShaking(true);
      setTimeout(() => setIsThemeShaking(false), 550);

      const root = document.getElementById('root');
      if (root) {
        root.classList.add('animate-screen-shake');
        setTimeout(() => root.classList.remove('animate-screen-shake'), 450);
      }

      addToast('LOCK IN! 🔥', "YOU DON'T NEED LIGHT MODE IN THE FORGE", 'badge');
      soundEngine.playAnvilHit();
      return;
    }
    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  };

  useEffect(() => {
    return subscribeSyncStatus((status) => {
      setSyncStatus(status);
    });
  }, []);

  const todayStr = getTodayStr();
  const isToday = selectedDate === todayStr;

  // Forge active workout live timer format
  const isWorkoutActive = activeWorkout.isActive;
  const wMin = Math.floor(activeWorkout.elapsedSeconds / 60);
  const wSec = activeWorkout.elapsedSeconds % 60;
  const workoutElapsedFormatted = `${wMin}:${String(wSec).padStart(2, '0')}`;

  // Calculate uncompleted habits for selected day
  const currentDayLog = dayLogs[selectedDate] || { date: selectedDate, completedHabitIds: [] };
  const dow = getDayOfWeekIndex(selectedDate);
  const scheduledToday = habits.filter((h) => !h.archived && h.scheduleDays.includes(dow));
  const doneCount = scheduledToday.filter((h) => currentDayLog.completedHabitIds.includes(h.id)).length;

  const stepDate = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    date.setDate(date.getDate() + days);
    const ny = date.getFullYear();
    const nm = String(date.getMonth() + 1).padStart(2, '0');
    const nd = String(date.getDate()).padStart(2, '0');
    setSelectedDate(`${ny}-${nm}-${nd}`);
  };

  const minutes = Math.floor(sprintTimer.remainingSeconds / 60);
  const seconds = sprintTimer.remainingSeconds % 60;
  const sprintCountdown = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <header
      className={`sticky top-0 z-30 w-full transition-colors ${
        currentMode === 'forge'
          ? 'glass-panel border-b border-white/5'
          : 'bg-transparent backdrop-blur-md border-b border-black/[0.06] dark:border-white/[0.08]'
      }`}
    >
      <div
        className={`max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4 py-2.5 sm:py-3 px-3 sm:px-6 ${
          currentMode === 'kata' ? 'md:pl-24 lg:pl-28 md:pr-8' : 'lg:px-8'
        }`}
      >
        {/* Left: Brand / Wordmark */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          {currentMode === 'kata' ? (
            <div className="w-9 h-9 rounded-full cream-pill flex items-center justify-center shrink-0">
              <span className="font-editorial font-medium text-lg leading-none">型</span>
            </div>
          ) : (
            <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-orange-600 via-amber-500 to-red-600 p-0.5 shadow-lg shadow-orange-500/30 flex items-center justify-center shrink-0 animate-impact">
              <div className="w-full h-full bg-white dark:bg-[#0c0d12] rounded-[10px] sm:rounded-2xl flex items-center justify-center">
                <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 dark:text-orange-400 fill-current" />
              </div>
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span
                className={`tracking-tight header-title ${
                  currentMode === 'kata'
                    ? 'font-editorial text-xl sm:text-2xl font-medium text-[#1f172b] dark:text-[#f7f5fb]'
                    : 'font-display font-black text-sm sm:text-lg text-slate-900 dark:text-white'
                }`}
              >
                {currentMode === 'kata' ? 'Kata' : 'FORGE'}
              </span>
              <span className="hidden sm:inline text-xs text-[#5c5070] dark:text-white/50">
                {currentMode === 'kata' ? '• 習慣' : '• 鍛錬'}
              </span>
            </div>
            {currentMode === 'kata' ? (
              <span className="micro-label text-[#5c5070] dark:text-white/45 hidden sm:block -mt-0.5">
                {doneCount}/{scheduledToday.length || 0} Rituals Done
              </span>
            ) : (
              <span className="text-[10px] font-mono tracking-widest uppercase text-orange-400 font-semibold hidden sm:block -mt-1">
                Home Armor Lab
              </span>
            )}
          </div>
        </div>

        {/* Center: Always-Visible Mode Switcher [ Kata | Forge ] */}
        <div
          className={`flex items-center p-1 rounded-full border mode-switcher-bar ${
            currentMode === 'kata'
              ? 'bg-black/[0.04] dark:bg-white/[0.06] border-black/10 dark:border-white/15 backdrop-blur-xl'
              : 'bg-slate-100 dark:bg-black/50 border-slate-200 dark:border-white/10 shadow-inner'
          }`}
        >
          <button
            type="button"
            onClick={() => onModeChange('kata')}
            className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentMode === 'kata'
                ? 'cream-pill'
                : 'text-slate-600 dark:text-white/60 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Switch to Kata Habit Sanctuary"
          >
            <span className="font-editorial text-xs">型</span>
            <span>Kata</span>
          </button>

          <button
            type="button"
            onClick={() => onModeChange('forge')}
            className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              currentMode === 'forge'
                ? 'bg-gradient-to-r from-orange-600 via-amber-500 to-red-600 text-slate-950 shadow-lg shadow-orange-500/30 font-bold'
                : 'text-orange-600 dark:text-orange-300/80 hover:text-orange-700 dark:hover:text-orange-200'
            } ${isWorkoutActive ? 'animate-pulse' : ''}`}
            title={
              isWorkoutActive
                ? `Forge Live: ${workoutElapsedFormatted}`
                : 'Switch to Forge Home Fitness Mode (Shift+F)'
            }
          >
            <Flame className={`w-3.5 h-3.5 ${isWorkoutActive ? 'fill-current animate-bounce' : 'fill-current'}`} />
            <span>Forge</span>
            {isWorkoutActive && (
              <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[10px] font-mono text-white">
                {workoutElapsedFormatted}
              </span>
            )}
          </button>
        </div>

        {/* Date Stepper Pill (Kata Desktop) */}
        {currentMode === 'kata' && (
          <div className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/15 backdrop-blur-xl">
            <button
              type="button"
              onClick={() => stepDate(-1)}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#5c5070] dark:text-white/60 hover:text-[#1f172b] dark:hover:text-white transition cursor-pointer"
              title="Previous Day"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold tracking-wider uppercase transition cursor-pointer ${
                isToday
                  ? 'cream-pill'
                  : 'text-[#1f172b] dark:text-white/80 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              {isToday ? 'TODAY' : formatDateDisplay(selectedDate)}
            </button>

            <button
              type="button"
              onClick={() => stepDate(1)}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#5c5070] dark:text-white/60 hover:text-[#1f172b] dark:hover:text-white transition cursor-pointer"
              title="Next Day"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Right: Quick Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {currentMode === 'kata' && (
            <>
              {sprintTimer.active ? (
                <button
                  type="button"
                  onClick={onLaunchSprint}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full cream-pill text-xs font-mono font-bold animate-pulse cursor-pointer"
                  title="Open Voltron Sprint Chamber"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{sprintCountdown}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLaunchSprint}
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/10 dark:border-white/15 text-[#1f172b] dark:text-white/85 text-xs font-medium transition cursor-pointer"
                  title="Launch 2-Hour Voltron Sprint"
                >
                  <Zap className="w-3.5 h-3.5 text-[#5c5070] dark:text-[#ebe9d8]" />
                  <span>Sprint</span>
                </button>
              )}

              <button
                type="button"
                onClick={onOpenHabitManager}
                className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/10 dark:border-white/15 text-[#1f172b] dark:text-white/85 text-xs font-medium transition cursor-pointer"
                title="Manage Habits"
              >
                <Sliders className="w-3.5 h-3.5 text-[#5c5070] dark:text-[#d6e2c6]" />
                <span>Manage</span>
              </button>
            </>
          )}

          {currentMode === 'forge' && onOpenArmory && (
            <button
              type="button"
              onClick={onOpenArmory}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-orange-300 text-xs font-mono font-semibold transition"
              title="Configure Home Armory"
            >
              <Dumbbell className="w-3.5 h-3.5 text-orange-400" />
              <span>Armory</span>
            </button>
          )}

          {/* Theme Switcher */}
          <button
            type="button"
            onClick={handleToggleTheme}
            className={`p-2 rounded-full transition cursor-pointer border ${
              isThemeShaking
                ? 'animate-forge-shake ring-2 ring-orange-500 bg-orange-500/30 text-orange-200 shadow-[0_0_20px_rgba(249,115,22,0.6)]'
                : ''
            } ${
              currentMode === 'forge'
                ? 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border-orange-500/20'
                : 'bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border-black/10 dark:border-white/15 text-[#5c5070] dark:text-white/75 hover:text-[#1f172b] dark:hover:text-white'
            }`}
            title={
              currentMode === 'forge'
                ? 'Forge Lock-In (Dark Only): Click to test discipline'
                : 'Toggle Light/Dark Theme'
            }
          >
            {currentMode === 'forge' ? (
              <Moon className="w-4 h-4 text-orange-400" />
            ) : settings.theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#ebe9d8]" />
            ) : (
              <Moon className="w-4 h-4 text-[#241d31]" />
            )}
          </button>

          {/* Cloud Auto-Sync Status Pill */}
          {(() => {
            const isCloudActive = Boolean(getSupabaseConfig().url);
            const user = getStoredAuthUser();
            const isAuthenticated = Boolean(user?.email);

            return (
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/10 dark:border-white/15 text-xs transition cursor-pointer"
                title={
                  isAuthenticated
                    ? syncStatus === 'syncing'
                      ? 'Syncing changes to cloud...'
                      : syncStatus === 'error'
                      ? 'Sync issue • Click to inspect'
                      : 'Cloud Synced • Auto-sync active'
                    : isCloudActive
                    ? 'Cloud Ready • Click to sign in and sync'
                    : 'Local Mode • Habits saved in your browser'
                }
              >
                {isAuthenticated ? (
                  syncStatus === 'syncing' ? (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-[#5c5070] dark:text-[#ebe9d8] animate-pulse" />
                      <span className="hidden sm:inline text-[10px] font-mono text-[#5c5070] dark:text-[#ebe9d8]">
                        Syncing
                      </span>
                    </>
                  ) : syncStatus === 'error' ? (
                    <>
                      <CloudOff className="w-3.5 h-3.5 text-rose-500 dark:text-rose-300" />
                      <span className="hidden sm:inline text-[10px] font-mono text-rose-600 dark:text-rose-300">
                        Offline
                      </span>
                    </>
                  ) : (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-[#d6e2c6]" />
                      <span className="hidden sm:inline text-[10px] font-mono text-emerald-700 dark:text-[#d6e2c6]">
                        Synced
                      </span>
                    </>
                  )
                ) : isCloudActive ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-[#5c5070] dark:text-[#ebe9d8]" />
                    <span className="hidden sm:inline text-[10px] font-mono text-[#5c5070] dark:text-white/75">
                      Sign In
                    </span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-[#5c5070] dark:text-white/50" />
                    <span className="hidden sm:inline text-[10px] font-mono text-[#5c5070] dark:text-white/60">
                      Local
                    </span>
                  </>
                )}
              </button>
            );
          })()}

          {/* Settings Trigger */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/10 dark:border-white/15 text-[#5c5070] dark:text-white/75 hover:text-[#1f172b] dark:hover:text-white transition cursor-pointer"
            title="Settings & Push Notifications"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
