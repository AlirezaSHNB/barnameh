import type { CalendarMode, Language } from '../types';

export const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const GREGORIAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// Index 0 = Saturday (شنبه) ... 6 = Friday (جمعه)
export const PERSIAN_WEEKDAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
];

export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

// Accurate Jalaali <-> Gregorian conversion (Borkowski / Kazemi algorithm)
export function gregorianToJalali(gy: number, gm: number, gd: number): { jy: number; jm: number; jd: number } {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    g_d_m[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { jy, jm, jd };
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  const jy2 = jy + 1595;
  let days =
    -355668 +
    365 * jy2 +
    Math.floor(jy2 / 33) * 8 +
    Math.floor(((jy2 % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const isLeap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const sal_a = [0, 31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  for (gm = 1; gm <= 12; gm++) {
    if (gd <= sal_a[gm]) break;
    gd -= sal_a[gm];
  }
  return { gy, gm, gd };
}

export function isJalaliLeap(jy: number): boolean {
  const g1 = jalaliToGregorian(jy, 12, 30);
  const jCheck = gregorianToJalali(g1.gy, g1.gm, g1.gd);
  return jCheck.jy === jy && jCheck.jm === 12 && jCheck.jd === 30;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toIsoDate(gy: number, gm: number, gd: number): string {
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

export function parseIsoDate(iso: string): { gy: number; gm: number; gd: number } {
  const [gy, gm, gd] = iso.split('-').map(Number);
  return { gy, gm, gd };
}

export function jalaliToIso(jy: number, jm: number, jd: number): string {
  const { gy, gm, gd } = jalaliToGregorian(jy, jm, jd);
  return toIsoDate(gy, gm, gd);
}

export function isoToJalali(iso: string): { jy: number; jm: number; jd: number } {
  const { gy, gm, gd } = parseIsoDate(iso);
  return gregorianToJalali(gy, gm, gd);
}

export function addDaysIso(iso: string, deltaDays: number): string {
  const { gy, gm, gd } = parseIsoDate(iso);
  const d = new Date(Date.UTC(gy, gm - 1, gd + deltaDays));
  return toIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

// Returns 0 for Saturday (شنبه) ... 6 for Friday (جمعه)
export function getPersianWeekdayIndex(iso: string): number {
  const { gy, gm, gd } = parseIsoDate(iso);
  const jsDay = new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay(); // 0=Sun..6=Sat
  return (jsDay + 1) % 7;
}

export function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export const EN_WEEKDAYS = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
];

export const EN_WEEKDAYS_SHORT = ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'];

export const JALALI_MONTHS_EN = [
  'Farvardin',
  'Ordibehesht',
  'Khordad',
  'Tir',
  'Mordad',
  'Shahrivar',
  'Mehr',
  'Aban',
  'Azar',
  'Dey',
  'Bahman',
  'Esfand',
];

export function formatDualDate(iso: string, mode: CalendarMode, lang: Language = 'fa'): {
  primary: string;
  secondary: string;
  weekday: string;
  primaryDayNum: string;
  secondaryDayNum: string;
} {
  const { gy, gm, gd } = parseIsoDate(iso);
  const { jy, jm, jd } = gregorianToJalali(gy, gm, gd);
  const wIdx = getPersianWeekdayIndex(iso);
  const weekday = lang === 'en' ? EN_WEEKDAYS[wIdx] : PERSIAN_WEEKDAYS[wIdx];

  const jalaliFull =
    lang === 'en'
      ? `${jd} ${JALALI_MONTHS_EN[jm - 1]} ${jy}`
      : `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
  const gregorianFull = `${GREGORIAN_MONTHS_SHORT[gm - 1]} ${gd}, ${gy}`;

  if (mode === 'jalali-primary') {
    return {
      primary: jalaliFull,
      secondary: gregorianFull,
      weekday,
      primaryDayNum: lang === 'en' ? String(jd) : toPersianDigits(jd),
      secondaryDayNum: `${gd} ${GREGORIAN_MONTHS_SHORT[gm - 1]}`,
    };
  }
  return {
    primary: gregorianFull,
    secondary: jalaliFull,
    weekday,
    primaryDayNum: String(gd),
    secondaryDayNum:
      lang === 'en'
        ? `${jd} ${JALALI_MONTHS_EN[jm - 1].slice(0, 3)}`
        : `${toPersianDigits(jd)} ${JALALI_MONTHS[jm - 1].slice(0, 3)}`,
  };
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  return Math.round(
    (Date.UTC(b.gy, b.gm - 1, b.gd) - Date.UTC(a.gy, a.gm - 1, a.gd)) / 86400000
  );
}

/** A month view (in the primary calendar) anchored by a year/month pair. */
export interface MonthCursor {
  y: number;
  m: number;
}

export function monthCursorFor(iso: string, mode: CalendarMode): MonthCursor {
  if (mode === 'jalali-primary') {
    const j = isoToJalali(iso);
    return { y: j.jy, m: j.jm };
  }
  const g = parseIsoDate(iso);
  return { y: g.gy, m: g.gm };
}

export function shiftMonthCursor(c: MonthCursor, delta: number): MonthCursor {
  let m = c.m + delta;
  let y = c.y;
  while (m > 12) {
    m -= 12;
    y++;
  }
  while (m < 1) {
    m += 12;
    y--;
  }
  return { y, m };
}

export function monthDays(c: MonthCursor, mode: CalendarMode, lang: Language = 'fa'): { title: string; days: string[] } {
  const days: string[] = [];
  if (mode === 'jalali-primary') {
    const len = jalaliMonthLength(c.y, c.m);
    for (let d = 1; d <= len; d++) days.push(jalaliToIso(c.y, c.m, d));
    return {
      title:
        lang === 'en'
          ? `${JALALI_MONTHS_EN[c.m - 1]} ${c.y}`
          : `${JALALI_MONTHS[c.m - 1]} ${toPersianDigits(c.y)}`,
      days,
    };
  }
  const len = new Date(Date.UTC(c.y, c.m, 0)).getUTCDate();
  for (let d = 1; d <= len; d++) days.push(toIsoDate(c.y, c.m, d));
  return { title: `${GREGORIAN_MONTHS_SHORT[c.m - 1]} ${c.y}`, days };
}

export function getSaturdayOfWeek(iso: string): string {
  const idx = getPersianWeekdayIndex(iso);
  return addDaysIso(iso, -idx);
}
