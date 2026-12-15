import React, { useEffect, useState } from 'react';
import { DEFAULT_REMINDER_SYSTEM, useKataStore } from '../../store/useKataStore';
import { getTodayStr } from '../../utils/dates';
import {
  downloadAfterCollegeCalendarIcs,
  formatTime12h,
  getPendingBriefingItems,
  getSnoozeRemainingMinutes,
  isAfterCollegeWindow,
  isWithinCollegeHours,
  sendBrowserNotification
} from '../../utils/reminderScheduler';
import { soundEngine } from '../../utils/sound';
import {
  enableWebPushNotifications,
  getActivePushSubscription,
  getWebPushDiagnostics,
  sendTestPushNotification,
} from '../../utils/webPush';
import { BellRing, CalendarPlus, GraduationCap, Send, Sliders } from 'lucide-react';

interface AfterCollegeReminderBarProps {
  accent?: 'amber' | 'cyan';
  compact?: boolean;
}

export const AfterCollegeReminderBar: React.FC<AfterCollegeReminderBarProps> = ({
  accent = 'amber',
  compact = false
}) => {
  const {
    reminders,
    dayLogs,
    settings,
    updateSettings,
    updateReminderSystem,
    openAfterCollegeBriefing,
    addToast
  } = useKataStore();

  const [showScheduleConfig, setShowScheduleConfig] = useState(false);
  const [pushDiag, setPushDiag] = useState(() => getWebPushDiagnostics());
  const [hasPushSub, setHasPushSub] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNowTick(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setPushDiag(getWebPushDiagnostics());
    getActivePushSubscription().then((sub) => setHasPushSub(Boolean(sub)));
  }, []);

  const remConfig = settings.reminderSystem || DEFAULT_REMINDER_SYSTEM;
  const inCollegeHours = isWithinCollegeHours(remConfig, nowTick);
  const afterCollegeNow = isAfterCollegeWindow(remConfig, nowTick);
  const snoozeMinsLeft = getSnoozeRemainingMinutes();
  const { pendingTasks, pendingReminders } = getPendingBriefingItems(dayLogs, reminders, remConfig, getTodayStr());
  const totalPendingForBriefing = pendingTasks.length + pendingReminders.length;

  const isCyan = accent === 'cyan';

  const handleEnableNotifications = async () => {
    setPushBusy(true);
    try {
      const res = await enableWebPushNotifications();
      setPushDiag(getWebPushDiagnostics());
      if (res.ok) {
        setHasPushSub(true);
        updateSettings({ notificationsEnabled: true });
        addToast(
          'Push Alerts Enabled',
          `Daily alerts active after ${formatTime12h(remConfig.collegeEndTime)} across ${res.deviceCount || 1} device(s).`,
          'success'
        );
      } else {
        addToast('Notification Notice', res.error || 'Could not enable push alerts.', 'badge');
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    setPushBusy(true);
    try {
      const res = await sendTestPushNotification();
      if (res.ok) {
        addToast(
          'Test Push Sent',
          `Delivered to ${res.sent ?? 0} device(s)${res.pruned ? ` (${res.pruned} stale pruned)` : ''}.`,
          'success'
        );
      } else {
        addToast(
          'Test Push Failed',
          res.error || (res.status ? `HTTP ${res.status}: Failed to send test push.` : 'Enable push alerts first.'),
          'badge'
        );
      }
    } catch (err: unknown) {
      addToast(
        'Test Push Failed',
        err instanceof Error ? err.message : 'Unexpected error sending test push.',
        'badge'
      );
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestBriefing = () => {
    soundEngine.playReminderChime();
    if (pushDiag.permission === 'granted' && settings.notificationsEnabled) {
      sendBrowserNotification(
        `Kata • After-College Check-In (${formatTime12h(remConfig.collegeEndTime)})`,
        totalPendingForBriefing > 0
          ? `${pendingTasks.length} pending task(s) & ${pendingReminders.length} active reminder(s).`
          : 'Reminder system active! No pending items right now.',
        'kata-test-reminder',
        () => openAfterCollegeBriefing()
      );
    }
    openAfterCollegeBriefing();
  };

  const toggleActiveDay = (dayIdx: number) => {
    const current = remConfig.activeDays || [0, 1, 2, 3, 4, 5, 6];
    const next = current.includes(dayIdx)
      ? current.length > 1 ? current.filter(d => d !== dayIdx) : current
      : [...current, dayIdx].sort();
    updateReminderSystem({ activeDays: next });
  };

  return (
    <div className="rounded-2xl bg-slate-100/90 dark:bg-black/35 border border-slate-200 dark:border-white/10 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`p-1.5 rounded-xl shrink-0 ${
            !remConfig.enabled
              ? 'bg-slate-200 dark:bg-white/5 text-slate-500'
              : inCollegeHours
              ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
              : isCyan
              ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400'
              : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
          }`}>
            {inCollegeHours ? <GraduationCap className="w-4 h-4" /> : <BellRing className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-display font-bold text-slate-900 dark:text-white">
                {!remConfig.enabled
                  ? 'After-College Alerts Paused'
                  : snoozeMinsLeft > 0
                  ? `Snoozed (${snoozeMinsLeft}m left)`
                  : inCollegeHours
                  ? `College Hours (${formatTime12h(remConfig.collegeStartTime)} – ${formatTime12h(remConfig.collegeEndTime)})`
                  : afterCollegeNow
                  ? 'After-College Alerts Active'
                  : `Next Alert After ${formatTime12h(remConfig.collegeEndTime)}`}
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
              {!remConfig.enabled
                ? 'Turn on to auto-remind tasks & reminders daily'
                : inCollegeHours
                ? compact
                  ? `${pendingTasks.length} task${pendingTasks.length === 1 ? '' : 's'} queued for ${formatTime12h(remConfig.dailyReminderTime)}`
                  : `Queued for ${formatTime12h(remConfig.dailyReminderTime)} (${totalPendingForBriefing} pending)`
                : `Daily at ${formatTime12h(remConfig.dailyReminderTime)}${remConfig.repeatIntervalMinutes > 0 ? ` • Repeats every ${remConfig.repeatIntervalMinutes}m` : ''}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {(!hasPushSub || pushDiag.permission !== 'granted') && (
            <button
              type="button"
              disabled={pushBusy}
              onClick={handleEnableNotifications}
              className={`px-2.5 py-1 rounded-xl font-bold text-[11px] transition cursor-pointer shadow-sm disabled:opacity-60 ${
                isCyan
                  ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {pushBusy ? 'Enabling...' : 'Enable Notifications'}
            </button>
          )}
          {hasPushSub && pushDiag.permission === 'granted' && (
            <button
              type="button"
              disabled={pushBusy}
              onClick={handleSendTestPush}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 text-[11px] font-semibold transition cursor-pointer disabled:opacity-60 ${
                isCyan
                  ? 'hover:bg-cyan-50 dark:hover:bg-cyan-500/15 dark:text-cyan-300'
                  : 'hover:bg-amber-50 dark:hover:bg-amber-500/15 dark:text-amber-300'
              }`}
              title="Send a real Web Push notification to test PC & mobile delivery"
            >
              <Send className="w-3 h-3" />
              Test Push
            </button>
          )}
          <button
            type="button"
            onClick={handleTestBriefing}
            className={`px-2.5 py-1 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 text-[11px] font-semibold transition cursor-pointer ${
              isCyan
                ? 'hover:bg-cyan-50 dark:hover:bg-cyan-500/15 dark:text-cyan-300'
                : 'hover:bg-amber-50 dark:hover:bg-amber-500/15 dark:text-amber-300'
            }`}
            title="Open after-college check-in & preview notification"
          >
            Check-In ({compact ? pendingTasks.length : totalPendingForBriefing})
          </button>
          <button
            type="button"
            onClick={() => setShowScheduleConfig(!showScheduleConfig)}
            className={`p-1.5 rounded-xl border transition cursor-pointer ${
              showScheduleConfig
                ? isCyan
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-700 dark:text-cyan-300'
                  : 'bg-amber-500/20 border-amber-400/50 text-amber-700 dark:text-amber-300'
                : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Configure college hours & reminder schedule"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Helpful note when browser push is blocked, unsupported, or requires iOS Home Screen install */}
      {pushDiag.needsIosHomeScreen && (
        <p className="text-[11px] text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-2.5 py-1.5">
          iPhone/iPad: tap Share → <strong>Add to Home Screen</strong> first, then open Kata from your Home Screen to enable Push Alerts.
        </p>
      )}
      {!pushDiag.needsIosHomeScreen && !pushDiag.supported && (
        <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-2.5 py-1.5">
          Background Push requires Chrome, Edge, Firefox, or an installed HTTPS PWA.
        </p>
      )}
      {pushDiag.supported && pushDiag.permission === 'denied' && (
        <p className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-2.5 py-1.5">
          Notifications are blocked for this site. Re-enable Notifications in browser site settings, then click Enable Notifications.
        </p>
      )}

      {/* Expandable Schedule Config Drawer */}
      {showScheduleConfig && (
        <div className="pt-2.5 border-t border-slate-200 dark:border-white/10 space-y-3 text-xs animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Daily After-College Reminder System
            </span>
            <input
              type="checkbox"
              checked={remConfig.enabled}
              onChange={(e) => updateReminderSystem({ enabled: e.target.checked })}
              className={`w-4 h-4 cursor-pointer ${isCyan ? 'accent-cyan-500' : 'accent-amber-500'}`}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 font-mono">
            <div>
              <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">College Start</label>
              <input
                type="time"
                value={remConfig.collegeStartTime}
                onChange={(e) => updateReminderSystem({ collegeStartTime: e.target.value })}
                className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">College End</label>
              <input
                type="time"
                value={remConfig.collegeEndTime}
                onChange={(e) => updateReminderSystem({ collegeEndTime: e.target.value })}
                className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-[11px]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">Remind At</label>
              <input
                type="time"
                value={remConfig.dailyReminderTime}
                onChange={(e) => updateReminderSystem({ dailyReminderTime: e.target.value })}
                className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-[11px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">Follow-up:</span>
              <select
                value={remConfig.repeatIntervalMinutes}
                onChange={(e) => updateReminderSystem({ repeatIntervalMinutes: Number(e.target.value) })}
                className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white text-[11px] font-mono"
              >
                <option value={0}>Once/day</option>
                <option value={30}>Every 30m</option>
                <option value={60}>Every 1h</option>
                <option value={120}>Every 2h</option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <label className="flex items-center gap-1 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={remConfig.includeTasks}
                  onChange={(e) => updateReminderSystem({ includeTasks: e.target.checked })}
                  className="accent-cyan-500"
                />
                <span>Tasks</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={remConfig.includeReminders}
                  onChange={(e) => updateReminderSystem({ includeReminders: e.target.checked })}
                  className="accent-amber-500"
                />
                <span>Reminders</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer text-slate-700 dark:text-slate-300" title="Suppress alerts during 9:20–4:10 college hours">
                <input
                  type="checkbox"
                  checked={remConfig.quietDuringCollege}
                  onChange={(e) => updateReminderSystem({ quietDuringCollege: e.target.checked })}
                  className="accent-purple-500"
                />
                <span>College Quiet</span>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((lbl, idx) => {
                const active = (remConfig.activeDays || [0, 1, 2, 3, 4, 5, 6]).includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleActiveDay(idx)}
                    className={`w-6 h-6 rounded-lg text-[10px] font-mono font-bold transition cursor-pointer ${
                      active
                        ? isCyan
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-amber-500 text-slate-950'
                        : 'bg-white dark:bg-white/5 text-slate-500 border border-slate-200 dark:border-white/10'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                downloadAfterCollegeCalendarIcs(remConfig);
                addToast('Calendar Alert Downloaded', 'Open the .ics file on your phone to add a native daily 4:10 PM alarm!', 'success');
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-800 dark:text-cyan-300 text-[11px] font-mono font-semibold transition cursor-pointer"
              title="Download recurring daily phone calendar reminder (.ics)"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Add Phone Alarm (.ics)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
