import React, { useState, useEffect } from 'react';
import { DEFAULT_REMINDER_SYSTEM, useKataStore } from '../../store/useKataStore';
import { KataReminder } from '../../types';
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
import { Bell, BellRing, Plus, Check, Trash2, Edit2, X, Pin, Clock, AlertCircle, Sparkles, GraduationCap, CalendarPlus, Sliders } from 'lucide-react';

export const RemindersCard: React.FC = () => {
  const {
    reminders,
    dayLogs,
    settings,
    updateSettings,
    updateReminderSystem,
    openAfterCollegeBriefing,
    addToast,
    addReminder,
    toggleReminder,
    deleteReminder,
    editReminder,
    togglePinReminder,
    clearCompletedReminders
  } = useKataStore();

  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState<string>('Today');
  const [dueTime, setDueTime] = useState<string>('');
  const [priority, setPriority] = useState<KataReminder['priority']>('normal');
  const [isPinned, setIsPinned] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showScheduleConfig, setShowScheduleConfig] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNowTick(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const remConfig = settings.reminderSystem || DEFAULT_REMINDER_SYSTEM;
  const inCollegeHours = isWithinCollegeHours(remConfig, nowTick);
  const afterCollegeNow = isAfterCollegeWindow(remConfig, nowTick);
  const snoozeMinsLeft = getSnoozeRemainingMinutes();
  const { pendingTasks, pendingReminders } = getPendingBriefingItems(dayLogs, reminders, remConfig, getTodayStr());
  const totalPendingForBriefing = pendingTasks.length + pendingReminders.length;

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      addToast('Not Supported', 'This browser does not support OS notifications.', 'badge');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      updateSettings({ notificationsEnabled: true });
      sendBrowserNotification(
        'Kata After-College Alerts Enabled',
        `You will be reminded daily after ${formatTime12h(remConfig.collegeEndTime)} for tasks & reminders.`
      );
      addToast('Alerts Enabled', `Daily check-in set for ${formatTime12h(remConfig.dailyReminderTime)}`, 'success');
    } else {
      addToast('Permission Needed', 'Allow notifications in browser settings for phone/desktop popups.', 'badge');
    }
  };

  const handleTestBriefing = () => {
    soundEngine.playReminderChime();
    if (notifPermission === 'granted' && settings.notificationsEnabled) {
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

  const [filter, setFilter] = useState<'all' | 'active' | 'pinned' | 'completed'>('active');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const activeReminders = reminders.filter(r => !r.completed);
  const completedReminders = reminders.filter(r => r.completed);
  const pinnedReminders = reminders.filter(r => r.pinned && !r.completed);

  const filteredReminders = reminders
    .filter(r => {
      if (filter === 'active') return !r.completed;
      if (filter === 'pinned') return r.pinned && !r.completed;
      if (filter === 'completed') return r.completed;
      return true;
    })
    .sort((a, b) => {
      // Pinned items first
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      // High/Urgent priority first
      const priorityWeight: Record<KataReminder['priority'], number> = {
        urgent: 3,
        high: 2,
        normal: 1,
        low: 0
      };
      if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
        return priorityWeight[b.priority] - priorityWeight[a.priority];
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addReminder({
      title: title.trim(),
      dueDate: dueDate.trim() || undefined,
      dueTime: dueTime.trim() || undefined,
      priority,
      pinned: isPinned,
      category: 'general'
    });

    setTitle('');
    setDueTime('');
    setPriority('normal');
    setIsPinned(false);
    setShowAdvanced(false);
  };

  const handleStartEdit = (reminder: KataReminder) => {
    setEditingId(reminder.id);
    setEditingTitle(reminder.title);
  };

  const handleSaveEdit = (id: string) => {
    if (editingTitle.trim()) {
      editReminder(id, { title: editingTitle.trim() });
    }
    setEditingId(null);
  };

  return (
    <div className="rounded-3xl glass-card p-4 sm:p-5 md:p-6 border border-white/10 shadow-xl space-y-4 relative overflow-hidden flex flex-col justify-between">
      {/* Background Japanese Watermark with Ambient Glow */}
      <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
        <div className="absolute -right-6 -bottom-8 text-9xl font-display font-black text-slate-900/[0.045] dark:text-white/[0.035] select-none leading-none">
          備忘
        </div>
        {/* Ambient subtle light glow behind kanji */}
        <div className="absolute -right-8 -bottom-8 w-40 h-40 rounded-full bg-amber-500/20 dark:bg-amber-400/15 blur-3xl pointer-events-none" />
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-400 shrink-0 shadow-[0_0_15px_rgba(245,158,11,0.15)]">
            <Bell className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg md:text-xl font-display font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              <span>Reminders</span>
              <span className="hidden sm:inline text-xs font-mono text-amber-600 dark:text-amber-400 font-normal">備忘録</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Active alerts, upcoming deadlines & critical notices
            </p>
          </div>
        </div>

        {/* Counter Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-mono text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 animate-pulse" />
            <span>{activeReminders.length} Active</span>
          </span>
        </div>
      </div>

      {/* After-College Daily Reminder System Strip */}
      <div className="rounded-2xl bg-slate-100/90 dark:bg-black/35 border border-slate-200 dark:border-white/10 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className={`p-1.5 rounded-xl shrink-0 ${
              !remConfig.enabled
                ? 'bg-slate-200 dark:bg-white/5 text-slate-500'
                : inCollegeHours
                ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400'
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
                    ? `After-College Alerts Active`
                    : `Next Alert After ${formatTime12h(remConfig.collegeEndTime)}`}
                </span>
              </div>
              <p className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                {!remConfig.enabled
                  ? 'Turn on to auto-remind tasks & reminders daily'
                  : inCollegeHours
                  ? `Queued for ${formatTime12h(remConfig.dailyReminderTime)} (${totalPendingForBriefing} pending)`
                  : `Daily at ${formatTime12h(remConfig.dailyReminderTime)}${remConfig.repeatIntervalMinutes > 0 ? ` • Repeats every ${remConfig.repeatIntervalMinutes}m` : ''}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {notifPermission !== 'granted' && (
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="px-2.5 py-1 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] transition cursor-pointer shadow-sm"
              >
                Enable Alerts
              </button>
            )}
            <button
              type="button"
              onClick={handleTestBriefing}
              className="px-2.5 py-1 rounded-xl bg-white dark:bg-white/5 hover:bg-amber-50 dark:hover:bg-amber-500/15 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-amber-300 text-[11px] font-semibold transition cursor-pointer"
              title="Open after-college check-in & preview notification"
            >
              Check-In ({totalPendingForBriefing})
            </button>
            <button
              type="button"
              onClick={() => setShowScheduleConfig(!showScheduleConfig)}
              className={`p-1.5 rounded-xl border transition cursor-pointer ${
                showScheduleConfig
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-700 dark:text-amber-300'
                  : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Configure college hours & reminder schedule"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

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
                className="w-4 h-4 accent-amber-500 cursor-pointer"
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

            {/* Active Days & Phone Calendar Export */}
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
                          ? 'bg-amber-500 text-slate-950'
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

      {/* Quick Add Form */}
      <form onSubmit={handleAdd} className="space-y-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a reminder..."
            className="flex-1 min-w-0 py-2.5 px-3.5 sm:px-4 rounded-2xl bg-slate-100 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/50 transition font-sans"
          />
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`p-2.5 rounded-2xl border transition text-xs font-medium cursor-pointer shrink-0 ${
              showAdvanced || priority !== 'normal' || isPinned || dueTime
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300'
                : 'bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
            title="Toggle Due Time & Priority options"
          >
            <Clock className="w-4 h-4" />
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="px-3 sm:px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-400 hover:from-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5 shrink-0 shadow-md shadow-amber-500/20 active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add</span>
          </button>
        </div>

        {/* Optional Options Drawer (Due date, time, priority, pin) */}
        {showAdvanced && (
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10 space-y-2.5 animate-fade-in text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400 text-[11px] font-mono">Due:</span>
              {['Today', 'Tomorrow', 'This Week'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDueDate(d)}
                  className={`px-2 py-1 rounded-lg transition font-mono text-[11px] ${
                    dueDate === d
                      ? 'bg-amber-500/20 border border-amber-400/40 text-amber-300'
                      : 'bg-white/5 text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {d}
                </button>
              ))}

              <input
                type="text"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                placeholder="Time (e.g. 6:00 PM)"
                className="py-1 px-2 rounded-lg bg-black/60 border border-white/10 text-white text-[11px] font-mono w-28 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 text-[11px] font-mono">Priority:</span>
                {(['normal', 'high', 'urgent'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`px-2 py-0.5 rounded-lg uppercase tracking-wider text-[10px] font-bold transition ${
                      priority === p
                        ? p === 'urgent'
                          ? 'bg-rose-500/30 border border-rose-400 text-rose-300'
                          : p === 'high'
                          ? 'bg-amber-500/30 border border-amber-400 text-amber-300'
                          : 'bg-cyan-500/20 border border-cyan-400 text-cyan-300'
                        : 'bg-white/5 text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setIsPinned(!isPinned)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] transition ${
                  isPinned
                    ? 'bg-amber-500/20 border border-amber-400/50 text-amber-300'
                    : 'bg-white/5 text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                <Pin className="w-3 h-3" />
                <span>{isPinned ? 'Pinned to top' : 'Pin to top'}</span>
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Filter Tabs & Clear Done */}
      {reminders.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-xl border border-slate-200 dark:border-white/5">
            <button
              type="button"
              onClick={() => setFilter('active')}
              className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                filter === 'active'
                  ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Active ({activeReminders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('pinned')}
              className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                filter === 'pinned'
                  ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-400/30 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Pinned ({pinnedReminders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('completed')}
              className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                filter === 'completed'
                  ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-400/30 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Done ({completedReminders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                filter === 'all'
                  ? 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-900 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-400/30 font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({reminders.length})
            </button>
          </div>

          {completedReminders.length > 0 && (
            <button
              type="button"
              onClick={clearCompletedReminders}
              className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
            >
              Clear done ({completedReminders.length})
            </button>
          )}
        </div>
      )}

      {/* Reminders List */}
      <div className="space-y-2 pt-1 flex-1">
        {filteredReminders.length > 0 ? (
          filteredReminders.map((reminder) => {
            const isEditing = editingId === reminder.id;

            return (
              <div
                key={reminder.id}
                className={`p-3 md:p-3.5 rounded-2xl border transition-all duration-200 flex items-center justify-between gap-3 group ${
                  reminder.completed
                    ? 'bg-emerald-50 dark:bg-emerald-950/15 border-emerald-300 dark:border-emerald-500/20 opacity-75'
                    : reminder.pinned
                    ? 'bg-amber-50/40 dark:bg-amber-950/20 border-l-4 border-l-amber-500 border-amber-300/60 dark:border-amber-500/30 shadow-sm'
                    : reminder.priority === 'urgent'
                    ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-300/80 dark:border-rose-500/30'
                    : 'bg-slate-50 dark:bg-black/30 border-slate-200 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/15'
                }`}
              >
                {/* Left: Checkbox & Content */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleReminder(reminder.id)}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                      reminder.completed
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400 border-emerald-400 text-slate-950 shadow-sm'
                        : reminder.priority === 'urgent'
                        ? 'border-rose-400/60 hover:border-rose-500 bg-rose-50 dark:bg-rose-500/10 text-transparent'
                        : 'border-slate-300 dark:border-white/20 hover:border-amber-500 dark:hover:border-amber-400 bg-white dark:bg-white/5 text-transparent'
                    }`}
                    title={reminder.completed ? "Mark as active" : "Mark as completed"}
                  >
                    <Check className={`w-3.5 h-3.5 stroke-[3] ${reminder.completed ? 'block' : 'opacity-0'}`} />
                  </button>

                  {isEditing ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveEdit(reminder.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 py-1 px-2.5 rounded-lg bg-slate-100 dark:bg-black/60 border border-amber-500 dark:border-amber-400 text-slate-900 dark:text-white text-sm focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(reminder.id)}
                        className="p-1 rounded-lg bg-amber-500/20 text-amber-800 dark:text-amber-300 hover:bg-amber-500/30"
                        title="Save"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {reminder.pinned && (
                          <span className="p-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0" title="Pinned reminder">
                            <Pin className="w-3 h-3 fill-current" />
                          </span>
                        )}

                        <span
                          onClick={() => toggleReminder(reminder.id)}
                          className={`text-sm cursor-pointer select-none font-medium truncate ${
                            reminder.completed
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-800 hover:text-amber-600 dark:text-slate-100 dark:hover:text-amber-200'
                          }`}
                        >
                          {reminder.title}
                        </span>

                        {/* Priority Badge */}
                        {reminder.priority === 'urgent' && !reminder.completed && (
                          <span className="px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 text-rose-950 dark:text-rose-200 font-mono text-[9px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-rose-400 animate-ping" />
                            URGENT
                          </span>
                        )}
                        {reminder.priority === 'high' && !reminder.completed && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-500/40 text-amber-950 dark:text-amber-200 font-mono text-[9px] font-black uppercase tracking-wider shrink-0">
                            HIGH
                          </span>
                        )}
                      </div>

                      {/* Due info */}
                      {(reminder.dueDate || reminder.dueTime) && (
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>{reminder.dueDate || 'Today'}</span>
                          {reminder.dueTime && <span>• {reminder.dueTime}</span>}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right: Actions */}
                {!isEditing && (
                  <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePinReminder(reminder.id)}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        reminder.pinned
                          ? 'text-amber-400 hover:bg-amber-500/20'
                          : 'text-slate-500 hover:text-slate-300 hover:bg-white/10'
                      }`}
                      title={reminder.pinned ? "Unpin reminder" : "Pin reminder to top"}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(reminder)}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-slate-500 hover:text-amber-300 transition cursor-pointer"
                      title="Edit reminder"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteReminder(reminder.id)}
                      className="p-1.5 rounded-lg hover:bg-white/10 text-slate-500 hover:text-rose-400 transition cursor-pointer"
                      title="Delete reminder"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          /* Empty State */
          <div className="py-6 px-4 rounded-2xl bg-white/[0.02] border border-dashed border-white/10 text-center space-y-1.5">
            <div className="w-9 h-9 mx-auto rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <p className="text-xs text-slate-300 font-medium">
              {reminders.length === 0
                ? "No reminders set yet."
                : filter === 'active'
                ? "No active reminders. Everything is conquered! ⚡"
                : "No matching reminders found."}
            </p>
            {reminders.length === 0 && (
              <p className="text-[11px] text-slate-500">
                Add anything important you don't want to forget above!
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
