export type CalendarMode = 'jalali-primary' | 'gregorian-primary';
export type Language = 'fa' | 'en';
export type ThemeMode = 'system' | 'light' | 'dark';
export type ScheduleStyle = 'timed' | 'relaxed';
export type ColorTheme =
  | 'ocean'
  | 'emerald'
  | 'blaugrana'
  | 'violet'
  | 'rose'
  | 'teal'
  | 'amber'
  | 'indigo'
  | 'forest'
  | 'slate';
export type DayType = 'workday' | 'thursday' | 'friday' | 'holiday' | 'leave';

export interface EnabledModules {
  work: boolean;
  football: boolean;
  diet: boolean;
  supplements: boolean;
  shopping: boolean;
  health: boolean;
  reports: boolean;
}

export interface QuickHabitDef {
  id: string;
  label: string;
  emoji: string;
}

export interface ActivityTypeDef {
  type: KnownItemType;
  label: string;
  emoji: string;
  defaultDuration: number;
  mealsCompatible: boolean;
}

export interface CustomTemplateBlock {
  id: string;
  title: string;
  subtitle?: string;
  time: string; // HH:MM
  duration: number;
  category: BlockCategory;
  checkable?: boolean;
  watchable?: boolean;
  timeLabel?: string;
}

export interface CustomProfileTemplates {
  workday?: CustomTemplateBlock[];
  offday?: CustomTemplateBlock[];
}

export interface SavedTemplatePreset {
  id: string;
  name: string;
  templates: CustomProfileTemplates;
}

export type DietCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'lateNight';

export interface DietItem {
  id: string;
  title: string;
  details: string;
  perishable?: boolean;
  ingredients: string[];
}

export interface DietPlan {
  id: string;
  title: string;
  dietitian?: string;
  startDate?: string; // ISO
  effectiveFrom?: string; // ISO date from which this plan becomes active (default: tomorrow when replacing)
  archivedAt?: string; // ISO date when deactivated
  durationDays?: number;
  rules: string[];
  updatedAt: string;
  items: Record<DietCategory, DietItem[]>;
}

export interface ClosedCycle {
  cycleKey: string; // e.g. "1405-10"
  label: string;
  startIso: string;
  endIso: string;
  requiredHours: number;
  workedHours: number;
  leaveHours: number;
  creditedHours: number;
  balanceHours: number; // credited - required (overtime / deficit)
  closedAt: string; // ISO
}

export type SupplementFrequency =
  | 'daily_morning'
  | 'daily_lunch'
  | 'daily_dinner'
  | 'twice_daily'
  | 'every_other_day'
  | 'weekly'
  | 'monthly';

export type MealSlot = 'breakfast' | 'lunch' | 'dinner';

export interface Supplement {
  id: string;
  name: string;
  frequency: SupplementFrequency;
  slot: MealSlot; // used by every_other_day / weekly / monthly
  anchorDate: string; // ISO date the cycle is counted from
  monthDay?: number; // Jalali day of month for "monthly"
  note?: string;
  stockCount: number;
  lowStockThreshold: number;
}

export interface FootballMatch {
  id: string;
  date: string; // ISO (Iran local date)
  time: string; // HH:MM Iran time, or 'TBD'
  competition: string;
  home: string;
  away: string;
  timeConfirmed: boolean;
  durationMinutes: number;
}

export interface Holiday {
  date: string;
  title: string;
  isOfficial: boolean;
}

export interface WorkLog {
  date: string;
  checkIn?: string;
  checkOut?: string;
  plannedExit?: string;
  leaveHours?: number; // 8 = full day
  leavePosition?: 'full' | 'start' | 'end';
}

export interface WeeklyWorkSchedule {
  weekStartIso: string; // Saturday ISO of that week
  defaultCheckIn?: string; // HH:MM
  defaultCheckOut?: string; // HH:MM
  dayOverrides?: Record<number, { checkIn?: string; checkOut?: string }>; // 0=Sat..4=Wed
}

export interface WorkScheduleRange {
  id: string;
  startIso: string;
  endIso: string;
  checkIn?: string;
  checkOut?: string;
  label?: string;
}

export interface MealSelection {
  breakfastId?: string;
  lunchNote?: string;
  morningSnackId?: string;
  eveningSnackId?: string;
  dinnerId?: string;
  lateNightId?: string;
}

export type BlockCategory =
  | 'core'
  | 'meal'
  | 'commute'
  | 'work'
  | 'health'
  | 'leisure'
  | 'sleep'
  | 'football'
  | 'custom';

export type BlockFlex = 'anchor' | 'movable' | 'optional';

export type BlockRole =
  | 'wake'
  | 'breakfast'
  | 'commute'
  | 'work'
  | 'snack1'
  | 'lunch'
  | 'snack2'
  | 'walk'
  | 'milk'
  | 'exercise'
  | 'shower'
  | 'dinner'
  | 'free'
  | 'lateSnack'
  | 'sleepRoutine'
  | 'sleep'
  | 'book'
  | 'prep'
  | 'move'
  | 'change'
  | 'info';

