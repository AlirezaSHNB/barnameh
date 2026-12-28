import type { DayType, Language, MealSlot } from '../types';
import { toPersianDigits } from '../engine/jalali';

const DICT = {
  appName: { fa: 'Barnameh', en: 'Barnameh' },
  navToday: { fa: 'امروز', en: 'Today' },
  navCalendar: { fa: 'تقویم', en: 'Calendar' },
  navFootball: { fa: 'فوتبال', en: 'Football' },
  navWeek: { fa: 'هفته', en: 'Week' },
  navMore: { fa: 'بیشتر', en: 'More' },
  changePlan: { fa: 'تغییر برنامه', en: 'Adjust Plan' },
  backToToday: { fa: 'بازگشت به امروز', en: 'Back to Today' },
  today: { fa: 'امروز', en: 'Today' },
  tomorrow: { fa: 'فردا', en: 'Tomorrow' },
  importantTasks: { fa: 'کارهای مهم امروز', en: 'Key Tasks' },
  daySchedule: { fa: 'برنامه روز', en: 'Daily Timeline' },
  waterToday: { fa: 'آب امروز', en: 'Water' },
  litersUnit: { fa: 'لیتر', en: 'L' },
  quickDaily: { fa: 'عادت‌های سریع', en: 'Quick Habits' },
  supplementsToday: { fa: 'مکمل‌های امروز', en: 'Supplements' },
  doses: { fa: 'دوز', en: 'doses' },
  nowInPlan: { fa: 'الان در برنامه', en: 'Now' },
  upNext: { fa: 'برنامه بعدی', en: 'Up Next' },
  freeDayMsg: { fa: 'روزت کاملاً آزاد است', en: 'Your day is wide open' },
  workHours: { fa: 'ساعت کار', en: 'Work Hours' },
  suggestedExit: { fa: 'خروج پیشنهادی', en: 'Suggested Exit' },
  checkIn: { fa: 'ورود', en: 'Check-in' },
  checkOut: { fa: 'خروج', en: 'Check-out' },
  nowBtn: { fa: 'الان', en: 'Now' },
  logCheckIn: { fa: 'ثبت ورود', en: 'Set start' },
  logCheckOut: { fa: 'ثبت خروج', en: 'Set end' },
  remainingAvg: { fa: 'میانگین باقی‌مانده', en: 'Remaining avg' },
  workedToday: { fa: 'کارکرد امروز', en: 'Worked' },
  appliedChanges: { fa: 'تغییرات امروز', en: 'Applied Changes' },
  matchToday: { fa: 'امروز بازی داریم', en: 'Match Day' },
  tbdMatchHint: { fa: 'ساعت دقیق هنوز اعلام نشده (از بخش فوتبال ثبت کن)', en: 'Kickoff time TBD (edit in Football tab)' },
  adjustForMatch: { fa: 'تنظیم برای بازی', en: 'Fit Match' },
  strictBadge: { fa: 'سفت', en: 'Fixed' },
  coreBadge: { fa: 'ثابت', en: 'Core' },
  adjustedBadge: { fa: 'تنظیم‌شده', en: 'Adjusted' },
  until: { fa: 'تا', en: '–' },
  jalaliGregorian: { fa: 'شمسی / میلادی', en: 'Jalali / Greg' },
  gregorianJalali: { fa: 'میلادی / شمسی', en: 'Greg / Jalali' },
  holiday: { fa: 'تعطیل رسمی / جمعه', en: 'Holiday / Fri' },
  leave: { fa: 'مرخصی', en: 'Leave' },
  missingMeal: { fa: 'وعده ناقص', en: 'Unplanned meal' },
  lunchLabel: { fa: 'ناهار', en: 'Lunch' },
  notSelected: { fa: 'انتخاب نشده', en: 'Not set' },
  dayTasksCount: { fa: 'کارهای روز', en: 'Scheduled items' },
  itemsUnit: { fa: 'مورد', en: 'items' },
  openDayPlan: { fa: 'باز کردن برنامه این روز', en: 'Open Full Day' },
  footballTitle: { fa: 'برنامه فوتبال‌ها', en: 'Football Fixtures' },
  footballSubtitle: { fa: 'بازی‌های فصل و مسابقات شخصی تو', en: 'Season fixtures & your custom matches' },
  matchesUnit: { fa: 'بازی', en: 'matches' },
  upcoming: { fa: 'پیش‌رو', en: 'Upcoming' },
  all: { fa: 'همه', en: 'All' },
  addMatch: { fa: 'افزودن بازی', en: 'Add Match' },
  appliedInDay: { fa: 'اعمال‌شده (مشاهده)', en: 'Applied (View)' },
  applyToDay: { fa: 'اعمال در برنامه روز', en: 'Fit into Day' },
  weekPlanner: { fa: 'برنامه‌ریزی هفته', en: 'Weekly Planner' },
  weeklyWorkTitle: { fa: 'ساعت ورود و خروج هفته', en: 'Weekly Work Defaults' },
  weeklyWorkDesc: { fa: 'قبل از شروع هفته ست کن تا کل هفته خودکار تنظیم شود.', en: 'Set before the week starts to auto-plan all workdays.' },
  nextWeekBtn: { fa: 'هفته بعد', en: 'Next Week' },
  defaultWeekIn: { fa: 'ورود پیش‌فرض هفته', en: 'Default Check-in' },
  defaultWeekOut: { fa: 'خروج پیش‌فرض هفته', en: 'Default Check-out' },
  monthlyAvgPlaceholder: { fa: 'بر اساس میانگین ماه', en: 'Based on monthly avg' },
  dayOverrideLabel: { fa: 'تنظیم خاص برای', en: 'Override for' },
  dayIn: { fa: 'ورود این روز', en: 'Day check-in' },
  dayOut: { fa: 'خروج این روز', en: 'Day check-out' },
  sameAsWeek: { fa: 'مثل هفته', en: 'Same as week' },
  breakfast: { fa: 'صبحانه', en: 'Breakfast' },
  lunchInputLabel: { fa: 'ناهار (شرکت یا رژیم)', en: 'Lunch (Office or Diet)' },
  morningSnack: { fa: 'میان‌وعده صبح', en: 'Morning Snack' },
  eveningSnack: { fa: 'میان‌وعده عصر', en: 'Afternoon Snack' },
  dinner: { fa: 'شام', en: 'Dinner' },
  lateNight: { fa: 'وعده آخر شب', en: 'Late-Night Snack' },
  perishableWarn: { fa: 'شرکت یخچال ندارد؛ برای عصر گزینه ماندگار بردار.', en: 'No fridge at work — pick a non-perishable snack.' },
  pickTime: { fa: 'انتخاب ساعت', en: 'Pick time' },
  hourLabel: { fa: 'ساعت', en: 'Hour' },
  minuteLabel: { fa: 'دقیقه', en: 'Minute' },
  clear: { fa: 'پاک کردن', en: 'Clear' },
  cancel: { fa: 'انصراف', en: 'Cancel' },
  save: { fa: 'ذخیره', en: 'Save' },
  tabShopping: { fa: 'خرید', en: 'Shopping' },
  tabDiet: { fa: 'رژیم', en: 'Diet' },
  tabWork: { fa: 'کار و مرخصی', en: 'Work' },
  tabReports: { fa: 'گزارش و PDF', en: 'Reports' },
  tabHealth: { fa: 'سلامت', en: 'Health' },
  tabSettings: { fa: 'تنظیمات', en: 'Settings' },
  languageLabel: { fa: 'زبان اپ (Language)', en: 'App Language' },
  themeModeLabel: { fa: 'حالت روشنایی', en: 'Appearance' },
  systemMode: { fa: 'خودکار', en: 'System' },
  lightMode: { fa: 'روشن', en: 'Light' },
  darkMode: { fa: 'تیره', en: 'Dark' },
  calendarModeLabel: { fa: 'تقویم اصلی', en: 'Primary Calendar' },
  themeSectionTitle: { fa: 'ظاهر، تم و پروفایل', en: 'Appearance, Themes & Profile' },
  chooseTheme: { fa: 'انتخاب تم (رنگ + سبک کارت و فضا):', en: 'Choose Theme (Colors + Surface & Style):' },
  profileNameLabel: { fa: 'نام کاربر', en: 'Your Name' },
  taglineLabel: { fa: 'شعار / زیرعنوان', en: 'Tagline' },
  modulesTitle: { fa: 'بخش‌های فعال اپ', en: 'Active Modules' },
  modulesDesc: { fa: 'بخش‌هایی که نیاز نداری خاموش کن تا اپ خلوت و ساده بماند.', en: 'Hide modules you do not need to keep the app minimal.' },
  active: { fa: 'فعال', en: 'On' },
  inactive: { fa: 'خاموش', en: 'Off' },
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
  notificationsTitle: { fa: 'یادآورهای محلی (نوتیفیکیشن)', en: 'Local Notifications' },
  testNotification: { fa: 'ارسال نوتیفیکیشن تست', en: 'Send Test Notification' },
  plannedNotifs: { fa: 'یادآور زمان‌بندی‌شده (امروز و فردا)', en: 'scheduled reminders (today & tomorrow)' },
} as const;

