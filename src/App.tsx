import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { useKataStore } from './store/useKataStore';
import { useForgeStore } from './store/useForgeStore';
import { getTodayStr } from './utils/dates';
import { soundEngine } from './utils/sound';
import { Header } from './components/layout/Header';
import { Navigation, TabKey } from './components/layout/Navigation';
import { SakuraEffect } from './components/layout/SakuraEffect';
import { ToastContainer } from './components/layout/ToastContainer';
import { LevelUpModal } from './components/layout/LevelUpModal';
import { DailyQuoteModal } from './components/dashboard/DailyQuoteModal';
import { DailyQuoteBanner } from './components/dashboard/DailyQuoteBanner';
import { AfterCollegeReminderEngine } from './components/dashboard/AfterCollegeReminderEngine';
import { AfterCollegeBriefingModal } from './components/dashboard/AfterCollegeBriefingModal';
import { performInitialCloudSync, setSyncStatus } from './utils/cloudSync';

// Primary Kata Dashboard Views (eagerly loaded for instant PWA startup)
import { HeroCard } from './components/dashboard/HeroCard';
import { MomentumRings } from './components/dashboard/MomentumRings';
import { CompletionsChart } from './components/dashboard/CompletionsChart';
import { DailyQuestsCard } from './components/dashboard/DailyQuestsCard';
import { TodayTasksCard } from './components/dashboard/TodayTasksCard';
import { RemindersCard } from './components/dashboard/RemindersCard';
import { TodayHabitsList } from './components/dashboard/TodayHabitsList';
import { VisionBentoGrid } from './components/dashboard/VisionBentoGrid';
import { CategorizedHabitsSection } from './components/dashboard/CategorizedHabitsSection';
import { EnergyRulerCard } from './components/dashboard/EnergyRulerCard';
import { SettingsModal } from './components/settings/SettingsModal';
import { ResetPasswordModal } from './components/auth/ResetPasswordModal';
import { HabitManagerModal } from './components/manager/HabitManagerModal';
import { HabitFormModal } from './components/manager/HabitFormModal';
import { getSupabase } from './utils/supabase';

// Lazy-loaded Secondary Kata Views & Forge Mode Suite for fast initial mobile bundle
const MonthlyGrid = lazy(() =>
  import('./components/tracker/MonthlyGrid').then((m) => ({ default: m.MonthlyGrid }))
);
const WeeklyTimetable = lazy(() =>
  import('./components/planner/WeeklyTimetable').then((m) => ({ default: m.WeeklyTimetable }))
);
const VoltronSprintModal = lazy(() =>
  import('./components/planner/VoltronSprintModal').then((m) => ({ default: m.VoltronSprintModal }))
);
const InsightsView = lazy(() =>
  import('./components/insights/InsightsView').then((m) => ({ default: m.InsightsView }))
);
const BadgesGrid = lazy(() =>
  import('./components/badges/BadgesGrid').then((m) => ({ default: m.BadgesGrid }))
);
const JournalExpenseSection = lazy(() =>
  import('./components/journal/JournalExpenseSection').then((m) => ({ default: m.JournalExpenseSection }))
);

const EmberEffect = lazy(() =>
  import('./components/forge/layout/EmberEffect').then((m) => ({ default: m.EmberEffect }))
);
const ForgeNavigation = lazy(() =>
  import('./components/forge/layout/ForgeNavigation').then((m) => ({ default: m.ForgeNavigation }))
);
const WorkoutLoggerView = lazy(() =>
  import('./components/forge/logger/WorkoutLoggerView').then((m) => ({ default: m.WorkoutLoggerView }))
);
const ForgeWorkoutTrackerView = lazy(() =>
  import('./components/forge/tracker/ForgeWorkoutTrackerView').then((m) => ({
    default: m.ForgeWorkoutTrackerView,
  }))
);
const ProgressionHubView = lazy(() =>
  import('./components/forge/progression/ProgressionHubView').then((m) => ({
    default: m.ProgressionHubView,
  }))
);
const BodyBiologyHubView = lazy(() =>
  import('./components/forge/body/BodyBiologyHubView').then((m) => ({
    default: m.BodyBiologyHubView,
  }))
);
const ArmoryCommandHubView = lazy(() =>
  import('./components/forge/armory/ArmoryCommandHubView').then((m) => ({
    default: m.ArmoryCommandHubView,
  }))
);
const EquipmentOnboardingModal = lazy(() =>
  import('./components/forge/onboarding/EquipmentOnboardingModal').then((m) => ({
    default: m.EquipmentOnboardingModal,
  }))
);

import type { ForgeHubTab } from './components/forge/layout/ForgeNavigation';

