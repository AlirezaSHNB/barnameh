import type { AppState, DayType, DietItem, MealSlot, PlanBlock, TemplateParams } from '../types';
import { addDaysIso, getPersianWeekdayIndex, toPersianDigits } from './jalali';
import { supplementNamesForSlot } from './supplements';
import { round5, round15, toDayMin, toMin } from './time';
import { calculateWorkCycle, getWeeklyPlannedTimes } from './workHours';

export function getDayType(iso: string, state: Pick<AppState, 'holidays' | 'workLogs'>): DayType {
  const wd = getPersianWeekdayIndex(iso);
  if (wd === 5) return 'thursday';
  if (wd === 6) return 'friday';
  if (state.holidays.some((h) => h.date === iso)) return 'holiday';
  if ((state.workLogs[iso]?.leaveHours ?? 0) >= 8) return 'leave';
  return 'workday';
}

const fa = toPersianDigits;

function mealTitle(list: DietItem[], id?: string) {
  return id ? list.find((i) => i.id === id)?.title : undefined;
}

function supp(state: AppState, iso: string, slot: MealSlot) {
  if (!state.settings.enabledModules.supplements) return undefined;
  const names = supplementNamesForSlot(state, iso, slot);
  return names.length ? `💊 ${names.join('، ')}` : undefined;
}

const SLEEP = 23 * 60 + 30;
const LATE_NIGHT_SLEEP = 25 * 60;

interface Built {
  dayType: DayType;
  blocks: PlanBlock[];
}

/**
 * Builds a clean, general default plan for any user (or uses their AI-imported customTemplates).
 */
