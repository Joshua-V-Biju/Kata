import React, { useState, useEffect } from 'react';
import { useKataStore } from '../../store/useKataStore';
import { useForgeStore } from '../../store/useForgeStore';
import { getTodayStr, formatDateDisplay, getDayOfWeekIndex } from '../../utils/dates';
import { subscribeSyncStatus, SyncStatus } from '../../utils/cloudSync';
import { getSupabaseConfig, getStoredAuthUser } from '../../utils/supabase';
import { soundEngine } from '../../utils/sound';
import { Flame, Zap, Sun, Moon, Settings, Bell, Calendar, ChevronLeft, ChevronRight, Sparkles, Sliders, Dumbbell, Cloud, CloudOff } from 'lucide-react';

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
  onOpenArmory
}) => {
  const {
    userStats,
    selectedDate,
    setSelectedDate,
    settings,
    updateSettings,
    sprintTimer,
    habits,
    dayLogs,
    addToast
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

  // Calculate uncompleted habits for today
  const currentDayLog = dayLogs[selectedDate] || { date: selectedDate, completedHabitIds: [] };
  const dow = getDayOfWeekIndex(selectedDate);
  const scheduledToday = habits.filter(h => !h.archived && h.scheduleDays.includes(dow));
  const remainingCount = scheduledToday.filter(h => !currentDayLog.completedHabitIds.includes(h.id)).length;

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
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-white/5 transition-colors">
      <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8 flex items-center justify-between gap-1.5 sm:gap-4 py-2.5 sm:py-3">
        
        {/* Left: Brand / Logo (Dynamic between Kata and Forge) */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          {currentMode === 'kata' ? (
            <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-cyan-500 via-teal-400 to-pink-500 p-0.5 shadow-lg shadow-cyan-500/20 flex items-center justify-center shrink-0">
              <div className="w-full h-full bg-white dark:bg-[#0a0d14] rounded-[10px] sm:rounded-2xl flex items-center justify-center">
                <span className="font-display font-black text-cyan-600 dark:text-cyan-400 text-base sm:text-lg">型</span>
              </div>
            </div>
          ) : (
            <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-orange-600 via-amber-500 to-red-600 p-0.5 shadow-lg shadow-orange-500/30 flex items-center justify-center shrink-0 animate-impact">
              <div className="w-full h-full bg-white dark:bg-[#0c0d12] rounded-[10px] sm:rounded-2xl flex items-center justify-center">
                <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 dark:text-orange-400 fill-current" />
              </div>
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm sm:text-lg font-display font-black tracking-tight text-slate-900 dark:text-white header-title">
                {currentMode === 'kata' ? 'KATA' : 'FORGE'}
              </span>
              <span className="hidden sm:inline text-xs font-display font-medium text-slate-500 dark:text-slate-400">
                {currentMode === 'kata' ? '• 習慣' : '• 鍛錬'}
              </span>
            </div>
            <span className="text-[10px] font-mono tracking-widest uppercase text-cyan-700 dark:text-cyan-400 font-semibold hidden sm:block -mt-1">
              {currentMode === 'kata' ? 'Command Center' : 'Home Armor Lab'}
            </span>
          </div>
        </div>

        {/* Center: Always-Visible Two-Mode Switcher [ Kata | Forge ] */}
        <div className="flex items-center p-0.5 sm:p-1 rounded-2xl bg-slate-100 dark:bg-black/50 border border-slate-200 dark:border-white/10 shadow-inner mode-switcher-bar">
          <button
            type="button"
            onClick={() => onModeChange('kata')}
            className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl font-display font-bold text-[11px] sm:text-xs flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer ${
              currentMode === 'kata'
                ? 'bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Switch to Kata Habit Command Center"
          >
            <span className="text-xs">型</span>
            <span>Kata</span>
          </button>

          <button
            type="button"
            onClick={() => onModeChange('forge')}
            className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl font-display font-bold text-[11px] sm:text-xs flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer ${
              currentMode === 'forge'
                ? 'bg-gradient-to-r from-orange-600 via-amber-500 to-red-600 text-slate-950 shadow-lg shadow-orange-500/30'
                : 'text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300'
            } ${isWorkoutActive ? 'animate-pulse' : ''}`}
            title={isWorkoutActive ? `Forge Live: ${workoutElapsedFormatted}` : 'Switch to Forge Home Fitness Mode (Shift+F)'}
          >
            <Flame className={`w-3.5 h-3.5 ${isWorkoutActive ? 'fill-current animate-bounce' : 'fill-current'}`} />
            <span>Forge</span>
            {isWorkoutActive && (
              <span className="px-1.5 py-0.2 rounded bg-black/40 text-[10px] font-mono text-white">
                {workoutElapsedFormatted}
              </span>
            )}
          </button>
        </div>

        {/* Date Stepper & Today Indicator (Visible in Kata mode on larger screens) */}
        {currentMode === 'kata' && (
          <div className="hidden lg:flex items-center gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-white/5">
            <button
              onClick={() => stepDate(-1)}
              className="p-1.5 rounded-xl hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition"
              title="Previous Day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={() => setSelectedDate(todayStr)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold font-mono transition ${
                isToday
                  ? 'bg-cyan-500/15 dark:bg-cyan-500/20 text-cyan-800 dark:text-cyan-300 border border-cyan-500/40 dark:border-cyan-500/30 font-bold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/5'
              }`}
            >
              {formatDateDisplay(selectedDate)}
              {isToday && <span className="ml-1 text-[10px] opacity-80">(Today)</span>}
            </button>

            <button
              onClick={() => stepDate(1)}
              className="p-1.5 rounded-xl hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition"
              title="Next Day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Right: Actions, Voltron Timer, Settings */}
        <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
          
          {currentMode === 'kata' && (
            <>
              {/* Voltron Sprint Active Pill */}
              {sprintTimer.active ? (
                <button
                  onClick={onLaunchSprint}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-300 text-xs font-mono font-bold animate-pulse shadow-lg shadow-purple-500/20"
                  title="Open Voltron Sprint Chamber"
                >
                  <Zap className="w-3.5 h-3.5 text-purple-400 fill-purple-400" />
                  <span>{sprintCountdown}</span>
                </button>
              ) : (
                <button
                  onClick={onLaunchSprint}
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-300 text-xs font-semibold transition"
                  title="Launch 2-Hour Voltron Sprint"
                >
                  <Zap className="w-3.5 h-3.5 text-purple-400" />
                  <span>Sprint</span>
                </button>
              )}

              {/* Habit Manager trigger */}
              <button
                onClick={onOpenHabitManager}
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium transition"
                title="Manage Habits"
              >
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>Habits</span>
              </button>
            </>
          )}

          {currentMode === 'forge' && onOpenArmory && (
            <button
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
            onClick={handleToggleTheme}
            className={`p-1.5 sm:p-2 rounded-xl transition cursor-pointer ${
              isThemeShaking ? 'animate-forge-shake ring-2 ring-orange-500 bg-orange-500/30 text-orange-200 shadow-[0_0_20px_rgba(249,115,22,0.6)]' : ''
            } ${
              currentMode === 'forge'
                ? 'bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/20'
                : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white'
            }`}
            title={
              currentMode === 'forge'
                ? "Forge Lock-In (Dark Only): Click to test discipline"
                : "Toggle Light/Dark Theme"
            }
          >
            {currentMode === 'forge' ? (
              <Moon className="w-4 h-4 text-orange-400" />
            ) : settings.theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-cyan-400" />
            )}
          </button>

          {/* Cloud Auto-Sync Indicator */}
          {(() => {
            const isCloudActive = Boolean(getSupabaseConfig().url);
            const user = getStoredAuthUser();
            const isAuthenticated = Boolean(user?.email);

            return (
              <button
                onClick={onOpenSettings}
                className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-xs transition cursor-pointer"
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
                      <Cloud className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
                      <span className="hidden sm:inline text-[10px] text-cyan-300 font-mono font-medium">Syncing</span>
                    </>
                  ) : syncStatus === 'error' ? (
                    <>
                      <CloudOff className="w-3.5 h-3.5 text-rose-400" />
                      <span className="hidden sm:inline text-[10px] text-rose-300 font-mono font-medium">Offline</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="hidden sm:inline text-[10px] text-emerald-300 font-mono font-medium">Synced</span>
                    </>
                  )
                ) : isCloudActive ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="hidden sm:inline text-[10px] text-cyan-300 font-mono font-medium">Sign In</span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-slate-500" />
                    <span className="hidden sm:inline text-[10px] text-slate-400 font-mono font-medium">Local</span>
                  </>
                )}
              </button>
            );
          })()}

          {/* Settings Trigger */}
          <button
            onClick={onOpenSettings}
            className="p-1.5 sm:p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
            title="Settings & Cloud Sync"
          >
            <Settings className="w-4 h-4" />
          </button>

        </div>

      </div>
    </header>
  );
};

