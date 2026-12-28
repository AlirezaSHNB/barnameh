import type {
  ActivityTypeDef,
  BlockCategory,
  ColorTheme,
  CustomProfileTemplates,
  CustomTemplateBlock,
  EnabledModules,
  QuickHabitDef,
} from '../types';

export interface ImportedProfile {
  profileName: string;
  tagline: string;
  colorTheme: ColorTheme;
  enabledModules: Partial<EnabledModules>;
  quickHabits: QuickHabitDef[];
  activityTypes: ActivityTypeDef[];
  customTemplates?: CustomProfileTemplates;
}

export interface ThemeMeta {
  id: ColorTheme;
  label: string;
  labelEn: string;
  vibeFa: string;
  vibeEn: string;
  primary: string;
  secondary: string;
  surface: string;
  radius: string;
}

export const COLOR_THEMES: ThemeMeta[] = [
  { id: 'ocean', label: 'اقیانوسی آرام', labelEn: 'Calm Ocean', vibeFa: 'گرد و نرم', vibeEn: 'Soft Rounded', primary: '#1D4ED8', secondary: '#0284C7', surface: '#F2F7FC', radius: '16px' },
  { id: 'emerald', label: 'یشمی سلامت', labelEn: 'Wellness Emerald', vibeFa: 'تازه و متعادل', vibeEn: 'Fresh Balanced', primary: '#047857', secondary: '#0D9488', surface: '#F2F9F6', radius: '14px' },
  { id: 'blaugrana', label: 'سرمه‌ای و اناری', labelEn: 'Blaugrana Club', vibeFa: 'ورزشی و راه‌راه', vibeEn: 'Sport Stripes', primary: '#004D98', secondary: '#A50044', surface: '#F4F5FA', radius: '12px' },
  { id: 'violet', label: 'بنفش شیشه‌ای', labelEn: 'Velvet Violet', vibeFa: 'گرد و لطیف', vibeEn: 'Plush Curves', primary: '#6D28D9', secondary: '#C026D3', surface: '#F7F4FD', radius: '18px' },
  { id: 'rose', label: 'رز و مرجانی', labelEn: 'Rose Quartz', vibeFa: 'نرم و گرم', vibeEn: 'Warm & Soft', primary: '#BE123C', secondary: '#F43F5E', surface: '#FDF5F7', radius: '18px' },
  { id: 'teal', label: 'فیروزه‌ای مدرن', labelEn: 'Modern Teal', vibeFa: 'شفاف و تمیز', vibeEn: 'Crisp & Clean', primary: '#0F766E', secondary: '#0891B2', surface: '#F1FAFA', radius: '13px' },
  { id: 'amber', label: 'کهربایی کاغذی', labelEn: 'Warm Paper', vibeFa: 'کرمی و دنج', vibeEn: 'Cozy Cream', primary: '#B45309', secondary: '#EA580C', surface: '#FBF7F0', radius: '13px' },
  { id: 'indigo', label: 'نیلی شب', labelEn: 'Midnight Indigo', vibeFa: 'تراش‌خورده', vibeEn: 'Sharp Editorial', primary: '#4338CA', secondary: '#6366F1', surface: '#F3F4FB', radius: '10px' },
  { id: 'forest', label: 'جنگل ارگانیک', labelEn: 'Organic Forest', vibeFa: 'طبیعی و آرام', vibeEn: 'Botanical Calm', primary: '#15803D', secondary: '#4D7C0F', surface: '#F4F7F2', radius: '15px' },
  { id: 'slate', label: 'مینیمال ذغالی', labelEn: 'Minimal Mono', vibeFa: 'معماری و تخت', vibeEn: 'Flat Architectural', primary: '#1E293B', secondary: '#475569', surface: '#F6F7F8', radius: '8px' },
];

