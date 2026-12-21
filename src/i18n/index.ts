import type { Language } from '../types';
import { toPersianDigits } from '../engine/jalali';

const DICT = {
  appName: { fa: 'برنامه', en: 'Barnameh' },
  navToday: { fa: 'امروز', en: 'Today' },
  navCalendar: { fa: 'تقویم', en: 'Calendar' },
  navFootball: { fa: 'فوتبال', en: 'Football' },
  navWeek: { fa: 'هفته', en: 'Week' },
  navMore: { fa: 'بیشتر', en: 'More' },
  changePlan: { fa: 'تغییر در برنامه', en: 'Adjust Plan' },
  backToToday: { fa: 'بازگشت به امروز', en: 'Back to Today' },
  today: { fa: 'امروز', en: 'Today' },
  importantTasks: { fa: 'کارهای مهم امروز', en: 'Key Tasks Today' },
  daySchedule: { fa: 'برنامه روز', en: 'Daily Schedule' },
  waterToday: { fa: 'آب امروز', en: 'Water Today' },
  quickDaily: { fa: 'ثبت سریع روزانه', en: 'Quick Daily Habits' },
  supplementsToday: { fa: 'مکمل‌های امروز', en: 'Supplements Today' },
  tabShopping: { fa: 'خرید', en: 'Shopping' },
  tabDiet: { fa: 'برنامه غذایی', en: 'Diet Plan' },
  tabWork: { fa: 'کار و مرخصی', en: 'Work & Leave' },
  tabReports: { fa: 'گزارش و PDF', en: 'Reports & PDF' },
  tabHealth: { fa: 'سلامت و مکمل', en: 'Health & Weight' },
  tabSettings: { fa: 'شخصی‌سازی و تنظیمات', en: 'Settings & Customize' },
  languageLabel: { fa: 'زبان اپ (Language)', en: 'App Language' },
  templatesTitle: { fa: 'ویرایشگر قالب‌های روزانه', en: 'Daily Template Editor' },
  workdayTemplate: { fa: 'قالب روز کاری', en: 'Workday Template' },
  offdayTemplate: { fa: 'قالب روز تعطیل', en: 'Off-day Template' },
  addBlock: { fa: 'افزودن بخش جدید', en: 'Add Block' },
  savePreset: { fa: 'ذخیره به عنوان قالب جدید', en: 'Save as Preset' },
  savedPresets: { fa: 'قالب‌های ذخیره‌شده', en: 'Saved Presets' },
  resetTemplate: { fa: 'بازگشت به قالب پیش‌فرض عمومی', en: 'Reset to Default Template' },
  apply: { fa: 'اعمال', en: 'Apply' },
  delete: { fa: 'حذف', en: 'Delete' },
  checkable: { fa: 'تیک‌خوردنی (کار مهم)', en: 'Checkable (Key Task)' },
  watchable: { fa: 'مجاز حین فوتبال/فیلم', en: 'Allowed During Match/Movie' },
  skipTour: { fa: 'رد کردن', en: 'Skip' },
  next: { fa: 'بعدی', en: 'Next' },
  prev: { fa: 'قبلی', en: 'Previous' },
  startApp: { fa: 'شروع استفاده از برنامه!', en: 'Start Using Barnameh!' },
  viewTourAgain: { fa: 'مشاهده مجدد تور راهنمای اپ', en: 'Replay Guided Tour' },
} as const;

export type I18nKey = keyof typeof DICT;

export function t(lang: Language | undefined, key: I18nKey): string {
  return DICT[key][lang === 'en' ? 'en' : 'fa'];
}

export function fmtNum(val: string | number, lang: Language | undefined): string {
  return lang === 'en' ? String(val) : toPersianDigits(val);
}
