import { DailyTask, DayLog, KataReminder, ReminderSystemConfig } from '../types';
import { getTodayStr } from './dates';

const RUNTIME_STORAGE_KEY = 'kata_reminder_runtime_v1';

export interface ReminderRuntimeState {
  lastTriggeredDate?: string;
  lastTriggeredAt?: number;
  dismissedDate?: string;
  snoozedUntil?: number | null;
  firedItemTimes?: Record<string, string>; // reminderId -> YYYY-MM-DD
}

export const getReminderRuntime = (): ReminderRuntimeState => {
  try {
    const raw = localStorage.getItem(RUNTIME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {}
  return {};
};

export const saveReminderRuntime = (updates: Partial<ReminderRuntimeState>): ReminderRuntimeState => {
  const current = getReminderRuntime();
  const next = { ...current, ...updates };
  try {
    localStorage.setItem(RUNTIME_STORAGE_KEY, JSON.stringify(next));
  } catch (e) {}
  return next;
};

/**
 * Parses either 24h ("16:10") or 12h ("4:10 PM", "6:00 pm") time strings into minutes since midnight.
 */
export const parseTimeToMinutes = (timeStr?: string): number | null => {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();

  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const mins = parseInt(match12[2], 10);
    const period = match12[3].toLowerCase();
    if (hours < 1 || hours > 12 || mins < 0 || mins > 59) return null;
    if (period === 'pm' && hours !== 12) hours += 12;
    if (period === 'am' && hours === 12) hours = 0;
    return hours * 60 + mins;
  }

  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = parseInt(match24[1], 10);
    const mins = parseInt(match24[2], 10);
    if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
    return hours * 60 + mins;
  }

  return null;
};

export const formatTime12h = (timeStr: string): string => {
  const mins = parseTimeToMinutes(timeStr);
  if (mins === null) return timeStr;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
};

export const getNowMinutes = (now = new Date()): number => {
  return now.getHours() * 60 + now.getMinutes();
};

export const isWithinCollegeHours = (config: ReminderSystemConfig, now = new Date()): boolean => {
  if (!config.quietDuringCollege) return false;
  if (!config.activeDays.includes(now.getDay())) return false;

  const start = parseTimeToMinutes(config.collegeStartTime) ?? 9 * 60 + 20;
  const end = parseTimeToMinutes(config.collegeEndTime) ?? 16 * 60 + 10;
  const current = getNowMinutes(now);

  return current >= start && current < end;
};

export const isAfterCollegeWindow = (config: ReminderSystemConfig, now = new Date()): boolean => {
  if (!config.activeDays.includes(now.getDay())) return false;

  const collegeEnd = parseTimeToMinutes(config.collegeEndTime) ?? 16 * 60 + 10;
  const triggerTime = parseTimeToMinutes(config.dailyReminderTime) ?? collegeEnd;
  const effectiveStart = Math.max(collegeEnd, triggerTime);
  const current = getNowMinutes(now);

  // Active from after-college trigger until 11:30 PM
  return current >= effectiveStart && current < 23 * 60 + 30;
};

export const getPendingBriefingItems = (
  dayLogs: Record<string, DayLog>,
  reminders: KataReminder[],
  config: ReminderSystemConfig,
  dateStr = getTodayStr()
): { pendingTasks: DailyTask[]; pendingReminders: KataReminder[] } => {
  const todayTasks = Array.isArray(dayLogs[dateStr]?.tasks) ? dayLogs[dateStr].tasks! : [];
  const pendingTasks = config.includeTasks
    ? todayTasks.filter(t => !t.completed && t.remindAfterCollege !== false)
    : [];

  const priorityWeight: Record<KataReminder['priority'], number> = {
    urgent: 3,
    high: 2,
    normal: 1,
    low: 0
  };

  const pendingReminders = config.includeReminders
    ? reminders
        .filter(r => !r.completed && r.remindAfterCollege !== false)
        .sort((a, b) => {
          if (a.pinned && !b.pinned) return -1;
          if (!a.pinned && b.pinned) return 1;
          return priorityWeight[b.priority] - priorityWeight[a.priority];
        })
    : [];

  return { pendingTasks, pendingReminders };
};

