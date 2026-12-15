import { pushToCloud, pullFromCloud, getSupabase, getCurrentAuthUser, getStoredAuthUser } from './supabase';
import { useKataStore } from '../store/useKataStore';
import { useForgeStore, sanitizeWorkout } from '../store/useForgeStore';
import { DayLog, DailyTask, Habit, KataReminder } from '../types';
import { CindySession, Exercise, WorkoutSession } from '../types/forge';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error' | 'offline';

type SyncListener = (status: SyncStatus, lastSyncTime?: string) => void;

let currentSyncStatus: SyncStatus = typeof window !== 'undefined' && getStoredAuthUser() ? 'synced' : 'idle';
let lastSyncTimestamp: string | null = null;
let lastKnownCloudUpdatedAt: string | null = null;
let hasPendingLocalChanges = false;
let lastFocusPullAt = 0;

const listeners = new Set<SyncListener>();
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let isCurrentlySyncing = false;
let isHydratingFromCloud = false;

export const getSyncStatus = () => currentSyncStatus;
export const getLastSyncTime = () => lastSyncTimestamp;
export const getIsHydrating = () => isHydratingFromCloud;

export const subscribeSyncStatus = (listener: SyncListener) => {
  listeners.add(listener);
  listener(currentSyncStatus, lastSyncTimestamp || undefined);
  return () => {
    listeners.delete(listener);
  };
};

const notifyListeners = () => {
  listeners.forEach((fn) => fn(currentSyncStatus, lastSyncTimestamp || undefined));
};

export const setSyncStatus = (status: SyncStatus) => {
  currentSyncStatus = status;
  notifyListeners();
};

// ---------- Smart Multi-Device Conflict Merge Helpers ----------

