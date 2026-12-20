import type { AppState, DayType, DietItem, MealSlot, PlanBlock, TemplateParams } from '../types';
import { addDaysIso, getPersianWeekdayIndex, toPersianDigits } from './jalali';
import { supplementNamesForSlot } from './supplements';
import { round5, round15, toDayMin, toMin } from './time';
import { calculateWorkCycle } from './workHours';

export function getDayType(iso: string, state: Pick<AppState, 'holidays' | 'workLogs'>): DayType {
  const wd = getPersianWeekdayIndex(iso);
  if (wd === 5) return 'thursday';
  if (wd === 6) return 'friday';
  if (state.holidays.some((h) => h.date === iso)) return 'holiday';
  if ((state.workLogs[iso]?.leaveHours ?? 0) >= 8) return 'leave';
  return 'workday';
}

const fa = toPersianDigits;
const join = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(' • ') || undefined;

function mealTitle(list: DietItem[], id?: string) {
  return id ? list.find((i) => i.id === id)?.title : undefined;
}

function supp(state: AppState, iso: string, slot: MealSlot) {
  const names = supplementNamesForSlot(state, iso, slot);
  return names.length ? `💊 ${names.join('، ')}` : undefined;
}

const SLEEP = 23 * 60 + 30; // 23:30
const LATE_NIGHT_SLEEP = 25 * 60; // 01:00 next day

interface Built {
  dayType: DayType;
  blocks: PlanBlock[];
}

/**
 * Builds the default (unchanged) plan for a day from the fixed template.
 * Workday evenings are computed from the exit time; relaxed days use ranges.
 */
