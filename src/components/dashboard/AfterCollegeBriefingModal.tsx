import React, { useEffect } from 'react';
import { DEFAULT_REMINDER_SYSTEM, useKataStore } from '../../store/useKataStore';
import { getTodayStr } from '../../utils/dates';
import {
  dismissBriefingForToday,
  formatTime12h,
  getPendingBriefingItems,
  snoozeBriefing
} from '../../utils/reminderScheduler';
import { soundEngine } from '../../utils/sound';
import { Bell, Check, CheckCircle2, Clock, GraduationCap, Pin, Sparkles, X } from 'lucide-react';

export const AfterCollegeBriefingModal: React.FC = () => {
  const {
    showAfterCollegeBriefing,
    closeAfterCollegeBriefing,
    dayLogs,
    reminders,
    settings,
    toggleDailyTask,
    toggleReminder,
    addToast
  } = useKataStore();

  const todayStr = getTodayStr();
  const config = settings.reminderSystem || DEFAULT_REMINDER_SYSTEM;
  const { pendingTasks, pendingReminders } = getPendingBriefingItems(dayLogs, reminders, config, todayStr);
  const totalPending = pendingTasks.length + pendingReminders.length;

  useEffect(() => {
    if (!showAfterCollegeBriefing) return;
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, [showAfterCollegeBriefing]);

  if (!showAfterCollegeBriefing) return null;

  const handleDismissToday = () => {
    dismissBriefingForToday();
    closeAfterCollegeBriefing();
    addToast('Briefing Acknowledged', 'No more after-college alerts today.', 'info');
  };

  const handleSnooze = (minutes: number) => {
    snoozeBriefing(minutes);
    closeAfterCollegeBriefing();
    addToast('Reminders Snoozed', `We will remind you again in ${minutes} minutes.`, 'info');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto"
      onClick={closeAfterCollegeBriefing}
    >
      <div
        className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-[#111622] border-2 border-amber-500/40 shadow-[0_0_50px_rgba(245,158,11,0.22)] overflow-hidden my-auto max-h-[90vh] flex flex-col text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Strip */}
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-orange-400 to-cyan-400 shrink-0" />

        {/* Header */}
        <div className="p-4 sm:p-6 pb-3 border-b border-slate-200 dark:border-white/10 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 shrink-0">
              <Bell className="w-5 h-5 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                  After-College Briefing
                </span>
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <GraduationCap className="w-3 h-3" />
                  Ended {formatTime12h(config.collegeEndTime)}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-display font-black text-slate-900 dark:text-white mt-1">
                {totalPending > 0
                  ? `${totalPending} Pending Item${totalPending === 1 ? '' : 's'} Waiting`
                  : 'All Tasks & Reminders Cleared!'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                College hours ({formatTime12h(config.collegeStartTime)} – {formatTime12h(config.collegeEndTime)}) are done. Check items off right here.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAfterCollegeBriefing}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition shrink-0 cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {totalPending === 0 ? (
            <div className="py-8 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-300 dark:border-emerald-500/30 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="text-sm font-display font-bold text-emerald-900 dark:text-emerald-300">
                Clean slate! Everything for today is completed.
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Enjoy the rest of your evening.
              </p>
            </div>
          ) : (
            <>
              {/* Active Reminders */}
              {pendingReminders.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    <span>Active Reminders ({pendingReminders.length})</span>
                  </div>
                  <div className="space-y-2">
                    {pendingReminders.map(rem => (
                      <button
                        key={rem.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playCheckmark();
                          toggleReminder(rem.id);
                        }}
                        className="w-full text-left p-3 rounded-2xl bg-slate-50 hover:bg-amber-50/70 dark:bg-black/35 dark:hover:bg-amber-500/10 border border-slate-200 dark:border-white/10 transition flex items-center gap-3 cursor-pointer group"
                      >
                        <div className="w-5 h-5 rounded-lg border border-slate-300 dark:border-white/25 group-hover:border-amber-400 flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 text-transparent group-hover:text-amber-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {rem.pinned && <Pin className="w-3 h-3 text-amber-500 shrink-0" />}
                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {rem.title}
                            </span>
                            {rem.priority === 'urgent' && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-600 dark:text-rose-300 text-[9px] font-mono font-bold uppercase">
                                URGENT
                              </span>
                            )}
                            {rem.priority === 'high' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9px] font-mono font-bold uppercase">
                                HIGH
                              </span>
                            )}
                          </div>
                          {(rem.dueDate || rem.dueTime) && (
                            <div className="flex items-center gap-1 text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                              <Clock className="w-3 h-3" />
                              <span>{rem.dueDate || 'Today'}</span>
                              {rem.dueTime && <span>• {rem.dueTime}</span>}
                            </div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Pending Today's Tasks */}
              {pendingTasks.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                    <span>Today&apos;s Tasks ({pendingTasks.length})</span>
                  </div>
                  <div className="space-y-2">
                    {pendingTasks.map(task => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playCheckmark();
                          toggleDailyTask(todayStr, task.id);
                        }}
                        className="w-full text-left p-3 rounded-2xl bg-slate-50 hover:bg-cyan-50/70 dark:bg-black/35 dark:hover:bg-cyan-500/10 border border-slate-200 dark:border-white/10 transition flex items-center gap-3 cursor-pointer group"
                      >
                        <div className="w-5 h-5 rounded-lg border border-slate-300 dark:border-white/25 group-hover:border-cyan-400 flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 text-transparent group-hover:text-cyan-400" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate block">
                            {task.text}
                          </span>
                          {task.dueTime && (
                            <div className="flex items-center gap-1 text-[11px] font-mono text-cyan-700 dark:text-cyan-400 mt-0.5">
                              <Clock className="w-3 h-3" />
                              <span>{task.dueTime}</span>
                            </div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {totalPending > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handleSnooze(30)}
                  className="px-3 py-2 rounded-xl bg-slate-200/80 hover:bg-slate-300 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-mono font-semibold transition cursor-pointer"
                >
                  Snooze 30m
                </button>
                <button
                  type="button"
                  onClick={() => handleSnooze(60)}
                  className="px-3 py-2 rounded-xl bg-slate-200/80 hover:bg-slate-300 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 text-xs font-mono font-semibold transition cursor-pointer"
                >
                  Snooze 1h
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleDismissToday}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-400 hover:from-amber-400 text-slate-950 font-display font-bold text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 transition cursor-pointer flex items-center gap-1.5 ml-auto"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{totalPending === 0 ? 'Done' : 'Got It Today'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
