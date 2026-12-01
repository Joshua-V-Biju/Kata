import React, { useState } from 'react';
import { useForgeStore } from '../../../store/useForgeStore';
import { WorkoutSession, CindySession } from '../../../types/forge';
import { WorkoutDetailModal } from '../logger/WorkoutDetailModal';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flame,
  Dumbbell,
  Clock,
  Zap,
  TrendingUp,
  CheckCircle2,
  Trophy,
  Activity,
  Plus,
  Trash2
} from 'lucide-react';

export const ForgeWorkoutTrackerView: React.FC = () => {
  const { workouts, cindySessions, startWorkout, deleteWorkout, deleteCindySession, deletedRecordIds } = useForgeStore();

  // Track active month and year (defaults dynamically to current month)
  const [activeDate, setActiveDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(() => new Date().getDate());
  const [inspectWorkout, setInspectWorkout] = useState<WorkoutSession | null>(null);

  const year = activeDate.getFullYear();
  const month = activeDate.getMonth(); // 0-indexed (9 = October)
  const monthName = activeDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  // Compute days in active month
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  const daysArray = Array.from({ length: totalDaysInMonth }, (_, i) => i + 1);

  const stepMonth = (direction: -1 | 1) => {
    setActiveDate(new Date(year, month + direction, 1));
  };

  // Group workouts by day of this month
  const monthWorkoutsByDay: Record<number, WorkoutSession[]> = {};
  const monthCindyByDay: Record<number, CindySession[]> = {};

  const cleanWorkouts = (workouts || []).filter(w => w && w.id && !(deletedRecordIds || []).includes(w.id));
  const cleanCindy = (cindySessions || []).filter(c => c && c.id && !(deletedRecordIds || []).includes(c.id));

  cleanWorkouts.forEach(w => {
    const d = new Date(w.startedAt);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const dayNum = d.getDate();
      if (!monthWorkoutsByDay[dayNum]) monthWorkoutsByDay[dayNum] = [];
      monthWorkoutsByDay[dayNum].push(w);
    }
  });

  cleanCindy.forEach(c => {
    const d = new Date(c.date);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const dayNum = d.getDate();
      if (!monthCindyByDay[dayNum]) monthCindyByDay[dayNum] = [];
      monthCindyByDay[dayNum].push(c);
    }
  });

  // Compute monthly stats
  let totalWorkoutsThisMonth = 0;
  let totalVolumeThisMonth = 0;
  let totalDurationSecondsThisMonth = 0;
  let totalIronThisMonth = 0;

  daysArray.forEach(day => {
    const dayW = monthWorkoutsByDay[day] || [];
    const dayC = monthCindyByDay[day] || [];
    if (dayW.length > 0 || dayC.length > 0) {
      totalWorkoutsThisMonth += dayW.length + dayC.length;
    }
    dayW.forEach(w => {
      totalVolumeThisMonth += (w.totalVolumeKg || 0);
      totalDurationSecondsThisMonth += (w.durationSeconds || 0);
      totalIronThisMonth += (w.ironEarned || 0);
    });
    dayC.forEach(c => {
      totalDurationSecondsThisMonth += (c.durationSeconds || 0);
      totalVolumeThisMonth += ((c.totalReps || 0) * 20); // Simulated volume estimate
      totalIronThisMonth += 150;
    });
  });

  const monthlyGoal = 16; // 4 workouts / week target
  const consistencyPct = Math.min(100, Math.round((totalWorkoutsThisMonth / monthlyGoal) * 100));
  const activeHours = Math.floor(totalDurationSecondsThisMonth / 3600);
  const activeMins = Math.floor((totalDurationSecondsThisMonth % 3600) / 60);

  // Selected day data
  const selectedDayWorkouts = monthWorkoutsByDay[selectedDayNumber] || [];
  const selectedDayCindy = monthCindyByDay[selectedDayNumber] || [];
  const selectedDateObj = new Date(year, month, selectedDayNumber);
  const selectedDateLabel = selectedDateObj.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  });

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      
      {/* Month Navigation & Telemetry Header */}
      <div className="p-4 sm:p-6 rounded-3xl bg-[#171a22] border border-white/5 space-y-4 sm:space-y-5">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono text-orange-400 font-bold uppercase tracking-wider block">
              FORGE MONTHLY TRACKER <span className="hidden sm:inline">• 月間鍛錬記録</span>
            </span>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-100 flex items-center gap-3">
              <span>{monthName}</span>
            </h1>
          </div>

          {/* Month Switcher */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/30 border border-white/5 self-start sm:self-center">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 sm:px-3 text-xs font-mono font-bold text-slate-300">
              {monthName}
            </span>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Telemetry Metrics Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3 font-mono">
          
          <div className="p-3 sm:p-4 rounded-2xl bg-[#13151b] border border-white/5 space-y-1">
            <div className="flex justify-between items-center text-[10px] text-slate-400 uppercase tracking-wider">
              <span>Consistency</span>
              <span className="text-orange-400 font-bold">{consistencyPct}%</span>
            </div>
            <div className="text-lg sm:text-2xl font-bold text-slate-100">
              {totalWorkoutsThisMonth} <span className="text-[11px] sm:text-xs text-slate-400 font-normal">/ {monthlyGoal}</span>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-[#13151b] border border-white/5 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
              Volume Moved
            </span>
            <div className="text-lg sm:text-2xl font-bold text-amber-400">
              {totalVolumeThisMonth.toLocaleString()} <span className="text-[11px] sm:text-xs font-normal text-slate-400">kg</span>
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-[#13151b] border border-white/5 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
              Active Time
            </span>
            <div className="text-lg sm:text-2xl font-bold text-slate-100">
              {activeHours}h {activeMins}m
            </div>
          </div>

          <div className="p-3 sm:p-4 rounded-2xl bg-[#13151b] border border-white/5 space-y-1">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
              Iron Mined
            </span>
            <div className="text-lg sm:text-2xl font-bold text-emerald-400">
              +{totalIronThisMonth} <span className="text-[11px] sm:text-xs font-normal text-slate-400">Iron</span>
            </div>
          </div>

        </div>

      </div>

      {/* Main Interactive Grid & Day Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        
        {/* Monthly Calendar Grid (8 cols) */}
        <div className="lg:col-span-8 p-3.5 sm:p-6 rounded-3xl bg-[#171a22] border border-white/5 space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-display font-bold text-slate-200 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-orange-400" />
              <span>Month Grid ({totalDaysInMonth} Days)</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              Tap a day to inspect
            </span>
          </div>

          {/* Days Grid: 7 columns (Mon-Sun) */}
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(w => (
              <div key={w} className="text-center text-[10px] font-mono text-slate-400 uppercase py-1">
                <span className="hidden sm:inline">{w}</span>
                <span className="sm:hidden">{w.slice(0, 1)}</span>
              </div>
            ))}

            {daysArray.map(dayNum => {
              const dayWorkouts = monthWorkoutsByDay[dayNum] || [];
              const dayCindy = monthCindyByDay[dayNum] || [];
              const hasTrained = dayWorkouts.length > 0 || dayCindy.length > 0;
              const isSelected = selectedDayNumber === dayNum;

              // Total volume on this day
              let dayVol = 0;
              dayWorkouts.forEach(w => { dayVol += (w.totalVolumeKg || 0); });
              dayCindy.forEach(c => { dayVol += ((c.totalReps || 0) * 20); });

              return (
                <button
                  key={dayNum}
                  type="button"
                  onClick={() => setSelectedDayNumber(dayNum)}
                  className={`min-h-[48px] sm:min-h-[80px] p-1 sm:p-2 rounded-xl sm:rounded-2xl border transition-all text-left flex flex-col justify-between cursor-pointer overflow-hidden ${
                    isSelected
                      ? 'bg-orange-500/15 border-orange-500/50 shadow-md ring-1 ring-orange-500/30'
                      : hasTrained
                      ? 'bg-[#14161d] border-orange-500/20 hover:border-orange-500/40'
                      : 'bg-[#13151b]/60 border-white/5 hover:border-white/10 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-[11px] sm:text-xs font-mono font-bold ${
                      isSelected ? 'text-orange-400' : hasTrained ? 'text-slate-200' : 'text-slate-400'
                    }`}>
                      {dayNum}
                    </span>

                    {hasTrained && (
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-orange-400 shadow-[0_0_6px_rgba(249,115,22,0.6)] shrink-0" />
                    )}
                  </div>

                  {hasTrained ? (
                    <div className="space-y-0.5 min-w-0">
                      <span className="hidden sm:block text-[10px] font-mono font-bold text-orange-400 truncate">
                        {dayWorkouts[0]?.name.split(' ')[0] || (dayCindy.length > 0 ? 'Cindy' : 'Workout')}
                      </span>
                      <span className="text-[9px] font-mono text-amber-400/90 sm:text-slate-400 block truncate">
                        {dayVol > 0 ? `${dayVol >= 1000 ? `${(dayVol / 1000).toFixed(1)}t` : `${dayVol}kg`}` : 'Done'}
                      </span>
                    </div>
                  ) : (
                    <span className="hidden sm:block text-[10px] font-mono text-slate-400">
                      Rest
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono text-slate-400 pt-2 border-t border-white/5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-400" />
              <span>Trained Day</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <span>Active Recovery / Rest</span>
            </div>
          </div>
        </div>

        {/* Selected Day Inspector Panel (4 cols) */}
        <div className="lg:col-span-4 p-4 sm:p-6 rounded-3xl bg-[#171a22] border border-white/5 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block font-bold">
                DAY INSPECTOR
              </span>
              <h3 className="text-lg font-display font-bold text-slate-100">
                {selectedDateLabel}
              </h3>
            </div>

            {selectedDayWorkouts.length === 0 && selectedDayCindy.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#13151b] border border-dashed border-white/10 text-center space-y-3">
                <Clock className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-xs font-mono text-slate-300 font-bold">
                  Rest &amp; Muscular Adaptation Day
                </div>
                <p className="text-[11px] font-mono text-slate-400 leading-relaxed">
                  No workout recorded on this date. Tissues repair and synthesize new myofibrils during recovery days.
                </p>
                <button
                  type="button"
                  onClick={() => startWorkout(undefined, `Session on ${selectedDateLabel}`)}
                  className="px-3.5 py-2 rounded-xl bg-orange-600/20 hover:bg-orange-600 hover:text-slate-950 text-orange-400 text-xs font-mono font-bold transition flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Workout Here</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Standard Workouts */}
                {selectedDayWorkouts.map(w => (
                  <div
                    key={w.id}
                    onClick={() => setInspectWorkout(w)}
                    className="p-4 rounded-2xl bg-[#13151b] border border-white/5 hover:border-orange-500/30 transition cursor-pointer space-y-2 group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Dumbbell className="w-4 h-4 text-orange-400" />
                        <h4 className="text-sm font-display font-bold text-slate-200 group-hover:text-orange-400 transition-colors">
                          {w.name}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-slate-400">
                          {Math.floor((w.durationSeconds || 0) / 60)} mins
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Delete "${w.name}" workout record?`)) {
                              deleteWorkout(w.id);
                              if (inspectWorkout?.id === w.id) {
                                setInspectWorkout(null);
                              }
                            }
                          }}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                          title="Delete workout record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                      <span>{(w.exercises || []).length} Exercises</span>
                      <span className="text-amber-400 font-bold">{(w.totalVolumeKg || 0).toLocaleString()} kg</span>
                      <span className="text-emerald-400 font-bold">+{(w.ironEarned || 0)} Iron</span>
                    </div>

                    <span className="text-[11px] font-mono text-orange-400 block pt-1">
                      Tap to view set breakdown &rarr;
                    </span>
                  </div>
                ))}

                {/* Cindy WOD Sessions */}
                {selectedDayCindy.map(c => (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl bg-[#13151b] border border-orange-500/20 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
                        <h4 className="text-sm font-display font-bold text-slate-200">
                          The Cindy Protocol (20m AMRAP)
                        </h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono text-amber-400 font-bold">
                          {c.rounds || 0} Rds + {c.partialReps || 0} Reps
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm('Delete this Cindy benchmark record?')) {
                              deleteCindySession(c.id);
                            }
                          }}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 transition cursor-pointer"
                          title="Delete Cindy record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                      <span>{c.totalReps || 0} Total Reps</span>
                      <span>5 Pull • 10 Push • 15 Squat</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

          </div>

          <div className="pt-4 border-t border-white/5">
            <span className="text-[11px] font-mono text-slate-400 block text-center">
              Consistency is the single biggest predictor of muscular hypertrophy.
            </span>
          </div>

        </div>

      </div>

      {/* Full Workout Set Inspector Modal */}
      <WorkoutDetailModal
        workout={inspectWorkout}
        isOpen={Boolean(inspectWorkout)}
        onClose={() => setInspectWorkout(null)}
        onDelete={(id) => {
          deleteWorkout(id);
          setInspectWorkout(null);
        }}
      />

    </div>
  );
};