export interface PlanBlock {
  id: string;
  role: BlockRole;
  title: string;
  subtitle?: string;
  start: number; // minutes from 00:00 of this day (may exceed 1440)
  duration: number; // minutes
  category: BlockCategory;
  flex: BlockFlex;
  watchable?: boolean; // can be done while watching football / a movie
  fixedCore?: boolean;
  strict?: boolean;
  timeLabel?: string; // e.g. "۰۹:۰۰ تا ۱۰:۰۰" for relaxed days
  adjusted?: boolean;
  changeId?: string;
  matchId?: string;
}

export interface BlockAdjustment {
  start?: number;
  duration?: number;
  removed?: boolean;
}

export interface TemplateParams {
  exitTime?: string;
  walkDuration?: number;
  lateSleep?: boolean;
  niloufarDuringWalk?: boolean;
  checkInShift?: number; // minutes (hourly leave at start of day)
}

export type KnownItemType =
  | 'football'
  | 'game'
  | 'gym'
  | 'guest'
  | 'outing'
  | 'movie'
  | 'shopping'
  | 'doctor'
  | 'custom';

export interface DayChange {
  id: string;
  kind: 'add' | 'remove' | 'leave' | 'exit';
  title: string;
  itemType?: KnownItemType;
  start?: number;
  end?: number;
  compatibleWithMeals?: boolean;
  targetBlockId?: string;
  matchId?: string;
  leaveHours?: number;
  leavePosition?: 'full' | 'start' | 'end';
  adjustments: Record<string, BlockAdjustment>;
  params?: TemplateParams;
  prevParams?: TemplateParams;
  optionTitle: string;
}

export interface DayLog {
  date: string;
  completedTaskIds: string[];
  waterLiters: number;
  metroWalkFast: boolean | null;
  exerciseDone: boolean;
  bookDone: boolean;
  podcastDone: boolean;
  doneHabits?: string[]; // dynamic quick habit IDs
  takenDoses: string[]; // `${supplementId}:${slot}`
  changes: DayChange[];
  params?: TemplateParams;
  sleepEarlyRecommended?: boolean;
  noCaffeineAfter15?: boolean;
  mood?: 'great' | 'okay' | 'low';
  dailyNote?: string;
}

export interface DiffLine {
  title: string;
  type: 'moved' | 'shortened' | 'removed' | 'extended' | 'info';
  from?: string;
  to?: string;
  text?: string;
}

export interface Proposal {
  id: string;
  title: string;
  description: string;
  diffs: DiffLine[];
  adjustments: Record<string, BlockAdjustment>;
  params?: TemplateParams;
  resultingSleep?: number;
  askNextDay?: boolean;
  warning?: string;
}

export interface FoodShoppingItem {
  id: string;
  item: string;
  amount: string;
  category: string;
  have: boolean;
}

export interface ShoppingItem {
  id: string;
  title: string;
  checked: boolean;
}

export interface MeasurementEntry {
  id: string;
  dateIso: string;
  weight: number;
  bmi: number;
  adherencePct?: number; // 0-100 diet adherence %
  note?: string; // optional short weekly note
  chest?: number;
  arm?: number;
  forearm?: number;
  waist?: number;
  navel?: number;
  hip?: number;
  thigh?: number;
  calf?: number;
}

export interface AppSettings {
  onboarded: boolean;
  tourDone?: boolean;
  language?: Language;
  profileName: string;
  tagline: string;
  age?: number;
  heightCm?: number;
  calendarMode: CalendarMode;
  themeMode: ThemeMode;
  colorTheme: ColorTheme;
  scheduleStyle?: ScheduleStyle;
  enabledModules: EnabledModules;
  notificationsEnabled?: boolean;
  quickHabits: QuickHabitDef[];
  activityTypes: ActivityTypeDef[];
  customTemplates?: CustomProfileTemplates;
  savedTemplatePresets?: SavedTemplatePreset[];
  monthlyTargetHours: number;
  workCycleStartDay?: number; // 1 = 1st..end of Jalali month, 26 = 26th..25th, etc.
  defaultCheckIn: string;
  leaveMonthlyAllowance: number; // hours per month (20)
  leaveInitialBalance: number; // hours available at leaveStartIso
  leaveStartIso: string; // first work-cycle counted for leave accrual
}

export interface DietHistoryEntry {
  id: string;
  title: string;
  updatedAt: string;
}

export interface AppState {
  version: 2;
  settings: AppSettings;
  dietPlan: DietPlan | null;
  pendingDietPlan?: DietPlan | null; // Scheduled to activate from tomorrow
  archivedDietPlans: DietPlan[];
  supplements: Supplement[];
  holidays: Holiday[];
  footballMatches: FootballMatch[];
  workLogs: Record<string, WorkLog>;
  weeklyWorkPlans?: Record<string, WeeklyWorkSchedule>;
  workScheduleRanges?: WorkScheduleRange[];
  closedCycles: Record<string, ClosedCycle>;
  mealPlans: Record<string, MealSelection>;
  dayLogs: Record<string, DayLog>;
  foodShopping: FoodShoppingItem[];
  nonFoodShopping: ShoppingItem[];
  measurements: MeasurementEntry[];
}