export function buildTemplate(iso: string, state: AppState, params: TemplateParams = {}): Built {
  const dayType = getDayType(iso, state);
  const custom = state.settings.customTemplates;
  if (custom) {
    const src = dayType === 'workday' ? custom.workday : custom.offday ?? custom.workday;
    if (src && src.length > 0) {
      const customBlocks: PlanBlock[] = src.map((b) => ({
        id: b.id,
        role: b.checkable ? 'exercise' : b.category === 'sleep' ? 'sleep' : 'free',
        title: b.title,
        subtitle: b.subtitle,
        start: toDayMin(b.time),
        duration: b.duration,
        category: b.category,
        flex: b.category === 'work' || b.category === 'commute' ? 'anchor' : 'movable',
        watchable: b.watchable,
        fixedCore: b.checkable,
        timeLabel: b.timeLabel,
      }));
      return { dayType, blocks: customBlocks };
    }
  }

  const meal = state.mealPlans[iso] ?? {};
  const log = state.dayLogs[iso];
  const activePlan = getEffectiveDietPlan(iso, state);
  const items = activePlan?.items ?? { breakfast: [], lunch: [], dinner: [], snack: [], lateNight: [] };
  const nextIsOff = getDayType(addDaysIso(iso, 1), state) !== 'workday';
  const workEnabled = state.settings.enabledModules.work;

  const bf = mealTitle(items.breakfast, meal.breakfastId);
  const dn = mealTitle(items.dinner, meal.dinnerId);
  const s1 = mealTitle(items.snack, meal.morningSnackId);
  const s2 = mealTitle(items.snack, meal.eveningSnackId);
  const ln = mealTitle(items.lateNight, meal.lateNightId);

  const blocks: PlanBlock[] = [];
  const add = (b: PlanBlock) => blocks.push(b);

  // Relaxed days (Thursday / Friday / Holiday / Full-day Leave)
  if (dayType !== 'workday') {
    const isThu = dayType === 'thursday';
    const isFri = dayType === 'friday';
    const wakeStart = isThu || isFri ? 9 * 60 + 30 : 9 * 60;
    const wakeLabel = isThu || isFri ? '۰۹:۰۰ تا ۱۰:۳۰' : '۰۸:۳۰ تا ۰۹:۳۰';
    const lateNight = isThu || nextIsOff;
    const sleepStart = lateNight ? LATE_NIGHT_SLEEP : SLEEP;
    const sleepLabel = lateNight ? '۰۰:۳۰ تا ۰۲:۰۰' : '۲۳:۰۰ تا ۰۰:۰۰';
    const holidayTitle = state.holidays.find((h) => h.date === iso)?.title;

    add({ id: 'wake', role: 'wake', title: 'بیدار شدن و یک لیوان آب', subtitle: holidayTitle, start: wakeStart, duration: 15, category: 'core', flex: 'movable', timeLabel: wakeLabel });
    add({ id: 'breakfast', role: 'breakfast', title: bf ? `صبحانه: ${bf}` : 'صبحانه', subtitle: supp(state, iso, 'breakfast'), start: wakeStart + 30, duration: 30, category: 'meal', flex: 'movable', watchable: true, timeLabel: 'صبح' });
    add({ id: 'lunch', role: 'lunch', title: meal.lunchNote ? `ناهار: ${meal.lunchNote}` : 'ناهار', subtitle: supp(state, iso, 'lunch'), start: 13 * 60 + 30, duration: 45, category: 'meal', flex: 'movable', watchable: true, timeLabel: '۱۳:۰۰ تا ۱۴:۳۰' });
    add({ id: 'walk', role: 'walk', title: 'فعالیت بدنی یا پیاده‌روی', subtitle: 'حداقل ۳۰ دقیقه حرکت در روز', start: 17 * 60 + 30, duration: 30, category: 'health', flex: 'movable', fixedCore: true, timeLabel: 'عصر' });
    if (isFri) {
      add({ id: 'prep', role: 'prep', title: 'برنامه‌ریزی و آماده‌سازی هفته جدید', start: 19 * 60, duration: 30, category: 'core', flex: 'movable', timeLabel: 'عصر یا سر شب' });
    }
    add({ id: 'dinner', role: 'dinner', title: dn ? `شام: ${dn}` : 'شام', subtitle: supp(state, iso, 'dinner'), start: 20 * 60 + 30, duration: 30, category: 'meal', flex: 'movable', watchable: true, timeLabel: '۲۰:۰۰ تا ۲۱:۳۰' });
    const freeStart = 21 * 60;
    const srStart = sleepStart - 30;
    add({ id: 'free', role: 'free', title: 'استراحت، تفریح و وقت آزاد', start: freeStart, duration: Math.max(0, srStart - freeStart), category: 'leisure', flex: 'optional' });
    add({ id: 'sleepRoutine', role: 'sleepRoutine', title: 'روتین قبل از خواب', subtitle: 'مسواک، نخ دندان و کاهش نور صفحه', start: srStart, duration: 30, category: 'sleep', flex: 'movable', fixedCore: true });
    add({ id: 'sleep', role: 'sleep', title: 'خواب', start: sleepStart, duration: 0, category: 'sleep', flex: 'movable', timeLabel: sleepLabel });
    return { dayType, blocks };
  }

  // General Workday / Regular Day (Saturday - Wednesday)
  const work = calculateWorkCycle(iso, state);
  const wl = state.workLogs[iso];
  const weekly = getWeeklyPlannedTimes(iso, state);
  const shift = params.checkInShift ?? (wl?.leavePosition === 'start' ? (wl.leaveHours ?? 0) * 60 : 0);
  const plannedIn = toMin(weekly.checkIn ?? state.settings.defaultCheckIn) + shift;
  const checkIn = wl?.checkIn ? toMin(wl.checkIn) : plannedIn;
  const suggested = toMin(work.suggestedExit(iso));
  const exit = round5(
    toMin(params.exitTime ?? wl?.checkOut ?? wl?.plannedExit ?? weekly.checkOut ?? work.suggestedExit(iso))
  );
  const delay = exit - suggested;

  const wake = round5(Math.max(6 * 60, plannedIn - 90));
  add({ id: 'wake', role: 'wake', title: 'بیدار شدن و یک لیوان آب', subtitle: 'شروع آرام روز', start: wake, duration: 15, category: 'core', flex: 'anchor' });
  add({ id: 'breakfast', role: 'breakfast', title: bf ? `صبحانه: ${bf}` : 'صبحانه', subtitle: supp(state, iso, 'breakfast'), start: wake + 20, duration: 25, category: 'meal', flex: 'anchor', watchable: true });

  if (workEnabled) {
    add({ id: 'work', role: 'work', title: 'کار / فعالیت اصلی روز', subtitle: 'نوشیدن آب کافی در طول روز', start: checkIn, duration: Math.max(60, exit - checkIn), category: 'work', flex: 'anchor', strict: true });
  } else {
    add({ id: 'work', role: 'work', title: 'کار، مطالعه یا فعالیت اصلی', start: 9 * 60, duration: 8 * 60, category: 'work', flex: 'movable' });
  }

  if (state.settings.enabledModules.diet) {
    add({ id: 'snack1', role: 'snack1', title: s1 ? `میان‌وعده صبح: ${s1}` : 'میان‌وعده صبح', start: 11 * 60 + 30, duration: 10, category: 'meal', flex: 'anchor', watchable: true, strict: true });
  }
  add({ id: 'lunch', role: 'lunch', title: meal.lunchNote ? `ناهار: ${meal.lunchNote}` : 'ناهار', subtitle: supp(state, iso, 'lunch'), start: 13 * 60 + 30, duration: 30, category: 'meal', flex: 'anchor', watchable: true });
  if (state.settings.enabledModules.diet) {
    add({ id: 'snack2', role: 'snack2', title: s2 ? `میان‌وعده عصر: ${s2}` : 'میان‌وعده عصر', start: Math.min(17 * 60 + 30, exit - 15), duration: 10, category: 'meal', flex: 'anchor', watchable: true, strict: true });
  }

  const eveningStart = workEnabled ? round15(exit + 45) : 18 * 60;
  const walkDur = params.walkDuration ?? 30;
  add({ id: 'walk', role: 'walk', title: `پیاده‌روی یا ورزش (${fa(walkDur)} دقیقه)`, subtitle: 'فعالیت بدنی روزانه', start: eveningStart, duration: walkDur, category: 'health', flex: 'movable', fixedCore: true, strict: true });

  const shower = round5(eveningStart + walkDur + 10);
  add({ id: 'shower', role: 'shower', title: 'استراحت و دوش', start: shower, duration: 20, category: 'core', flex: 'movable' });

  const dinner = round5(shower + 25);
  add({ id: 'dinner', role: 'dinner', title: dn ? `شام: ${dn}` : 'شام', subtitle: supp(state, iso, 'dinner'), start: dinner, duration: 30, category: 'meal', flex: 'movable', watchable: true });

  let sleep = nextIsOff ? LATE_NIGHT_SLEEP : SLEEP;
  if (params.lateSleep && delay > 0) sleep = SLEEP + round5(Math.min(90, delay));
  if (log?.sleepEarlyRecommended && !nextIsOff) sleep = 22 * 60 + 45;
  const sr = sleep - 30;
  const freeStart = dinner + 30;
  if (sr - freeStart >= 15) {
    add({ id: 'free', role: 'free', title: 'وقت آزاد، تفریح و یادگیری', start: freeStart, duration: sr - freeStart, category: 'leisure', flex: 'optional' });
  }
  if (state.settings.enabledModules.diet) {
    add({ id: 'lateSnack', role: 'lateSnack', title: ln ? `وعده سبک شب: ${ln}` : 'وعده سبک آخر شب', start: Math.max(freeStart, sr - 15), duration: 10, category: 'meal', flex: 'movable', watchable: true });
  }
  add({ id: 'sleepRoutine', role: 'sleepRoutine', title: 'روتین قبل از خواب', subtitle: 'مسواک، نخ دندان و آماده کردن فردا', start: sr, duration: 30, category: 'sleep', flex: 'movable', fixedCore: true });
  add({ id: 'sleep', role: 'sleep', title: 'خواب', subtitle: nextIsOff ? undefined : 'هدف: ۷ تا ۸ ساعت خواب باکیفیت', start: sleep, duration: 0, category: 'sleep', flex: 'movable', strict: !nextIsOff, timeLabel: nextIsOff ? '۰۰:۳۰ تا ۰۲:۰۰' : undefined });

  return { dayType, blocks };
}

export function getEffectiveDietPlan(iso: string, state: Pick<AppState, 'dietPlan' | 'pendingDietPlan'>) {
  if (state.pendingDietPlan?.effectiveFrom && iso >= state.pendingDietPlan.effectiveFrom) {
    return state.pendingDietPlan;
  }
  return state.dietPlan;
}