const FrostedViewSkeleton: React.FC<{ isForge?: boolean }> = ({ isForge = false }) => (
  <div className="space-y-5 animate-pulse" aria-label="Loading view">
    <div
      className={`rounded-[26px] p-6 space-y-4 ${
        isForge
          ? 'bg-[#171a22] border border-white/10'
          : 'glass-card'
      }`}
    >
      <div className="h-3 w-28 rounded-full bg-white/15" />
      <div className="h-7 w-56 rounded-xl bg-white/10" />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
        <div className="h-28 rounded-2xl bg-white/[0.06]" />
        <div className="h-28 rounded-2xl bg-white/[0.06]" />
        <div className="h-28 rounded-2xl bg-white/[0.06]" />
      </div>
    </div>
  </div>
);

export const App: React.FC = () => {
  // App Mode Switcher: 'kata' | 'forge'
  const [currentMode, setCurrentMode] = useState<'kata' | 'forge'>(() => {
    return (localStorage.getItem('kata_current_mode') as 'kata' | 'forge') || 'kata';
  });

  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'habits') return 'today';
    }
    return useKataStore.getState().settings.defaultView || 'dashboard';
  });
  const [forgeTab, setForgeTab] = useState<ForgeHubTab>('workout');
  const [showSettings, setShowSettings] = useState(false);
  const [showHabitManager, setShowHabitManager] = useState(false);
  const [showHabitForm, setShowHabitForm] = useState(false);
  const [showSprintModal, setShowSprintModal] = useState(false);
  const [showArmoryModal, setShowArmoryModal] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);

  const {
    habits,
    selectedDate,
    toggleHabit,
    startSprintTimer,
    sprintTimer,
    pauseSprintTimer,
    resumeSprintTimer,
    settings,
    lastSeenQuoteDate,
    openDailyQuoteModal
  } = useKataStore();

  const { onboardingCompleted } = useForgeStore();

  const handleModeChange = (mode: 'kata' | 'forge') => {
    setCurrentMode(mode);
    try {
      localStorage.setItem('kata_current_mode', mode);
    } catch (e) {}
    if (mode === 'forge') {
      soundEngine.playAnvilHit();
    } else {
      soundEngine.playCheckmark();
    }
  };

  // Automatically check and pull latest cloud data on startup + listen for OAuth & recovery events
  useEffect(() => {
    // Support notification deep-links like /?view=habits opening directly to the Kata habit list
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'habits') {
        setCurrentMode('kata');
        setActiveTab('today');
      }
    }

    performInitialCloudSync();

    // Check if user arrived via recovery link in URL hash
    if (typeof window !== 'undefined' && window.location.hash) {
      if (window.location.hash.includes('type=recovery')) {
        setShowResetPassword(true);
      }
    }

    // Subscribe to Supabase auth events (OAuth returns, Password recovery)
    const sb = getSupabase();
    if (sb) {
      const { data: authListener } = sb.auth.onAuthStateChange(async (event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          setShowResetPassword(true);
        } else if (event === 'SIGNED_IN' && session?.user?.email) {
          localStorage.removeItem('kata_explicit_logged_out');
          localStorage.setItem('kata_auth_email', session.user.email);
          localStorage.setItem('kata_auth_user', JSON.stringify({
            id: session.user.id,
            email: session.user.email,
            lastLogin: new Date().toISOString()
          }));
          // If returning from OAuth with tokens in hash, clean up browser address bar
          if (typeof window !== 'undefined' && window.location.hash.includes('access_token')) {
            window.history.replaceState(null, '', window.location.pathname);
          }
          await performInitialCloudSync();
        } else if (event === 'SIGNED_OUT') {
          localStorage.removeItem('kata_auth_email');
          localStorage.removeItem('kata_auth_user');
          setSyncStatus('idle');
        }
      });

      return () => {
        authListener?.subscription?.unsubscribe();
      };
    }
  }, []);

  // Sync document root class with selected theme (Forge is strictly locked to dark mode)
  useEffect(() => {
    if (currentMode === 'forge' || settings.theme === 'dark') {
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    }
  }, [settings.theme, currentMode]);

  // Auto-trigger daily motivation quote when opening the app on a new day in Kata mode
  useEffect(() => {
    if (currentMode === 'kata') {
      const today = getTodayStr();
      if (lastSeenQuoteDate !== today) {
        openDailyQuoteModal();
      }
    }
  }, [lastSeenQuoteDate, openDailyQuoteModal, currentMode]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input or textarea
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if (e.key === 'Escape') {
        setShowSettings(false);
        setShowHabitManager(false);
        setShowHabitForm(false);
        setShowSprintModal(false);
        setShowArmoryModal(false);
        return;
      }

      // Shift+F or F toggles between Kata and Forge mode
      if ((e.key === 'F' && e.shiftKey) || (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey)) {
        e.preventDefault();
        handleModeChange(currentMode === 'kata' ? 'forge' : 'kata');
        return;
      }

      if (currentMode === 'kata') {
        // Numbers 1-9 to toggle corresponding habit
        const num = parseInt(e.key, 10);
        if (!isNaN(num) && num >= 1 && num <= 9) {
          const activeHabits = habits.filter(h => !h.archived);
          if (activeHabits[num - 1]) {
            toggleHabit(activeHabits[num - 1].id, selectedDate);
          }
        }

        // Space to launch / toggle sprint timer
        if (e.code === 'Space' && activeTab === 'planner') {
          e.preventDefault();
          if (sprintTimer.active) {
            if (sprintTimer.isPaused) resumeSprintTimer();
            else pauseSprintTimer();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [habits, selectedDate, toggleHabit, sprintTimer, resumeSprintTimer, pauseSprintTimer, activeTab, currentMode]);

  return (
    <div
      className={`min-h-screen relative flex flex-col overflow-x-hidden transition-colors duration-300 ${
        settings.theme === 'light' && currentMode !== 'forge'
          ? 'light bg-[#f5f3fa] text-[#1f172b]'
          : 'dark bg-transparent text-[#f7f5fb]'
      } ${currentMode === 'forge' ? 'forge-theme !bg-[#111318] !text-slate-200' : ''}`}
    >
      
      {/* Dynamic Ambient Background Effect */}
      {currentMode === 'kata' ? (
        <>
          <div className="ambient-glow" />
          <SakuraEffect />
        </>
      ) : (
        <>
          <div className="forge-ambient-glow" />
          <Suspense fallback={null}>
            <EmberEffect />
          </Suspense>
        </>
      )}

      {/* Top Header with Mode Switcher */}
      <Header
        currentMode={currentMode}
        onModeChange={handleModeChange}
        onOpenSettings={() => setShowSettings(true)}
        onOpenHabitManager={() => setShowHabitManager(true)}
        onLaunchSprint={() => {
          if (!sprintTimer.active) {
            startSprintTimer('voltron-mon', 120);
          }
          setShowSprintModal(true);
        }}
        onOpenArmory={() => setShowArmoryModal(true)}
      />

      {/* Navigation Bar */}
      {currentMode === 'kata' ? (
        <Navigation
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHabitManager={() => setShowHabitManager(true)}
        />
      ) : (
        <Suspense fallback={<div className="h-12" />}>
          <ForgeNavigation activeTab={forgeTab} onTabChange={setForgeTab} />
        </Suspense>
      )}

      {/* Main Content Area (padded for desktop floating sidebar & mobile bottom dock in Kata mode) */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto py-4 sm:py-6 relative z-10 ${
          currentMode === 'kata'
            ? 'px-3 sm:px-6 md:pl-24 lg:pl-28 md:pr-8 pb-28 md:pb-12'
            : 'px-3 sm:px-6 lg:px-8 pb-8 md:pb-12'
        }`}
      >
        
        {/* ================================================================= */}
        {/* KATA MODE SCREENS                                                 */}
        {/* ================================================================= */}
        {currentMode === 'kata' && (
          <>
            {activeTab === 'dashboard' && (
              <div className="space-y-6 animate-fade-in">
                <VisionBentoGrid onNavigateTab={(tab) => setActiveTab(tab)} />
                <HeroCard />
                <MomentumRings />
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <CompletionsChart />
                  </div>
                  <div className="lg:col-span-1">
                    <DailyQuestsCard />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'today' && (
              <div className="space-y-6 animate-fade-in">
                <DailyQuoteBanner />
                <TodayHabitsList
                  onOpenHabitManager={() => setShowHabitManager(true)}
                  onOpenHabitForm={() => setShowHabitForm(true)}
                />
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7">
                    <TodayTasksCard />
                  </div>
                  <div className="lg:col-span-5">
                    <EnergyRulerCard />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'habits' && (
              <div className="space-y-6 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="micro-label text-[#5c5070] dark:text-white/55 block">
                      WEEKLY CONSISTENCY BY CATEGORY
                    </span>
                    <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1f172b] dark:text-[#f7f5fb]">
                      Your Habits
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowHabitManager(true)}
                      className="px-4 py-2 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/10 dark:border-white/15 text-xs font-medium cursor-pointer"
                    >
                      Manage Habits
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowHabitForm(true)}
                      className="px-4 py-2 rounded-full cream-pill text-xs font-semibold cursor-pointer"
                    >
                      + New Habit
                    </button>
                  </div>
                </div>

                <CategorizedHabitsSection onOpenHabitForm={() => setShowHabitForm(true)} />
              </div>
            )}

            {activeTab === 'todo' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start animate-fade-in">
                <TodayTasksCard />
                <RemindersCard />
              </div>
            )}

            {activeTab === 'monthly' && (
              <div className="animate-fade-in">
                <Suspense fallback={<FrostedViewSkeleton />}>
                  <MonthlyGrid />
                </Suspense>
              </div>
            )}

            {activeTab === 'planner' && (
              <div className="animate-fade-in">
                <Suspense fallback={<FrostedViewSkeleton />}>
                  <WeeklyTimetable />
                </Suspense>
              </div>
            )}

            {activeTab === 'insights' && (
              <div className="animate-fade-in">
                <Suspense fallback={<FrostedViewSkeleton />}>
                  <InsightsView />
                </Suspense>
              </div>
            )}

            {activeTab === 'badges' && (
              <div className="animate-fade-in">
                <Suspense fallback={<FrostedViewSkeleton />}>
                  <BadgesGrid />
                </Suspense>
              </div>
            )}

            {activeTab === 'journal' && (
              <div className="space-y-6 animate-fade-in">
                <Suspense fallback={<FrostedViewSkeleton />}>
                  <JournalExpenseSection />
                </Suspense>
              </div>
            )}
          </>
        )}

        {/* ================================================================= */}
        {/* FORGE MODE SCREENS                                                */}
        {/* ================================================================= */}
        {currentMode === 'forge' && (
          <Suspense fallback={<FrostedViewSkeleton isForge />}>
            {forgeTab === 'workout' && (
              <WorkoutLoggerView
                onOpenArmory={() => setShowArmoryModal(true)}
                onNavigateToTracker={() => setForgeTab('tracker')}
              />
            )}

            {forgeTab === 'tracker' && (
              <ForgeWorkoutTrackerView />
            )}

            {forgeTab === 'progression' && (
              <ProgressionHubView />
            )}

            {forgeTab === 'body' && (
              <BodyBiologyHubView />
            )}

            {forgeTab === 'armory' && (
              <ArmoryCommandHubView onOpenOnboarding={() => setShowArmoryModal(true)} />
            )}
          </Suspense>
        )}

      </main>

      {/* Global Footer Copyright */}
      <footer className="relative z-10 py-4 md:py-6 text-center text-xs font-mono tracking-wider select-none text-slate-500 dark:text-slate-400">
        <p className="flex items-center justify-center gap-1.5">
          <span>&copy;</span>
          <span className="font-semibold text-slate-700 dark:text-slate-300">jvbstudios</span>
          <span className="text-slate-400 dark:text-slate-600">•</span>
          <span className="text-[11px] text-slate-400 dark:text-slate-400">All Rights Reserved</span>
        </p>
      </footer>

      {/* Toast Notification Container */}
      <ToastContainer />

      {/* Celebratory Level-Up Anime Modal (Kata) */}
      <LevelUpModal />

      {/* Daily Heavy Motivation Mandate Modal (Kata) */}
      <DailyQuoteModal />

      {/* Background After-College Reminder Scheduler & Interactive Briefing Modal */}
      <AfterCollegeReminderEngine />
      <AfterCollegeBriefingModal />

      {/* Equipment Onboarding Modal (Forge) */}
      {(showArmoryModal || (currentMode === 'forge' && !onboardingCompleted)) && (
        <Suspense fallback={null}>
          <EquipmentOnboardingModal
            isOpen={showArmoryModal || (currentMode === 'forge' && !onboardingCompleted)}
            onClose={() => setShowArmoryModal(false)}
          />
        </Suspense>
      )}

      {/* Voltron Sprint 2-Hour Focus Timer Modal */}
      {showSprintModal && (
        <Suspense fallback={<FrostedViewSkeleton />}>
          <VoltronSprintModal onClose={() => setShowSprintModal(false)} />
        </Suspense>
      )}

      {/* Habit Manager Modal */}
      {showHabitManager && (
        <HabitManagerModal onClose={() => setShowHabitManager(false)} />
      )}

      {/* New Habit Form Modal */}
      {showHabitForm && (
        <HabitFormModal onClose={() => setShowHabitForm(false)} />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal onClose={() => setShowSettings(false)} currentMode={currentMode} />
      )}

      {/* Password Recovery Modal */}
      <ResetPasswordModal
        isOpen={showResetPassword}
        onClose={() => setShowResetPassword(false)}
      />

      {/* Minimal Footer */}
      <footer className={`text-center px-4 py-5 text-[11px] sm:text-xs text-slate-500 font-mono relative z-10 border-t border-white/5 ${
        currentMode === 'kata' ? 'pb-24 md:pb-6' : 'pb-8 md:pb-6'
      }`}>
        <span>
          {currentMode === 'kata'
            ? 'Kata • 習慣 | Anime Disciplinary Command Center'
            : 'Forge • 鍛錬 | Industrial Home Muscle & Calisthenics Laboratory'}
        </span>
        <span className="mx-2">•</span>
        <span>Local-First &amp; PWA Enabled</span>
      </footer>

      <Analytics />
    </div>
  );
};
export default App;

