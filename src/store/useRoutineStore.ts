import { useEffect, useState } from 'react';
import type {
  AppState,
  ClosedCycle,
  DayChange,
  DayLog,
  DietCategory,
  DietItem,
  DietPlan,
  FoodShoppingItem,
  FootballMatch,
  Holiday,
  MealSelection,
  MealSlot,
  MeasurementEntry,
  Supplement,
  WeeklyWorkSchedule,
  WorkLog,
  WorkScheduleRange,
} from '../types';
import { INITIAL_STATE } from '../data/initialData';
import { addDaysIso, getTodayIso } from '../engine/jalali';
import { syncLocalNotifications } from '../engine/notifications';

const STORAGE_KEY = 'barnameh_state_v2';

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('alireza_routine_state_v2');
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed.version !== 2) return INITIAL_STATE;
    const merged: AppState = {
      ...INITIAL_STATE,
      ...parsed,
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings ?? {}),
        enabledModules: {
          ...INITIAL_STATE.settings.enabledModules,
          ...(parsed.settings?.enabledModules ?? {}),
        },
      },
      dietPlan: parsed.dietPlan !== undefined ? parsed.dietPlan : INITIAL_STATE.dietPlan,
      pendingDietPlan: parsed.pendingDietPlan ?? null,
      archivedDietPlans: parsed.archivedDietPlans ?? [],
      weeklyWorkPlans: parsed.weeklyWorkPlans ?? {},
      workScheduleRanges: parsed.workScheduleRanges ?? [],
      closedCycles: parsed.closedCycles ?? {},
    };
    // Auto-activate pendingDietPlan once its effectiveFrom date arrives
    const today = getTodayIso();
    if (merged.pendingDietPlan?.effectiveFrom && today >= merged.pendingDietPlan.effectiveFrom) {
      const archived = merged.dietPlan
        ? [{ ...merged.dietPlan, archivedAt: today }, ...merged.archivedDietPlans]
        : merged.archivedDietPlans;
      merged.dietPlan = merged.pendingDietPlan;
      merged.pendingDietPlan = null;
      merged.archivedDietPlans = archived;
    }
    return merged;
  } catch {
    return INITIAL_STATE;
  }
}

function makeEmptyDayLog(date: string): DayLog {
  return {
    date,
    completedTaskIds: [],
    waterLiters: 0,
    metroWalkFast: null,
    exerciseDone: false,
    bookDone: false,
    podcastDone: false,
    takenDoses: [],
    changes: [],
  };
}