export function getEffectiveDietPlan(iso: string, state: Pick<AppState, 'dietPlan' | 'pendingDietPlan'>) {
  if (state.pendingDietPlan?.effectiveFrom && iso >= state.pendingDietPlan.effectiveFrom) {
    return state.pendingDietPlan;
  }
  return state.dietPlan;
}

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

  const bf = mealTitle(items.breakfast, meal.breakfastId);
  const dn = mealTitle(items.dinner, meal.dinnerId);
  const s1 = mealTitle(items.snack, meal.morningSnackId);
  const s2 = mealTitle(items.snack, meal.eveningSnackId);
  const ln = mealTitle(items.lateNight, meal.lateNightId);

  const blocks: PlanBlock[] = [];
  const add = (b: PlanBlock) => blocks.push(b);

  // ---------- Relaxed days (Thu / Fri / holiday / full-day leave) ----------
  if (dayType !== 'workday') {
    const isThu = dayType === 'thursday';
    const isFri = dayType === 'friday';
    const wakeStart = isThu || isFri ? 9 * 60 + 30 : 9 * 60;
    const wakeLabel = isThu || isFri ? '۰۹:۰۰ تا ۱۰:۰۰' : '۰۸:۳۰ تا ۰۹:۳۰';
    const lateNight = isThu || nextIsOff;
    const sleepStart = lateNight ? LATE_NIGHT_SLEEP + 30 : SLEEP;
    const sleepLabel = lateNight ? '۰۱:۰۰ تا ۰۲:۰۰' : '۲۳:۳۰ تا ۰۰:۰۰';
    const holidayTitle = state.holidays.find((h) => h.date === iso)?.title;

    add({ id: 'wake', role: 'wake', title: 'بیدار شدن آرام، یک لیوان آب، مسواک', subtitle: holidayTitle, start: wakeStart, duration: 15, category: 'core', flex: 'movable', fixedCore: true, timeLabel: wakeLabel });
    add({ id: 'breakfast', role: 'breakfast', title: bf ? `صبحانه: ${bf}` : 'صبحانه', subtitle: supp(state, iso, 'breakfast'), start: wakeStart + 30, duration: 30, category: 'meal', flex: 'movable', watchable: true, timeLabel: 'حدود یک ساعت بعد از بیداری' });
    if (isFri) {
      add({ id: 'book', role: 'book', title: 'کتاب (حدود ۳۰ دقیقه)', start: 11 * 60 + 30, duration: 30, category: 'leisure', flex: 'optional', timeLabel: 'اواخر صبح' });
    }
    add({ id: 'lunch', role: 'lunch', title: meal.lunchNote ? `ناهار: ${meal.lunchNote}` : 'ناهار نزدیک برنامه غذایی', subtitle: supp(state, iso, 'lunch'), start: 14 * 60, duration: 45, category: 'meal', flex: 'movable', watchable: true, timeLabel: '۱۳:۳۰ تا ۱۴:۳۰' });
    add({ id: 'snack2', role: 'snack2', title: s2 ? `میان‌وعده قبل از پیاده‌روی: ${s2}` : 'میان‌وعده (قبل از پیاده‌روی)', start: 17 * 60, duration: 10, category: 'meal', flex: 'movable', watchable: true, timeLabel: 'عصر' });
    if (isThu) {
      add({ id: 'walk', role: 'walk', title: 'حدود ۳۰ دقیقه حرکت', subtitle: 'گردش بیرون هم حساب است', start: 17 * 60 + 30, duration: 30, category: 'health', flex: 'movable', fixedCore: true, timeLabel: 'هر وقت عصر شد' });
    } else {
      add({ id: 'walk', role: 'walk', title: 'پیاده‌روی حداقل ۳۰ دقیقه', subtitle: 'همراه پادکست یا مکالمه', start: 17 * 60 + 30, duration: 40, category: 'health', flex: 'movable', fixedCore: true, strict: true, timeLabel: 'عصر' });
      add({ id: 'milk', role: 'milk', title: 'یک لیوان شیر کم‌چرب', start: 18 * 60 + 10, duration: 5, category: 'meal', flex: 'movable', watchable: true });
    }
    add({ id: 'exercise', role: 'exercise', title: 'ورزش خانگی ۱۰ دقیقه', subtitle: 'six pack in 30 days', start: 18 * 60 + 15, duration: 10, category: 'health', flex: 'movable', fixedCore: true });
    if (isFri) {
      add({ id: 'prep', role: 'prep', title: 'خرید هفتگی و آماده کردن میان‌وعده‌های شنبه', start: 19 * 60, duration: 45, category: 'core', flex: 'movable', timeLabel: 'عصر یا سر شب' });
    }
    add({ id: 'dinner', role: 'dinner', title: dn ? `شام: ${dn}` : 'شام + یک پیاله ماست کم‌چرب', subtitle: supp(state, iso, 'dinner'), start: 20 * 60 + 30, duration: 30, category: 'meal', flex: 'movable', watchable: true, timeLabel: '۲۰:۳۰ تا ۲۱:۳۰' });
    const freeStart = 21 * 60;
    const srStart = sleepStart - 30;
    add({ id: 'free', role: 'free', title: isThu || isFri ? 'فیلم، گیم و وقت آزاد' : 'گیم و وقت آزاد شبانه', start: freeStart, duration: Math.max(0, srStart - freeStart), category: 'leisure', flex: 'optional' });
    add({ id: 'lateSnack', role: 'lateSnack', title: ln ? `وعده آخر شب: ${ln}` : 'وعده آخر شب (سبک)', start: srStart - 30, duration: 10, category: 'meal', flex: 'movable', watchable: true });
    add({ id: 'sleepRoutine', role: 'sleepRoutine', title: 'روتین خواب', subtitle: 'مسواک، نخ دندان، شستن صورت', start: srStart, duration: 30, category: 'sleep', flex: 'movable', fixedCore: true });
    add({ id: 'sleep', role: 'sleep', title: 'خواب', start: sleepStart, duration: 0, category: 'sleep', flex: 'movable', timeLabel: sleepLabel });
    return { dayType, blocks };
  }

  // ---------- Workday (Sat–Wed) ----------
  const work = calculateWorkCycle(iso, state);
  const wl = state.workLogs[iso];
  const shift = params.checkInShift ?? (wl?.leavePosition === 'start' ? (wl.leaveHours ?? 0) * 60 : 0);
  const plannedIn = toMin(state.settings.defaultCheckIn) + shift;
  const checkIn = wl?.checkIn ? toMin(wl.checkIn) : plannedIn;
  const suggested = toMin(work.suggestedExit(iso));
  const exit = round5(toMin(params.exitTime ?? wl?.checkOut ?? wl?.plannedExit ?? work.suggestedExit(iso)));
  const delay = exit - suggested;

  const wake = round5(plannedIn - 105);
  add({ id: 'wake', role: 'wake', title: 'بیدار شدن، یک لیوان آب، آماده شدن', subtitle: '۵ دقیقه نور طبیعی', start: wake, duration: 15, category: 'core', flex: 'anchor', fixedCore: true });
  add({ id: 'breakfast', role: 'breakfast', title: bf ? `صبحانه: ${bf}` : 'صبحانه مختصر', subtitle: supp(state, iso, 'breakfast'), start: wake + 15, duration: 20, category: 'meal', flex: 'anchor', watchable: true });
  add({ id: 'carGo', role: 'commute', title: 'ماشین تا پارکینگ مترو', subtitle: 'پادکست', start: plannedIn - 65, duration: 15, category: 'commute', flex: 'anchor' });
  add({ id: 'metroGo', role: 'commute', title: 'مترو', subtitle: 'جای نشستن: کتاب • ایستاده: پادکست', start: plannedIn - 50, duration: 35, category: 'commute', flex: 'anchor' });
  add({ id: 'walkGo', role: 'commute', title: 'پیاده تا شرکت', subtitle: 'تند، با پادکست (جزو پیاده‌روی روز)', start: plannedIn - 15, duration: 15, category: 'commute', flex: 'anchor' });
  add({ id: 'work', role: 'work', title: 'کار', subtitle: 'بطری آب ۱ لیتری کنار دست', start: checkIn, duration: Math.max(60, exit - checkIn), category: 'work', flex: 'anchor', strict: true });
  add({ id: 'snack1', role: 'snack1', title: s1 ? `میان‌وعده صبح: ${s1}` : 'میان‌وعده صبح (از کیف)', start: 11 * 60 + 30, duration: 10, category: 'meal', flex: 'anchor', watchable: true, strict: true });
  add({ id: 'lunch', role: 'lunch', title: meal.lunchNote ? `ناهار: ${meal.lunchNote}` : 'ناهار شرکت', subtitle: join(supp(state, iso, 'lunch'), 'بطری اول آب تا اینجا تمام شود'), start: 13 * 60 + 30, duration: 30, category: 'meal', flex: 'anchor', watchable: true });
  add({ id: 'snack2', role: 'snack2', title: s2 ? `میان‌وعده عصر: ${s2}` : 'میان‌وعده عصر (قبل از پیاده‌روی)', subtitle: 'ناشتا پیاده‌روی نکن • بطری دوم', start: Math.min(17 * 60 + 30, exit - 15), duration: 10, category: 'meal', flex: 'anchor', watchable: true, strict: true });
  add({ id: 'walkMetro', role: 'commute', title: 'خروج و پیاده تا مترو', subtitle: 'تند، با پادکست', start: exit, duration: 15, category: 'commute', flex: 'anchor' });
  add({ id: 'metroBack', role: 'commute', title: 'مترو برگشت', subtitle: 'کتاب یا پادکست', start: exit + 15, duration: 40, category: 'commute', flex: 'anchor' });
  add({ id: 'carBack', role: 'commute', title: 'ماشین تا دم در خانه', subtitle: 'پادکست', start: exit + 55, duration: 15, category: 'commute', flex: 'anchor' });

  const arrival = round15(exit + 75);
  const slowMetro = log?.metroWalkFast === false;
  const walkDur = params.walkDuration ?? (slowMetro ? 30 : 20);
  const walkSub = params.niloufarDuringWalk
    ? 'مکالمه حین پیاده‌روی'
    : slowMetro
    ? 'مسیر مترو تند نبود؛ پیاده‌روی جبرانی'
    : 'همراه پادکست یا مکالمه';
  add({ id: 'walk', role: 'walk', title: `پیاده‌روی ${fa(walkDur)} دقیقه`, subtitle: walkSub, start: arrival, duration: walkDur, category: 'health', flex: 'movable', fixedCore: true, strict: true });
  const milk = arrival + walkDur;
  add({ id: 'milk', role: 'milk', title: 'یک لیوان شیر کم‌چرب', subtitle: 'وعده بعد از پیاده‌روی', start: milk, duration: 5, category: 'meal', flex: 'movable', watchable: true });
  add({ id: 'exercise', role: 'exercise', title: 'ورزش خانگی ۱۰ دقیقه', subtitle: 'six pack in 30 days', start: milk + 5, duration: 10, category: 'health', flex: 'movable', fixedCore: true });
  const shower = round5(milk + 20);
  add({ id: 'shower', role: 'shower', title: 'دوش و لباس راحت', start: shower, duration: 20, category: 'core', flex: 'movable' });
  const dinner = shower + 20;
  add({ id: 'dinner', role: 'dinner', title: dn ? `شام: ${dn}` : 'شام + یک پیاله ماست کم‌چرب', subtitle: supp(state, iso, 'dinner'), start: dinner, duration: 30, category: 'meal', flex: 'movable', watchable: true });

  let sleep = nextIsOff ? LATE_NIGHT_SLEEP + 30 : SLEEP;
  if (params.lateSleep && delay > 0) sleep = SLEEP + round5(Math.min(90, delay));
  if (log?.sleepEarlyRecommended && !nextIsOff) sleep = 22 * 60 + 45;
  const sr = sleep - 30;
  const freeStart = dinner + 30;
  if (sr - freeStart >= 15) {
    add({ id: 'free', role: 'free', title: 'وقت آزاد و تفریح', subtitle: 'هر ۶۰ تا ۹۰ دقیقه بلند شو و آب بخور', start: freeStart, duration: sr - freeStart, category: 'leisure', flex: 'optional' });
  }
  add({ id: 'lateSnack', role: 'lateSnack', title: ln ? `وعده آخر شب: ${ln}` : 'وعده آخر شب (سبک)', start: Math.max(freeStart, sr - 15), duration: 10, category: 'meal', flex: 'movable', watchable: true });
  add({ id: 'sleepRoutine', role: 'sleepRoutine', title: 'روتین خواب', subtitle: nextIsOff ? 'مسواک و نخ دندان (فردا تعطیل است)' : 'مسواک، نخ دندان، آماده کردن میان‌وعده‌ها و بطری فردا، کتاب', start: sr, duration: 30, category: 'sleep', flex: 'movable', fixedCore: true });
  add({ id: 'sleep', role: 'sleep', title: 'خواب', subtitle: nextIsOff ? undefined : 'هدف: ۸ ساعت', start: sleep, duration: 0, category: 'sleep', flex: 'movable', strict: !nextIsOff, timeLabel: nextIsOff ? '۰۱:۰۰ تا ۰۲:۰۰' : undefined });

  return { dayType, blocks };
}
