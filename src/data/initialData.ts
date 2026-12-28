import type {
  AppState,
  FootballMatch,
  Holiday,
  MeasurementEntry,
  ShoppingItem,
  Supplement,
} from '../types';
import { jalaliToIso } from '../engine/jalali';

// Official Iranian 1405 public holidays (editable by user in app)
export const INITIAL_HOLIDAYS_1405: Holiday[] = [
  { date: jalaliToIso(1405, 1, 1), title: 'جشن نوروز', isOfficial: true },
  { date: jalaliToIso(1405, 1, 2), title: 'عید نوروز', isOfficial: true },
  { date: jalaliToIso(1405, 1, 3), title: 'عید نوروز', isOfficial: true },
  { date: jalaliToIso(1405, 1, 4), title: 'عید نوروز', isOfficial: true },
  { date: jalaliToIso(1405, 1, 12), title: 'روز جمهوری اسلامی', isOfficial: true },
  { date: jalaliToIso(1405, 1, 13), title: 'روز طبیعت', isOfficial: true },
  { date: jalaliToIso(1405, 3, 14), title: 'رحلت امام خمینی', isOfficial: true },
  { date: jalaliToIso(1405, 3, 15), title: 'قیام ۱۵ خرداد', isOfficial: true },
  { date: jalaliToIso(1405, 10, 2), title: 'ولادت حضرت علی (ع)', isOfficial: true },
  { date: jalaliToIso(1405, 10, 16), title: 'مبعث حضرت رسول (ص)', isOfficial: true },
  { date: jalaliToIso(1405, 11, 4), title: 'نیمه شعبان', isOfficial: true },
  { date: jalaliToIso(1405, 11, 22), title: 'پیروزی انقلاب اسلامی', isOfficial: true },
  { date: jalaliToIso(1405, 12, 29), title: 'ملی شدن صنعت نفت', isOfficial: true },
];

export const DEFAULT_QUICK_HABITS = [
  { id: 'exercise', label: 'ورزش', emoji: '🏃' },
  { id: 'book', label: 'مطالعه', emoji: '📖' },
  { id: 'podcast', label: 'پادکست', emoji: '🎧' },
];

export const DEFAULT_ACTIVITY_TYPES = [
  { type: 'football' as const, label: 'فوتبال', emoji: '⚽', defaultDuration: 120, mealsCompatible: true },
  { type: 'game' as const, label: 'گیم', emoji: '🎮', defaultDuration: 90, mealsCompatible: false },
  { type: 'movie' as const, label: 'فیلم / سریال', emoji: '🎬', defaultDuration: 120, mealsCompatible: true },
  { type: 'guest' as const, label: 'مهمانی', emoji: '🍽️', defaultDuration: 180, mealsCompatible: true },
  { type: 'outing' as const, label: 'بیرون رفتن', emoji: '🚶', defaultDuration: 150, mealsCompatible: false },
  { type: 'gym' as const, label: 'باشگاه / ورزش', emoji: '🏋️', defaultDuration: 90, mealsCompatible: false },
  { type: 'shopping' as const, label: 'خرید', emoji: '🛒', defaultDuration: 60, mealsCompatible: false },
  { type: 'doctor' as const, label: 'دکتر / کار اداری', emoji: '🩺', defaultDuration: 90, mealsCompatible: false },
];

export const INITIAL_SUPPLEMENTS: Supplement[] = [];
export const INITIAL_BARCA_MATCHES: FootballMatch[] = [];
export const INITIAL_NON_FOOD: ShoppingItem[] = [];
export const INITIAL_MEASUREMENTS: MeasurementEntry[] = [];

export const INITIAL_STATE: AppState = {
  version: 2,
  settings: {
    onboarded: false,
    tourDone: false,
    language: 'fa',
    profileName: '',
    tagline: 'برنامه شخصی و آرامش روزانه',
    age: undefined,
    heightCm: undefined,
    calendarMode: 'jalali-primary',
    themeMode: 'system',
    colorTheme: 'ocean',
    scheduleStyle: 'timed',
    enabledModules: {
      work: true,
      football: false,
      diet: true,
      supplements: false,
      shopping: true,
      health: true,
      reports: true,
    },
    notificationsEnabled: true,
    quickHabits: DEFAULT_QUICK_HABITS,
    activityTypes: DEFAULT_ACTIVITY_TYPES,
    monthlyTargetHours: 176,
    workCycleStartDay: 1,
    defaultCheckIn: '09:00',
    leaveMonthlyAllowance: 20,
    leaveInitialBalance: 0,
    leaveStartIso: jalaliToIso(1405, 10, 1),
  },
  dietPlan: null,
  pendingDietPlan: null,
  archivedDietPlans: [],
  supplements: INITIAL_SUPPLEMENTS,
  holidays: INITIAL_HOLIDAYS_1405,
  footballMatches: INITIAL_BARCA_MATCHES,
  workLogs: {},
  weeklyWorkPlans: {},
  workScheduleRanges: [],
  closedCycles: {},
  mealPlans: {},
  dayLogs: {},
  foodShopping: [],
  nonFoodShopping: INITIAL_NON_FOOD,
  measurements: INITIAL_MEASUREMENTS,
};