export function useRoutineStore() {
  const [state, setState] = useState<AppState>(loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
    void syncLocalNotifications(state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    const lang = state.settings.language ?? 'fa';
    root.setAttribute('data-theme', state.settings.colorTheme || 'ocean');
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark =
        state.settings.themeMode === 'dark' ||
        (state.settings.themeMode === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
      // Sync browser/PWA status bar color with active theme surface
      const meta = document.getElementById('meta-theme-color');
      if (meta) {
        const bg = getComputedStyle(root).getPropertyValue('--surface-page').trim();
        meta.setAttribute('content', bg || (dark ? '#08101E' : '#F2F7FC'));
      }
      document.title = lang === 'en' ? 'Barnameh — Daily Routine' : 'Barnameh — روتین روزانه';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [state.settings.themeMode, state.settings.colorTheme, state.settings.language]);

  const getLog = (prev: AppState, date: string): DayLog => prev.dayLogs[date] ?? makeEmptyDayLog(date);

  const updateDayLog = (date: string, updater: (log: DayLog) => DayLog) => {
    setState((prev) => ({
      ...prev,
      dayLogs: { ...prev.dayLogs, [date]: updater(getLog(prev, date)) },
    }));
  };

  const toggleTask = (date: string, taskId: string) => {
    updateDayLog(date, (log) => {
      const exists = log.completedTaskIds.includes(taskId);
      return {
        ...log,
        completedTaskIds: exists
          ? log.completedTaskIds.filter((id) => id !== taskId)
          : [...log.completedTaskIds, taskId],
      };
    });
  };

  const adjustWater = (date: string, delta: number) => {
    updateDayLog(date, (log) => ({
      ...log,
      waterLiters: Math.max(0, Math.min(4, Math.round((log.waterLiters + delta) * 100) / 100)),
    }));
  };

  const toggleDose = (date: string, supId: string, slot: MealSlot) => {
    const key = `${supId}:${slot}`;
    setState((prev) => {
      const log = getLog(prev, date);
      const taken = log.takenDoses.includes(key);
      const nextDoses = taken ? log.takenDoses.filter((k) => k !== key) : [...log.takenDoses, key];
      const delta = taken ? 1 : -1;
      return {
        ...prev,
        dayLogs: { ...prev.dayLogs, [date]: { ...log, takenDoses: nextDoses } },
        supplements: prev.supplements.map((s) =>
          s.id === supId ? { ...s, stockCount: Math.max(0, s.stockCount + delta) } : s
        ),
      };
    });
  };

  const addSupplement = (sup: Omit<Supplement, 'id'>) => {
    setState((prev) => ({
      ...prev,
      supplements: [...prev.supplements, { ...sup, id: `sup-${Date.now()}` }],
    }));
  };

  const updateSupplement = (id: string, patch: Partial<Supplement>) => {
    setState((prev) => ({
      ...prev,
      supplements: prev.supplements.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const deleteSupplement = (id: string) => {
    setState((prev) => ({
      ...prev,
      supplements: prev.supplements.filter((s) => s.id !== id),
    }));
  };

  const applyDayChange = (
    date: string,
    change: DayChange,
    nextDayIso?: string,
    nextDayPatch?: { sleepEarlyRecommended?: boolean; noCaffeineAfter15?: boolean }
  ) => {
    setState((prev) => {
      const log = getLog(prev, date);
      const prevParams = log.params ?? {};
      const nextParams = change.params ? { ...prevParams, ...change.params } : prevParams;
      const recorded: DayChange = { ...change, prevParams: change.params ? prevParams : undefined };
      const nextDayLogs: Record<string, DayLog> = {
        ...prev.dayLogs,
        [date]: {
          ...log,
          changes: [...log.changes, recorded],
          params: nextParams,
        },
      };
      if (nextDayIso && nextDayPatch) {
        const nextLog = getLog(prev, nextDayIso);
        nextDayLogs[nextDayIso] = {
          ...nextLog,
          ...(nextDayPatch.sleepEarlyRecommended !== undefined
            ? { sleepEarlyRecommended: nextDayPatch.sleepEarlyRecommended }
            : {}),
          ...(nextDayPatch.noCaffeineAfter15 !== undefined
            ? { noCaffeineAfter15: nextDayPatch.noCaffeineAfter15 }
            : {}),
        };
      }
      return { ...prev, dayLogs: nextDayLogs };
    });
  };

  const removeDayChange = (date: string, changeId: string) => {
    setState((prev) => {
      const log = getLog(prev, date);
      const target = log.changes.find((c) => c.id === changeId);
      const remaining = log.changes.filter((c) => c.id !== changeId);
      let nextParams = log.params;
      if (target?.prevParams) {
        nextParams = target.prevParams;
      }
      // If it was a leave change, also clear leaveHours in workLogs
      const nextWorkLogs = { ...prev.workLogs };
      if (target?.kind === 'leave' && nextWorkLogs[date]) {
        nextWorkLogs[date] = { ...nextWorkLogs[date], leaveHours: undefined, leavePosition: undefined };
      }
      return {
        ...prev,
        workLogs: nextWorkLogs,
        dayLogs: {
          ...prev.dayLogs,
          [date]: { ...log, changes: remaining, params: nextParams },
        },
      };
    });
  };

  const updateWorkLog = (date: string, patch: Partial<WorkLog>) => {
    setState((prev) => ({
      ...prev,
      workLogs: {
        ...prev.workLogs,
        [date]: { ...(prev.workLogs[date] ?? { date }), ...patch },
      },
    }));
  };

  const updateWeeklyWorkPlan = (
    weekStartIso: string,
    patch: Partial<Omit<WeeklyWorkSchedule, 'weekStartIso'>>
  ) => {
    setState((prev) => {
      const existing = prev.weeklyWorkPlans?.[weekStartIso] ?? { weekStartIso };
      return {
        ...prev,
        weeklyWorkPlans: {
          ...(prev.weeklyWorkPlans ?? {}),
          [weekStartIso]: {
            ...existing,
            ...patch,
            dayOverrides:
              patch.dayOverrides !== undefined
                ? { ...(existing.dayOverrides ?? {}), ...patch.dayOverrides }
                : existing.dayOverrides,
          },
        },
      };
    });
  };

  const addWorkScheduleRange = (range: Omit<WorkScheduleRange, 'id'>) => {
    setState((prev) => ({
      ...prev,
      workScheduleRanges: [
        ...(prev.workScheduleRanges ?? []),
        { ...range, id: `wr-${Date.now()}` },
      ],
    }));
  };

  const deleteWorkScheduleRange = (id: string) => {
    setState((prev) => ({
      ...prev,
      workScheduleRanges: (prev.workScheduleRanges ?? []).filter((r) => r.id !== id),
    }));
  };

  const updateMealSelection = (date: string, patch: Partial<MealSelection>) => {
    setState((prev) => ({
      ...prev,
      mealPlans: {
        ...prev.mealPlans,
        [date]: { ...(prev.mealPlans[date] ?? {}), ...patch },
      },
    }));
  };

  const addFootballMatches = (matches: FootballMatch[]) => {
    setState((prev) => ({
      ...prev,
      footballMatches: [...prev.footballMatches, ...matches].sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    }));
  };

  const updateFootballMatch = (id: string, patch: Partial<FootballMatch>) => {
    setState((prev) => ({
      ...prev,
      footballMatches: prev.footballMatches
        .map((m) => (m.id === id ? { ...m, ...patch } : m))
        .sort((a, b) => a.date.localeCompare(b.date)),
    }));
  };

  const deleteFootballMatch = (id: string) => {
    setState((prev) => ({
      ...prev,
      footballMatches: prev.footballMatches.filter((m) => m.id !== id),
    }));
  };

  const addHoliday = (holiday: Holiday) => {
    setState((prev) => ({
      ...prev,
      holidays: [...prev.holidays.filter((h) => h.date !== holiday.date), holiday].sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    }));
  };

  const deleteHoliday = (date: string) => {
    setState((prev) => ({
      ...prev,
      holidays: prev.holidays.filter((h) => h.date !== date),
    }));
  };

  // Monthly food shopping (check off what we already HAVE)
  const toggleFoodHave = (id: string) => {
    setState((prev) => ({
      ...prev,
      foodShopping: prev.foodShopping.map((f) => (f.id === id ? { ...f, have: !f.have } : f)),
    }));
  };

  const addFoodShoppingItem = (item: Omit<FoodShoppingItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      foodShopping: [...prev.foodShopping, { ...item, id: `food-${Date.now()}` }],
    }));
  };

  const deleteFoodShoppingItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      foodShopping: prev.foodShopping.filter((f) => f.id !== id),
    }));
  };

  const resetFoodShoppingHave = () => {
    setState((prev) => ({
      ...prev,
      foodShopping: prev.foodShopping.map((f) => ({ ...f, have: false })),
    }));
  };

  // Non-food personal shopping
  const addNonFoodItem = (title: string) => {
    setState((prev) => ({
      ...prev,
      nonFoodShopping: [
        ...prev.nonFoodShopping,
        { id: `nf-${Date.now()}`, title, checked: false },
      ],
    }));
  };

  const toggleNonFoodItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      nonFoodShopping: prev.nonFoodShopping.map((i) =>
        i.id === id ? { ...i, checked: !i.checked } : i
      ),
    }));
  };

  const deleteNonFoodItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      nonFoodShopping: prev.nonFoodShopping.filter((i) => i.id !== id),
    }));
  };

  const addMeasurement = (entry: Omit<MeasurementEntry, 'id'>) => {
    setState((prev) => ({
      ...prev,
      measurements: [...prev.measurements, { ...entry, id: `m-${Date.now()}` }].sort((a, b) =>
        a.dateIso.localeCompare(b.dateIso)
      ),
    }));
  };

  const addDietItem = (category: DietCategory, item: Omit<DietItem, 'id'>) => {
    setState((prev) => {
      if (!prev.dietPlan) return prev;
      return {
        ...prev,
        dietPlan: {
          ...prev.dietPlan,
          updatedAt: getTodayIso(),
          items: {
            ...prev.dietPlan.items,
            [category]: [...prev.dietPlan.items[category], { ...item, id: `${category}-${Date.now()}` }],
          },
        },
      };
    });
  };

  const deleteDietItem = (category: DietCategory, id: string) => {
    setState((prev) => {
      if (!prev.dietPlan) return prev;
      return {
        ...prev,
        dietPlan: {
          ...prev.dietPlan,
          items: {
            ...prev.dietPlan.items,
            [category]: prev.dietPlan.items[category].filter((i) => i.id !== id),
          },
        },
      };
    });
  };

  const deleteActiveDietPlan = () => {
    setState((prev) => ({
      ...prev,
      dietPlan: null,
      pendingDietPlan: null,
      foodShopping: [],
      supplements: [],
    }));
  };

  const importDietBundle = (
    plan: DietPlan,
    supplements: Supplement[],
    foodShopping: FoodShoppingItem[]
  ) => {
    const today = getTodayIso();
    const tomorrow = addDaysIso(today, 1);
    setState((prev) => {
      // If an active diet exists, schedule new diet to activate from TOMORROW and keep archive
      if (prev.dietPlan) {
        const scheduledPlan: DietPlan = { ...plan, effectiveFrom: tomorrow, startDate: tomorrow };
        return {
          ...prev,
          pendingDietPlan: scheduledPlan,
          archivedDietPlans: prev.pendingDietPlan
            ? [{ ...prev.pendingDietPlan, archivedAt: today }, ...prev.archivedDietPlans]
            : prev.archivedDietPlans,
          supplements: supplements.length > 0 ? supplements : prev.supplements,
          foodShopping: foodShopping.length > 0 ? foodShopping : prev.foodShopping,
        };
      }
      // If no active diet exists, activate immediately
      return {
        ...prev,
        dietPlan: { ...plan, effectiveFrom: today, startDate: today },
        pendingDietPlan: null,
        supplements: supplements.length > 0 ? supplements : prev.supplements,
        foodShopping: foodShopping.length > 0 ? foodShopping : prev.foodShopping,
      };
    });
  };

  const activatePendingDietNow = () => {
    const today = getTodayIso();
    setState((prev) => {
      if (!prev.pendingDietPlan) return prev;
      return {
        ...prev,
        archivedDietPlans: prev.dietPlan
          ? [{ ...prev.dietPlan, archivedAt: today }, ...prev.archivedDietPlans]
          : prev.archivedDietPlans,
        dietPlan: { ...prev.pendingDietPlan, effectiveFrom: today },
        pendingDietPlan: null,
      };
    });
  };

  const restoreArchivedDiet = (planId: string) => {
    const today = getTodayIso();
    setState((prev) => {
      const target = prev.archivedDietPlans.find((p) => p.id === planId);
      if (!target) return prev;
      const rest = prev.archivedDietPlans.filter((p) => p.id !== planId);
      const nextArchived = prev.dietPlan ? [{ ...prev.dietPlan, archivedAt: today }, ...rest] : rest;
      return {
        ...prev,
        dietPlan: { ...target, archivedAt: undefined, effectiveFrom: today },
        archivedDietPlans: nextArchived,
      };
    });
  };

  const deleteArchivedDiet = (planId: string) => {
    setState((prev) => ({
      ...prev,
      archivedDietPlans: prev.archivedDietPlans.filter((p) => p.id !== planId),
    }));
  };

  const closeWorkCycle = (cycle: ClosedCycle) => {
    setState((prev) => ({
      ...prev,
      closedCycles: { ...prev.closedCycles, [cycle.cycleKey]: cycle },
    }));
  };

  const reopenWorkCycle = (cycleKey: string) => {
    setState((prev) => {
      const next = { ...prev.closedCycles };
      delete next[cycleKey];
      return { ...prev, closedCycles: next };
    });
  };

  const toggleQuickHabit = (date: string, habitId: string) => {
    updateDayLog(date, (log) => {
      const list = log.doneHabits ?? [];
      const exists = list.includes(habitId);
      const next = exists ? list.filter((id) => id !== habitId) : [...list, habitId];
      return {
        ...log,
        doneHabits: next,
        exerciseDone: habitId === 'exercise' ? !exists : log.exerciseDone,
        bookDone: habitId === 'book' ? !exists : log.bookDone,
        podcastDone: habitId === 'podcast' ? !exists : log.podcastDone,
      };
    });
  };

  const toggleModule = (mod: keyof AppState['settings']['enabledModules']) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        enabledModules: {
          ...prev.settings.enabledModules,
          [mod]: !prev.settings.enabledModules[mod],
        },
      },
    }));
  };

  const applyImportedProfile = (profile: {
    profileName: string;
    tagline: string;
    colorTheme: AppState['settings']['colorTheme'];
    enabledModules: Partial<AppState['settings']['enabledModules']>;
    quickHabits: AppState['settings']['quickHabits'];
    activityTypes: AppState['settings']['activityTypes'];
    customTemplates?: AppState['settings']['customTemplates'];
  }) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        profileName: profile.profileName || prev.settings.profileName,
        tagline: profile.tagline || prev.settings.tagline,
        colorTheme: profile.colorTheme,
        enabledModules: { ...prev.settings.enabledModules, ...profile.enabledModules },
        quickHabits: profile.quickHabits.length > 0 ? profile.quickHabits : prev.settings.quickHabits,
        activityTypes:
          profile.activityTypes.length > 0 ? profile.activityTypes : prev.settings.activityTypes,
        customTemplates: profile.customTemplates,
      },
    }));
  };

  const updateSettings = (patch: Partial<AppState['settings']>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const importState = (next: Partial<AppState>) => {
    if (!next || typeof next !== 'object') {
      throw new Error('Invalid backup object');
    }
    setState({
      ...INITIAL_STATE,
      ...next,
      version: 2,
      settings: {
        ...INITIAL_STATE.settings,
        ...(next.settings ?? {}),
        enabledModules: {
          ...INITIAL_STATE.settings.enabledModules,
          ...(next.settings?.enabledModules ?? {}),
        },
      },
      weeklyWorkPlans: next.weeklyWorkPlans ?? {},
      workScheduleRanges: next.workScheduleRanges ?? [],
      closedCycles: next.closedCycles ?? {},
      archivedDietPlans: next.archivedDietPlans ?? [],
    });
  };

  const resetState = () => setState(INITIAL_STATE);

  return {
    state,
    updateDayLog,
    toggleTask,
    adjustWater,
    toggleDose,
    addSupplement,
    updateSupplement,
    deleteSupplement,
    applyDayChange,
    removeDayChange,
    updateWorkLog,
    updateWeeklyWorkPlan,
    addWorkScheduleRange,
    deleteWorkScheduleRange,
    updateMealSelection,
    addFootballMatches,
    updateFootballMatch,
    deleteFootballMatch,
    addHoliday,
    deleteHoliday,
    toggleFoodHave,
    addFoodShoppingItem,
    deleteFoodShoppingItem,
    resetFoodShoppingHave,
    addNonFoodItem,
    toggleNonFoodItem,
    deleteNonFoodItem,
    addMeasurement,
    addDietItem,
    deleteDietItem,
    deleteActiveDietPlan,
    importDietBundle,
    activatePendingDietNow,
    restoreArchivedDiet,
    deleteArchivedDiet,
    closeWorkCycle,
    reopenWorkCycle,
    toggleQuickHabit,
    toggleModule,
    applyImportedProfile,
    updateSettings,
    importState,
    resetState,
  };
}

export type RoutineStore = ReturnType<typeof useRoutineStore>;
