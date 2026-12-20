import type { AppState, MealSlot, Supplement, SupplementFrequency } from '../types';
import { daysBetween, getPersianWeekdayIndex, isoToJalali } from './jalali';

export const FREQUENCY_LABELS: Record<SupplementFrequency, string> = {
  daily_morning: 'هر روز صبح',
  daily_lunch: 'هر روز با ناهار',
  daily_dinner: 'هر روز با شام',
  twice_daily: 'روزی ۲ بار (هر ۱۲ ساعت)',
  every_other_day: 'یک روز در میان',
  weekly: 'هفته‌ای یک بار',
  monthly: 'ماهی یک بار',
};

export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'صبحانه',
  lunch: 'ناهار',
  dinner: 'شام',
};

/** Which meal slots this supplement must be taken with on the given date. */
export function dosesForDate(sup: Supplement, iso: string): MealSlot[] {
  switch (sup.frequency) {
    case 'daily_morning':
      return ['breakfast'];
    case 'daily_lunch':
      return ['lunch'];
    case 'daily_dinner':
      return ['dinner'];
    case 'twice_daily':
      return ['breakfast', 'dinner'];
    case 'every_other_day':
      return Math.abs(daysBetween(sup.anchorDate, iso)) % 2 === 0 ? [sup.slot] : [];
    case 'weekly':
      return getPersianWeekdayIndex(iso) === getPersianWeekdayIndex(sup.anchorDate) ? [sup.slot] : [];
    case 'monthly': {
      const day = sup.monthDay ?? isoToJalali(sup.anchorDate).jd;
      return isoToJalali(iso).jd === day ? [sup.slot] : [];
    }
    default:
      return [];
  }
}

export function dosesPerMonth(sup: Supplement): number {
  switch (sup.frequency) {
    case 'twice_daily':
      return 60;
    case 'every_other_day':
      return 15;
    case 'weekly':
      return 5;
    case 'monthly':
      return 1;
    default:
      return 30;
  }
}

/** "مولتی‌ویتامین، گرین تیدین" for a meal slot on a date. */
export function supplementNamesForSlot(state: AppState, iso: string, slot: MealSlot): string[] {
  return state.supplements.filter((s) => dosesForDate(s, iso).includes(slot)).map((s) => s.name);
}

export function frequencyDescription(sup: Supplement): string {
  const base = FREQUENCY_LABELS[sup.frequency];
  if (sup.frequency === 'every_other_day' || sup.frequency === 'weekly' || sup.frequency === 'monthly') {
    return `${base} · با ${SLOT_LABELS[sup.slot]}`;
  }
  if (sup.frequency === 'twice_daily') return `${base} · صبحانه و شام`;
  return base;
}