function mergeById<T extends { id: string }>(
  primary: T[] = [],
  secondary: T[] = [],
  deletedSet?: Set<string>
): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) {
    if (item?.id && !deletedSet?.has(item.id)) {
      map.set(item.id, item);
    }
  }
  for (const item of primary) {
    if (item?.id && !deletedSet?.has(item.id)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function mergeTasks(localTasks: DailyTask[] = [], cloudTasks: DailyTask[] = [], preferLocal: boolean): DailyTask[] {
  const ordered = preferLocal ? mergeById(localTasks, cloudTasks) : mergeById(cloudTasks, localTasks);
  return ordered;
}

function mergeDayLogs(
  localLogs: Record<string, DayLog> = {},
  cloudLogs: Record<string, DayLog> = {},
  preferLocalScalarFields: boolean
): Record<string, DayLog> {
  const allDates = new Set([...Object.keys(localLogs), ...Object.keys(cloudLogs)]);
  const merged: Record<string, DayLog> = {};

  for (const date of allDates) {
    const local = localLogs[date];
    const cloud = cloudLogs[date];

    if (!local && cloud) {
      merged[date] = cloud;
      continue;
    }
    if (local && !cloud) {
      merged[date] = local;
      continue;
    }
    if (!local || !cloud) continue;

    // Union completed habit IDs & sprint blocks when both devices touched the same date
    const completedHabitIds = Array.from(
      new Set([...(cloud.completedHabitIds || []), ...(local.completedHabitIds || [])])
    );
    const completedBlockIds = Array.from(
      new Set([...(cloud.completedBlockIds || []), ...(local.completedBlockIds || [])])
    );
    const tasks = mergeTasks(local.tasks || [], cloud.tasks || [], preferLocalScalarFields);

    const pickScalar = <V>(localVal: V | undefined, cloudVal: V | undefined): V | undefined =>
      preferLocalScalarFields
        ? localVal !== undefined && localVal !== ''
          ? localVal
          : cloudVal
        : cloudVal !== undefined && cloudVal !== ''
        ? cloudVal
        : localVal;

    merged[date] = {
      date,
      completedHabitIds,
      ...(completedBlockIds.length > 0 ? { completedBlockIds } : {}),
      ...(tasks.length > 0 ? { tasks } : {}),
      mood: pickScalar(local.mood, cloud.mood),
      journalNote: pickScalar(local.journalNote, cloud.journalNote),
      amountSpent: preferLocalScalarFields
        ? local.amountSpent ?? cloud.amountSpent
        : cloud.amountSpent ?? local.amountSpent,
      savingsDeposited: preferLocalScalarFields
        ? local.savingsDeposited ?? cloud.savingsDeposited
        : cloud.savingsDeposited ?? local.savingsDeposited,
    };
  }

  return merged;
}

function mergeKataSnapshots(
  localState: ReturnType<typeof useKataStore.getState>,
  cloudKata: any,
  preferLocalChanges: boolean
) {
  const cloudHabits: Habit[] = Array.isArray(cloudKata?.habits) ? cloudKata.habits : [];
  const cloudReminders: KataReminder[] = Array.isArray(cloudKata?.reminders) ? cloudKata.reminders : [];

  // If this device had no unsynced local mutations, adopt cloud habits/dayLogs directly
  // so deletions or unchecks from another device propagate cleanly without resurrection.
  const mergedHabits = preferLocalChanges
    ? mergeById(localState.habits, cloudHabits).sort((a, b) => a.order - b.order)
    : cloudHabits.length > 0
    ? cloudHabits
    : localState.habits;

  const mergedReminders = preferLocalChanges
    ? mergeById(localState.reminders, cloudReminders)
    : Array.isArray(cloudKata?.reminders)
    ? cloudReminders
    : localState.reminders;

  const mergedDayLogs = preferLocalChanges
    ? mergeDayLogs(localState.dayLogs, cloudKata?.dayLogs || {}, true)
    : { ...(localState.dayLogs || {}), ...(cloudKata?.dayLogs || {}) };

  return {
    habits: mergedHabits,
    dayLogs: mergedDayLogs,
    timetable: preferLocalChanges
      ? mergeById(localState.timetable, Array.isArray(cloudKata?.timetable) ? cloudKata.timetable : [])
      : Array.isArray(cloudKata?.timetable) && cloudKata.timetable.length > 0
      ? cloudKata.timetable
      : localState.timetable,
    badges: cloudKata?.badges || localState.badges,
    userStats: preferLocalChanges
      ? {
          ...(cloudKata?.userStats || {}),
          ...localState.userStats,
          xp: Math.max(cloudKata?.userStats?.xp || 0, localState.userStats?.xp || 0),
          level: Math.max(cloudKata?.userStats?.level || 1, localState.userStats?.level || 1),
          longestStreak: Math.max(
            cloudKata?.userStats?.longestStreak || 0,
            localState.userStats?.longestStreak || 0
          ),
        }
      : cloudKata?.userStats || localState.userStats,
    settings: {
      ...localState.settings,
      ...(cloudKata?.settings || {}),
      ...(preferLocalChanges ? localState.settings : {}),
      reminderSystem: {
        ...(localState.settings?.reminderSystem || {}),
        ...(cloudKata?.settings?.reminderSystem || {}),
        ...(preferLocalChanges ? localState.settings?.reminderSystem || {} : {}),
      },
    },
    reminders: mergedReminders,
  };
}

function mergeForgeSnapshots(
  localState: ReturnType<typeof useForgeStore.getState>,
  cloudForge: any,
  preferLocalChanges: boolean
) {
  const deletedSet = new Set<string>([
    ...(localState.deletedRecordIds || []),
    ...(Array.isArray(cloudForge?.deletedRecordIds) ? cloudForge.deletedRecordIds : []),
  ]);

  const localWorkouts: WorkoutSession[] = (localState.workouts || []).filter((w) => w?.id && !deletedSet.has(w.id));
  const cloudWorkouts: WorkoutSession[] = Array.isArray(cloudForge?.workouts)
    ? cloudForge.workouts.filter((w: any) => w?.id && !deletedSet.has(w.id)).map(sanitizeWorkout)
    : [];

  const workoutMap = new Map<string, WorkoutSession>();
  const orderedSource = preferLocalChanges
    ? [...cloudWorkouts, ...localWorkouts]
    : [...localWorkouts, ...cloudWorkouts];

  for (const w of orderedSource) {
    const existing = workoutMap.get(w.id);
    if (!existing) {
      workoutMap.set(w.id, w);
    } else {
      // Keep whichever snapshot has a completion timestamp or higher completed sets
      const existingCompletedSets = existing.exercises.reduce(
        (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
        0
      );
      const nextCompletedSets = w.exercises.reduce(
        (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
        0
      );
      if (nextCompletedSets > existingCompletedSets || (w.completedAt && !existing.completedAt)) {
        workoutMap.set(w.id, w);
      }
    }
  }

  const mergedWorkouts = Array.from(workoutMap.values()).sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );

  const mergedCindy = mergeById<CindySession>(
    preferLocalChanges ? localState.cindySessions || [] : cloudForge?.cindySessions || [],
    preferLocalChanges ? cloudForge?.cindySessions || [] : localState.cindySessions || [],
    deletedSet
  );

  const mergedCustomExercises = mergeById<Exercise>(
    preferLocalChanges ? localState.customExercises || [] : cloudForge?.customExercises || [],
    preferLocalChanges ? cloudForge?.customExercises || [] : localState.customExercises || []
  );

  return {
    deletedRecordIds: Array.from(deletedSet),
    equipment:
      Array.isArray(cloudForge?.equipment) && cloudForge.equipment.length > 0 && !preferLocalChanges
        ? cloudForge.equipment
        : localState.equipment,
    workouts: mergedWorkouts,
    cindySessions: mergedCindy,
    customExercises: mergedCustomExercises,
    settings: {
      ...localState.settings,
      ...(cloudForge?.settings || {}),
      ...(preferLocalChanges ? localState.settings : {}),
    },
    stats: {
      ...localState.stats,
      ...(cloudForge?.stats || {}),
      ...(preferLocalChanges ? localState.stats : {}),
      iron: Math.max(cloudForge?.stats?.iron || 0, localState.stats?.iron || 0),
      totalWorkouts: Math.max(0, mergedWorkouts.length),
    },
  };
}

// ---------- Sync Actions ----------

/**
 * Triggers a debounced background push to Supabase.
 * Marks local changes as pending so pre-write conflict checks know to merge cleanly.
 */
export const triggerAutoSync = (delayMs = 1800) => {
  if (typeof window === 'undefined') return;
  if (isHydratingFromCloud) return;

  hasPendingLocalChanges = true;

  const sb = getSupabase();
  if (!sb) {
    if (currentSyncStatus !== 'offline') setSyncStatus('offline');
    return;
  }

  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }

  if (delayMs === 0) {
    performBackgroundPush();
    return;
  }

  debounceTimer = setTimeout(() => {
    performBackgroundPush();
  }, delayMs);
};

/**
 * Performs pre-write cloud conflict check & merges newer remote changes before pushing to Supabase.
 */
export const performBackgroundPush = async (): Promise<boolean> => {
  if (isCurrentlySyncing || isHydratingFromCloud) return false;
  const sb = getSupabase();
  if (!sb) {
    setSyncStatus('offline');
    return false;
  }

  try {
    const user = await getCurrentAuthUser();
    if (!user) {
      setSyncStatus('idle');
      return false;
    }

    isCurrentlySyncing = true;
    setSyncStatus('syncing');

    // Pull latest snapshot first so an idle tab never blindly overwrites newer mobile edits
    const remoteRes = await pullFromCloud();
    const remoteUpdatedAt = remoteRes.data?.updated_at || null;
    const remoteIsNewer =
      Boolean(remoteUpdatedAt) &&
      (!lastKnownCloudUpdatedAt ||
        new Date(remoteUpdatedAt as string).getTime() > new Date(lastKnownCloudUpdatedAt).getTime());

    let kataState = useKataStore.getState();
    let forgeState = useForgeStore.getState();

    if (remoteIsNewer && remoteRes.data) {
      isHydratingFromCloud = true;
      try {
        if (remoteRes.data.kata_data) {
          const mergedKata = mergeKataSnapshots(kataState, remoteRes.data.kata_data, true);
          kataState.importBackupData(mergedKata, true);
          kataState = useKataStore.getState();
        }
        if (remoteRes.data.forge_data) {
          const mergedForge = mergeForgeSnapshots(forgeState, remoteRes.data.forge_data, true);
          forgeState.importCloudData(mergedForge);
          forgeState = useForgeStore.getState();
        }
      } finally {
        isHydratingFromCloud = false;
      }
    }

    const kataData = {
      habits: kataState.habits,
      dayLogs: kataState.dayLogs,
      timetable: kataState.timetable,
      badges: kataState.badges,
      userStats: kataState.userStats,
      settings: kataState.settings,
      reminders: kataState.reminders,
    };

    const deletedIds = forgeState.deletedRecordIds || [];
    const forgeData = {
      deletedRecordIds: deletedIds,
      equipment: forgeState.equipment,
      workouts: (forgeState.workouts || []).filter((w) => !deletedIds.includes(w.id)),
      cindySessions: (forgeState.cindySessions || []).filter((c) => !deletedIds.includes(c.id)),
      customExercises: forgeState.customExercises,
      stats: forgeState.stats,
      settings: forgeState.settings,
    };

    const res = await pushToCloud(kataData, forgeData);
    isCurrentlySyncing = false;

    if (res.success) {
      hasPendingLocalChanges = false;
      const nowIso = new Date().toISOString();
      lastSyncTimestamp = nowIso;
      lastKnownCloudUpdatedAt = nowIso;
      try {
        localStorage.setItem('kata_last_cloud_sync', nowIso);
      } catch (e) {}
      setSyncStatus('synced');
      return true;
    } else {
      console.warn('Background push to cloud failed:', res.error);
      setSyncStatus('error');
      return false;
    }
  } catch (err) {
    isCurrentlySyncing = false;
    console.warn('Background push error:', err);
    setSyncStatus('error');
    return false;
  }
};

/**
 * Pulls latest cloud data on startup, login, tab visibility, or window focus and merges safely.
 */
export const performInitialCloudSync = async (): Promise<boolean> => {
  if (isCurrentlySyncing) return false;
  const sb = getSupabase();
  if (!sb) {
    setSyncStatus('offline');
    return false;
  }

  try {
    const user = await getCurrentAuthUser();
    if (!user) {
      setSyncStatus('idle');
      return false;
    }

    setSyncStatus('syncing');
    const res = await pullFromCloud();

    if (res.data) {
      const cloudKata = res.data.kata_data;
      const cloudForge = res.data.forge_data;
      const localKata = useKataStore.getState();
      const localForge = useForgeStore.getState();

      const shouldKeepLocalPriority = hasPendingLocalChanges;

      isHydratingFromCloud = true;
      try {
        if (cloudKata && Array.isArray(cloudKata.habits) && cloudKata.habits.length > 0) {
          const mergedKata = mergeKataSnapshots(localKata, cloudKata, shouldKeepLocalPriority);
          localKata.importBackupData(mergedKata, true);
        } else {
          // Cloud is empty while local has data: seed cloud immediately
          isHydratingFromCloud = false;
          await performBackgroundPush();
          return true;
        }

        if (cloudForge) {
          const mergedForge = mergeForgeSnapshots(localForge, cloudForge, shouldKeepLocalPriority);
          localForge.importCloudData(mergedForge);
        }
      } finally {
        isHydratingFromCloud = false;
      }

      const nowIso = res.data.updated_at || new Date().toISOString();
      lastSyncTimestamp = nowIso;
      lastKnownCloudUpdatedAt = nowIso;
      try {
        localStorage.setItem('kata_last_cloud_sync', nowIso);
      } catch (e) {}

      // If offline local changes were merged with newer remote data, flush the merged state back
      if (shouldKeepLocalPriority) {
        await performBackgroundPush();
      } else {
        setSyncStatus('synced');
      }
      return true;
    } else {
      await performBackgroundPush();
      return true;
    }
  } catch (err) {
    console.warn('Initial cloud sync error:', err);
    setSyncStatus('error');
    return false;
  }
};

// Setup listeners if in browser
if (typeof window !== 'undefined') {
  const triggerThrottledPull = () => {
    const now = Date.now();
    if (now - lastFocusPullAt < 3000) return;
    lastFocusPullAt = now;
    performInitialCloudSync();
  };

  // Pull latest cloud state on tab visibility return & window focus before local writes
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      triggerThrottledPull();
    }
  });

  window.addEventListener('focus', () => {
    triggerThrottledPull();
  });

  // Flush pending push before closing tab
  window.addEventListener('beforeunload', () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      performBackgroundPush();
    }
  });
}
