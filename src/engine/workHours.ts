import type { AppState, Holiday, WorkLog } from '../types';
import { addDaysIso, getPersianWeekdayIndex, getSaturdayOfWeek, getTodayIso, isoToJalali, jalaliMonthLength, jalaliToIso, JALALI_MONTHS, toPersianDigits } from './jalali';
import { ceil5, fmt, toMin } from './time';

export interface CycleRange {
  cycleYear: number;
  cycleMonth: number;
  startIso: string;
  endIso: string;
  label: string;
}

/**
 * Computes the work-month range for a Jalali date.
 * - startDay = 1 -> 1st .. end of the same Jalali month
 * - startDay = 26 (or 2..28) -> startDay of previous month .. (startDay - 1) of this month
 */
export function getWorkCycleRange(iso: string, startDay = 1): CycleRange {
  const { jy, jm, jd } = isoToJalali(iso);
  const clampedStart = Math.max(1, Math.min(28, Math.round(startDay)));

  if (clampedStart === 1) {
    const endDay = jalaliMonthLength(jy, jm);
    return {
      cycleYear: jy,
      cycleMonth: jm,
      startIso: jalaliToIso(jy, jm, 1),
      endIso: jalaliToIso(jy, jm, endDay),
      label: `${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`,
    };
  }

  let cycleYear = jy;
  let cycleMonth = jm;
  if (jd >= clampedStart) {
    if (jm === 12) {
      cycleYear = jy + 1;
      cycleMonth = 1;
    } else cycleMonth = jm + 1;
  }
  const prevYear = cycleMonth === 1 ? cycleYear - 1 : cycleYear;
  const prevMonth = cycleMonth === 1 ? 12 : cycleMonth - 1;
  const prevStart = Math.min(clampedStart, jalaliMonthLength(prevYear, prevMonth));
  return {
    cycleYear,
    cycleMonth,
    startIso: jalaliToIso(prevYear, prevMonth, prevStart),
    endIso: jalaliToIso(cycleYear, cycleMonth, clampedStart - 1),
    label: `${JALALI_MONTHS[cycleMonth - 1]} ${toPersianDigits(cycleYear)}`,
  };
}

export function isWeekdayIso(iso: string): boolean {
  return getPersianWeekdayIndex(iso) <= 4; // Sat..Wed
}

export function isWorkdayIso(iso: string, holidays: Holiday[]): boolean {
  return isWeekdayIso(iso) && !holidays.some((h) => h.date === iso);
}

export function loggedHours(log?: WorkLog): number | undefined {
  if (!log?.checkIn || !log?.checkOut) return undefined;
  const diff = (toMin(log.checkOut) - toMin(log.checkIn)) / 60;
  return diff > 0 ? diff : undefined;
}

export interface WorkCycleSummary {
  range: CycleRange;
  totalWeekdays: number;
  holidayCount: number;
  attendanceDays: number;
  requiredHours: number; // target - holidays*8
  workedHours: number; // logged attendance
  assumedHours: number; // past days without a log
  assumedDays: number;
  leaveHours: number; // counted as work
  creditedHours: number; // worked + assumed + leave
  remainingHours: number;
  remainingDays: number;
  avgPerDay: number; // for a full remaining day
  dayWorked: (iso: string) => number | undefined;
  suggestedExit: (iso: string) => string;
}

export function getWeeklyPlannedTimes(
  iso: string,
  state: Pick<AppState, 'weeklyWorkPlans' | 'workScheduleRanges'>
): { checkIn?: string; checkOut?: string } {
  // Check date-range schedules first (most recently added wins), then weekly plan
  const ranges = state.workScheduleRanges ?? [];
  let rangeIn: string | undefined;
  let rangeOut: string | undefined;
  for (const r of ranges) {
    if (iso >= r.startIso && iso <= r.endIso) {
      if (r.checkIn) rangeIn = r.checkIn;
      if (r.checkOut) rangeOut = r.checkOut;
    }
  }

  const weekStart = getSaturdayOfWeek(iso);
  const plan = state.weeklyWorkPlans?.[weekStart];
  const wd = getPersianWeekdayIndex(iso); // 0=Sat..4=Wed
  const dayOv = plan?.dayOverrides?.[wd];

  return {
    checkIn: dayOv?.checkIn || plan?.defaultCheckIn || rangeIn,
    checkOut: dayOv?.checkOut || plan?.defaultCheckOut || rangeOut,
  };
}