export const AI_PROFILE_PROMPT = `من می‌خواهم اپ «برنامه» (Barnameh) را دقیقاً برای سبک زندگی خودم شخصی‌سازی کنم.
جواب سوالات زیر مشخصات من است:
۱. شغل یا وضعیت من (شاغل، دانشجو، فریلنسر، ساعت کار و مسیر رفت‌وآمد): [پاسخ من]
۲. ساعت بیداری و خواب در روزهای عادی و آخر هفته: [پاسخ من]
۳. ورزش، عادت‌های روزانه و تفریحات مهم من (کتاب، گیم، پادکست، مدیتیشن، فوتبال و...): [پاسخ من]
۴. آیا رژیم غذایی یا مکمل دارم؟ وعده‌های مهم من چه ساعتی هستند؟: [پاسخ من]
۵. چه بخش‌هایی را در اپ نیاز دارم؟ (کار و مرخصی / فوتبال / رژیم / مکمل / خرید / سلامت / گزارش): [پاسخ من]

لطفاً بر اساس پاسخ‌های بالا، فقط یک JSON خالص (بدون متن اضافه) دقیقاً با ساختار زیر بساز:
{
  "profileName": "نام کاربر",
  "tagline": "شعار کوتاه",
  "colorTheme": "ocean | emerald | blaugrana | violet | rose | teal | amber | indigo | forest | slate",
  "enabledModules": {
    "work": true,
    "football": false,
    "diet": true,
    "supplements": false,
    "shopping": true,
    "health": true,
    "reports": true
  },
  "quickHabits": [
    { "id": "h1", "label": "ورزش", "emoji": "🏃" },
    { "id": "h2", "label": "مطالعه", "emoji": "📖" },
    { "id": "h3", "label": "پادکست", "emoji": "🎧" }
  ],
  "activityTypes": [
    { "type": "custom", "label": "فیلم", "emoji": "🎬", "defaultDuration": 120, "mealsCompatible": true },
    { "type": "custom", "label": "باشگاه", "emoji": "🏋️", "defaultDuration": 90, "mealsCompatible": false }
  ],
  "workdayBlocks": [
    { "title": "بیدار شدن و آب", "time": "07:30", "duration": 20, "category": "core", "checkable": false },
    { "title": "کار یا مطالعه اصلی", "time": "09:00", "duration": 180, "category": "work", "checkable": false },
    { "title": "ورزش روزانه", "time": "18:30", "duration": 45, "category": "health", "checkable": true },
    { "title": "شام", "time": "20:30", "duration": 30, "category": "meal", "watchable": true },
    { "title": "خواب", "time": "23:30", "duration": 0, "category": "sleep" }
  ],
  "offdayBlocks": [
    { "title": "بیدار شدن آزاد", "time": "09:30", "timeLabel": "۰۹:۰۰ تا ۱۰:۳۰", "duration": 20, "category": "core" },
    { "title": "ورزش یا پیاده‌روی", "time": "17:30", "duration": 45, "category": "health", "checkable": true },
    { "title": "خواب", "time": "00:30", "timeLabel": "۰۰:۰۰ تا ۰۱:۳۰", "duration": 0, "category": "sleep" }
  ]
}`;

const VALID_THEMES: ColorTheme[] = [
  'ocean',
  'emerald',
  'blaugrana',
  'violet',
  'rose',
  'teal',
  'amber',
  'indigo',
  'forest',
  'slate',
];
const VALID_CATS: BlockCategory[] = [
  'core',
  'meal',
  'commute',
  'work',
  'health',
  'leisure',
  'sleep',
  'football',
  'custom',
];

function extractJson(raw: string): string {
  const t = raw.trim();
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  return a !== -1 && b > a ? t.slice(a, b + 1) : t;
}

function parseBlocks(raw: unknown, prefix: string): CustomTemplateBlock[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return raw
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x, i) => ({
      id: `${prefix}-${i}`,
      title: String(x.title ?? '').trim() || `کار ${i + 1}`,
      subtitle: x.subtitle ? String(x.subtitle).trim() : undefined,
      time: /^\d{1,2}:\d{2}$/.test(String(x.time ?? '')) ? String(x.time) : '09:00',
      duration: Math.max(0, Number(x.duration) || 0),
      category: VALID_CATS.includes(x.category as BlockCategory)
        ? (x.category as BlockCategory)
        : 'core',
      checkable: Boolean(x.checkable),
      watchable: Boolean(x.watchable),
      timeLabel: x.timeLabel ? String(x.timeLabel).trim() : undefined,
    }));
}

export function parseProfileImport(rawText: string): ImportedProfile {
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(extractJson(rawText));
  } catch {
    throw new Error('فرمت JSON معتبر نیست. مطمئن شو خروجی کامل JSON را پیست کرده‌ای.');
  }

  const colorTheme = VALID_THEMES.includes(obj.colorTheme as ColorTheme)
    ? (obj.colorTheme as ColorTheme)
    : 'emerald';

  const enabledRaw = (obj.enabledModules ?? {}) as Record<string, unknown>;
  const enabledModules: Partial<EnabledModules> = {};
  for (const k of ['work', 'football', 'diet', 'supplements', 'shopping', 'health', 'reports'] as const) {
    if (typeof enabledRaw[k] === 'boolean') enabledModules[k] = enabledRaw[k] as boolean;
  }

  const quickHabits: QuickHabitDef[] = Array.isArray(obj.quickHabits)
    ? obj.quickHabits
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x, i) => ({
          id: String(x.id ?? `h-${i}`),
          label: String(x.label ?? '').trim() || `عادت ${i + 1}`,
          emoji: String(x.emoji ?? '✨'),
        }))
        .slice(0, 6)
    : [];

  const activityTypes: ActivityTypeDef[] = Array.isArray(obj.activityTypes)
    ? obj.activityTypes
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x, i) => ({
          type: 'custom' as const,
          label: String(x.label ?? '').trim() || `فعالیت ${i + 1}`,
          emoji: String(x.emoji ?? '📌'),
          defaultDuration: Math.max(15, Number(x.defaultDuration) || 60),
          mealsCompatible: Boolean(x.mealsCompatible),
        }))
    : [];

  const workday = parseBlocks(obj.workdayBlocks, 'cw');
  const offday = parseBlocks(obj.offdayBlocks, 'co');

  return {
    profileName: String(obj.profileName ?? 'کاربر').trim(),
    tagline: String(obj.tagline ?? 'برنامه شخصی من').trim(),
    colorTheme,
    enabledModules,
    quickHabits,
    activityTypes,
    customTemplates: workday || offday ? { workday, offday } : undefined,
  };
}