export type I18nKey = keyof typeof DICT;

export function t(lang: Language | undefined, key: I18nKey): string {
  return DICT[key][lang === 'en' ? 'en' : 'fa'];
}

export function fmtNum(val: string | number, lang: Language | undefined): string {
  return lang === 'en' ? String(val) : toPersianDigits(val);
}

export function dayTypeLabel(dt: DayType, lang: Language | undefined): string {
  const isEn = lang === 'en';
  switch (dt) {
    case 'workday':
      return isEn ? 'Workday' : 'روز کاری';
    case 'thursday':
      return isEn ? 'Free Thursday' : 'پنجشنبه آزاد';
    case 'friday':
      return isEn ? 'Relaxed Friday' : 'جمعه آرام';
    case 'holiday':
      return isEn ? 'Public Holiday' : 'تعطیل رسمی';
    case 'leave':
      return isEn ? 'Day Off (Leave)' : 'مرخصی روزانه';
  }
}

export function slotLabel(slot: MealSlot, lang: Language | undefined): string {
  const isEn = lang === 'en';
  if (slot === 'breakfast') return isEn ? 'Breakfast' : 'صبحانه';
  if (slot === 'lunch') return isEn ? 'Lunch' : 'ناهار';
  return isEn ? 'Dinner' : 'شام';
}
