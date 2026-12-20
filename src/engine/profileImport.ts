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

export const COLOR_THEMES: { id: ColorTheme; label: string; primary: string; secondary: string }[] = [
  { id: 'blaugrana', label: 'بارسا (سرمه‌ای/اناری)', primary: '#004D98', secondary: '#A50044' },
  { id: 'emerald', label: 'یشمی سلامت', primary: '#047857', secondary: '#0D9488' },
  { id: 'ocean', label: 'آبی اقیانوسی', primary: '#1D4ED8', secondary: '#0284C7' },
  { id: 'violet', label: 'بنفش آرام', primary: '#6D28D9', secondary: '#C026D3' },
  { id: 'amber', label: 'کهربایی گرم', primary: '#B45309', secondary: '#DC2626' },
  { id: 'slate', label: 'ذغالی مینیمال', primary: '#334155', secondary: '#0F172A' },
];

export const AI_PROFILE_PROMPT = `من می‌خواهم اپ «برنامه» (Barnameh) را دقیقاً برای سبک زندگی خودم شخصی‌سازی کنم.
این مشخصات من است (اینجا برای هوش مصنوعی توضیح بده: شغلت چیه یا دانشجویی؟ ساعت بیداری و خواب؟ چه تفریحاتی مهمه؟ ورزش؟ رژیم داری یا نه؟ فوتبال می‌بینی یا نه؟):
[اینجا درباره سبک زندگی و عادت‌های خودت بنویس]

لطفاً بر اساس توضیح بالا، فقط یک JSON خالص (بدون متن اضافه) دقیقاً با ساختار زیر بساز:
{
  "profileName": "نام کاربر",
  "tagline": "شعار کوتاه (مثلاً نظم و آرامش روزانه)",
  "colorTheme": "blaugrana | emerald | ocean | violet | amber | slate",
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
    { "id": "h3", "label": "مدیتیشن", "emoji": "🧘" }
  ],
  "activityTypes": [
    { "type": "custom", "label": "فیلم", "emoji": "🎬", "defaultDuration": 120, "mealsCompatible": true },
    { "type": "custom", "label": "باشگاه", "emoji": "🏋️", "defaultDuration": 90, "mealsCompatible": false }
  ],
  "workdayBlocks": [
    { "title": "بیدار شدن و آب", "time": "07:30", "duration": 20, "category": "core", "checkable": false },
    { "title": "کار یا مطالعه عمیق", "time": "09:00", "duration": 180, "category": "work", "checkable": false },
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

const VALID_THEMES: ColorTheme[] = ['blaugrana', 'emerald', 'ocean', 'violet', 'amber', 'slate'];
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