export function calculateWorkCycle(
  referenceIso: string,
  state: Pick<AppState, 'holidays' | 'workLogs' | 'settings' | 'weeklyWorkPlans' | 'workScheduleRanges'>,
  todayIso: string = getTodayIso()
): WorkCycleSummary {
  const range = getWorkCycleRange(referenceIso, state.settings.workCycleStartDay ?? 1);
  const { holidays, workLogs, settings } = state;
  const target = settings.monthlyTargetHours;

  let totalWeekdays = 0;
  let holidayCount = 0;
  let worked = 0;
  let leave = 0;
  let pastUnlogged = 0;
  let remainingWeight = 0;
  let remainingDays = 0;
  let fullLeaveDays = 0;

  for (let d = range.startIso; d <= range.endIso; d = addDaysIso(d, 1)) {
    if (!isWeekdayIso(d)) continue;
    totalWeekdays++;
    if (holidays.some((h) => h.date === d)) {
      holidayCount++;
      continue;
    }
    const log = workLogs[d];
    const lv = Math.min(8, log?.leaveHours ?? 0);
    leave += lv;
    if (lv >= 8) {
      fullLeaveDays++;
      continue;
    }
    const w = loggedHours(log);
    if (w !== undefined) {
      worked += w;
      continue;
    }
    if (d >= todayIso) {
      remainingWeight += (8 - lv) / 8;
      remainingDays++;
    } else {
      pastUnlogged += (8 - lv) / 8;
    }
  }

  const attendanceDays = Math.max(1, totalWeekdays - holidayCount - fullLeaveDays);
  const requiredHours = Math.max(0, target - holidayCount * 8);
  const baselinePerDay = Math.max(0, requiredHours - leave) / attendanceDays;
  const assumedHours = pastUnlogged * baselinePerDay;
  const credited = worked + assumedHours + leave;
  const remainingHours = Math.max(0, requiredHours - credited);
  const avgPerDay = remainingWeight > 0 ? remainingHours / remainingWeight : baselinePerDay;

  const dayWorked = (iso: string) => loggedHours(workLogs[iso]);

  const suggestedExit = (iso: string) => {
    const log = workLogs[iso];
    const weekly = getWeeklyPlannedTimes(iso, state);
    if (weekly.checkOut && !log?.checkOut) return weekly.checkOut;
    const lv = Math.min(8, log?.leaveHours ?? 0);
    const startShift = log?.leavePosition === 'start' ? lv * 60 : 0;
    const baseIn = log?.checkIn ?? weekly.checkIn ?? settings.defaultCheckIn;
    const checkIn = toMin(baseIn) + (log?.checkIn ? 0 : startShift);
    const weight = (8 - lv) / 8;
    return fmt(ceil5(checkIn + avgPerDay * weight * 60));
  };

  return {
    range,
    totalWeekdays,
    holidayCount,
    attendanceDays,
    requiredHours,
    workedHours: worked,
    assumedHours,
    assumedDays: Math.round(pastUnlogged),
    leaveHours: leave,
    creditedHours: credited,
    remainingHours,
    remainingDays,
    avgPerDay,
    dayWorked,
    suggestedExit,
  };
}

export interface LeaveBalance {
  accrued: number;
  used: number;
  balance: number;
  cycles: number;
  usedThisCycle: number;
}

/** 20h/month accrual (configurable), unused hours roll over. Full-day leave = 8h. */
export function calculateLeaveBalance(
  state: Pick<AppState, 'workLogs' | 'settings'>,
  todayIso: string = getTodayIso()
): LeaveBalance {
  const { settings, workLogs } = state;
  const startDay = settings.workCycleStartDay ?? 1;
  const first = getWorkCycleRange(settings.leaveStartIso, startDay);
  const current = getWorkCycleRange(todayIso, startDay);
  let cycles = 0;
  for (
    let c = first;
    c.startIso <= current.startIso;
    c = getWorkCycleRange(addDaysIso(c.endIso, 1), startDay)
  ) {
    cycles++;
    if (cycles > 240) break;
  }
  let used = 0;
  let usedThisCycle = 0;
  for (const log of Object.values(workLogs)) {
    if (!log.leaveHours || log.date < first.startIso) continue;
    used += log.leaveHours;
    if (log.date >= current.startIso && log.date <= current.endIso) usedThisCycle += log.leaveHours;
  }
  const accrued = settings.leaveInitialBalance + settings.leaveMonthlyAllowance * cycles;
  return { accrued, used, balance: accrued - used, cycles, usedThisCycle };
}
