import React, { useEffect, useRef } from 'react';
import { DEFAULT_REMINDER_SYSTEM, useKataStore } from '../../store/useKataStore';
import { getTodayStr } from '../../utils/dates';
import {
  formatTime12h,
  getNowMinutes,
  getPendingBriefingItems,
  getReminderRuntime,
  isWithinCollegeHours,
  markBriefingTriggered,
  parseTimeToMinutes,
  saveReminderRuntime,
  sendBrowserNotification,
  shouldTriggerBriefingNow
} from '../../utils/reminderScheduler';
import { soundEngine } from '../../utils/sound';

export const AfterCollegeReminderEngine: React.FC = () => {
  const {
    dayLogs,
    reminders,
    settings,
    openAfterCollegeBriefing,
    addToast
  } = useKataStore();

  // Keep latest state in a ref so timer callbacks never read stale closures
  const latestRef = useRef({ dayLogs, reminders, settings });
  latestRef.current = { dayLogs, reminders, settings };

  useEffect(() => {
    const checkReminders = () => {
      const { dayLogs: logs, reminders: rems, settings: st } = latestRef.current;
      const config = st.reminderSystem || DEFAULT_REMINDER_SYSTEM;
      if (!config.enabled) return;

      const now = new Date();
      const todayStr = getTodayStr();

      // 1. Check daily After-College Briefing (after 16:10 / 4:10 PM)
      const { pendingTasks, pendingReminders } = getPendingBriefingItems(logs, rems, config, todayStr);
      const totalPending = pendingTasks.length + pendingReminders.length;

      if (shouldTriggerBriefingNow(config, totalPending, now)) {
        markBriefingTriggered();

        const parts: string[] = [];
        if (pendingTasks.length > 0) parts.push(`${pendingTasks.length} task${pendingTasks.length === 1 ? '' : 's'}`);
        if (pendingReminders.length > 0) parts.push(`${pendingReminders.length} reminder${pendingReminders.length === 1 ? '' : 's'}`);
        const summaryText = `You have ${parts.join(' and ')} waiting after college.`;

        if (st.notificationsEnabled) {
          sendBrowserNotification(
            `Kata • After-College Check-In (${formatTime12h(config.collegeEndTime)})`,
            summaryText,
            'kata-after-college-briefing',
            () => openAfterCollegeBriefing()
          );
        }

        soundEngine.playReminderChime();
        openAfterCollegeBriefing();
        addToast('After-College Briefing', summaryText, 'info');
      }

      // 2. Check individual timed reminders & tasks outside college hours
      if (!isWithinCollegeHours(config, now)) {
        const nowMins = getNowMinutes(now);
        const runtime = getReminderRuntime();
        const firedMap = runtime.firedItemTimes || {};
        let updated = false;

        rems.forEach(rem => {
          if (rem.completed || !rem.dueTime) return;
          if (rem.dueDate && rem.dueDate.toLowerCase() === 'tomorrow') return;

          const targetMins = parseTimeToMinutes(rem.dueTime);
          if (targetMins === null) return;

          // Trigger within 15 minutes after target time if not yet fired today
          if (nowMins >= targetMins && nowMins <= targetMins + 15 && firedMap[rem.id] !== todayStr) {
            firedMap[rem.id] = todayStr;
            updated = true;

            if (st.notificationsEnabled) {
              sendBrowserNotification(
                `Kata Reminder • ${rem.dueTime}`,
                rem.title,
                `kata-rem-${rem.id}`,
                () => openAfterCollegeBriefing()
              );
            }

            soundEngine.playReminderChime();
            addToast(`Reminder (${rem.dueTime})`, rem.title, 'info');
          }
        });

        const todayTasks = Array.isArray(logs[todayStr]?.tasks) ? logs[todayStr].tasks! : [];
        todayTasks.forEach(task => {
          if (task.completed || !task.dueTime) return;

          const targetMins = parseTimeToMinutes(task.dueTime);
          if (targetMins === null) return;

          if (nowMins >= targetMins && nowMins <= targetMins + 15 && firedMap[task.id] !== todayStr) {
            firedMap[task.id] = todayStr;
            updated = true;

            if (st.notificationsEnabled) {
              sendBrowserNotification(
                `Kata Task Reminder • ${task.dueTime}`,
                task.text,
                `kata-task-${task.id}`,
                () => openAfterCollegeBriefing()
              );
            }

            soundEngine.playReminderChime();
            addToast(`Task (${task.dueTime})`, task.text, 'info');
          }
        });

        if (updated) {
          saveReminderRuntime({ firedItemTimes: firedMap });
        }
      }
    };

    // Run check shortly after mount, every 20 seconds, and whenever tab regains focus/visibility
    const initialTimer = setTimeout(checkReminders, 1500);
    const interval = setInterval(checkReminders, 20_000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkReminders();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [openAfterCollegeBriefing, addToast]);

  return null;
};