export const shouldTriggerBriefingNow = (
  config: ReminderSystemConfig,
  pendingCount: number,
  now = new Date()
): boolean => {
  if (!config.enabled || pendingCount === 0) return false;
  if (isWithinCollegeHours(config, now)) return false;
  if (!isAfterCollegeWindow(config, now)) return false;

  const todayStr = getTodayStr();
  const runtime = getReminderRuntime();

  if (runtime.dismissedDate === todayStr) return false;
  if (runtime.snoozedUntil && now.getTime() < runtime.snoozedUntil) return false;

  // First alert after college today
  if (runtime.lastTriggeredDate !== todayStr) {
    return true;
  }

  // Optional follow-up repeat interval while items remain incomplete
  if (config.repeatIntervalMinutes > 0 && runtime.lastTriggeredAt) {
    const elapsedMs = now.getTime() - runtime.lastTriggeredAt;
    return elapsedMs >= config.repeatIntervalMinutes * 60_000;
  }

  return false;
};

export const markBriefingTriggered = () => {
  saveReminderRuntime({
    lastTriggeredDate: getTodayStr(),
    lastTriggeredAt: Date.now(),
    snoozedUntil: null
  });
};

export const dismissBriefingForToday = () => {
  saveReminderRuntime({
    dismissedDate: getTodayStr(),
    snoozedUntil: null
  });
};

export const snoozeBriefing = (minutes: number) => {
  saveReminderRuntime({
    lastTriggeredDate: getTodayStr(),
    lastTriggeredAt: Date.now(),
    snoozedUntil: Date.now() + minutes * 60_000
  });
};

export const getSnoozeRemainingMinutes = (): number => {
  const runtime = getReminderRuntime();
  if (!runtime.snoozedUntil) return 0;
  const diff = runtime.snoozedUntil - Date.now();
  return diff > 0 ? Math.ceil(diff / 60_000) : 0;
};

export const sendBrowserNotification = (
  title: string,
  body: string,
  tag = 'kata-after-college-reminder',
  onClick?: () => void
): boolean => {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const notification = new Notification(title, {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag,
      requireInteraction: false
    });
    notification.onclick = () => {
      try {
        window.focus();
        onClick?.();
        notification.close();
      } catch (e) {}
    };
    return true;
  } catch (e) {
    return false;
  }
};

/**
 * Exports a recurring daily .ics calendar reminder for right after college hours
 * so mobile OS Calendar/Alarm handles lock-screen notifications even when browser is closed.
 */
export const downloadAfterCollegeCalendarIcs = (config: ReminderSystemConfig) => {
  const triggerTime = config.dailyReminderTime || config.collegeEndTime || '16:10';
  const mins = parseTimeToMinutes(triggerTime) ?? (16 * 60 + 10);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');

  const endMins = Math.min(23 * 60 + 55, mins + 15);
  const endHh = String(Math.floor(endMins / 60)).padStart(2, '0');
  const endMm = String(endMins % 60).padStart(2, '0');

  const today = getTodayStr().replace(/-/g, '');
  const dayMap = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const byDay = (config.activeDays && config.activeDays.length > 0 ? config.activeDays : [0, 1, 2, 3, 4, 5, 6])
    .map(d => dayMap[d])
    .join(',');

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kata Habit Command Center//After College Reminders//EN',
    'BEGIN:VEVENT',
    `UID:kata-after-college-${Date.now()}@kata.app`,
    `DTSTAMP:${today}T${hh}${mm}00`,
    `DTSTART:${today}T${hh}${mm}00`,
    `DTEND:${today}T${endHh}${endMm}00`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
    'SUMMARY:Kata: Review After-College Tasks & Reminders',
    `DESCRIPTION:College hours (${formatTime12h(config.collegeStartTime)} - ${formatTime12h(config.collegeEndTime)}) are over. Open Kata to check off your pending tasks and active reminders!`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Kata After-College Tasks & Reminders Check-In',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'kata-after-college-daily-reminder.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
