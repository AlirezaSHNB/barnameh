import type {
  DietCategory,
  DietItem,
  DietPlan,
  FoodShoppingItem,
  MealSlot,
  Supplement,
  SupplementFrequency,
} from '../types';
import { getTodayIso } from './jalali';

export interface ImportedDietBundle {
  plan: DietPlan;
  supplements: Supplement[];
  foodShopping: FoodShoppingItem[];
  supplementShopping: string[];
}

export const AI_DIET_PROMPT = `این فایل برنامه غذایی من است. لطفاً آن را دقیقاً به فرمت JSON زیر تبدیل کن تا در اپ «برنامه» (Barnameh) ایمپورت کنم. فقط JSON خالص (بدون توضیح اضافه) برگردان:

{
  "title": "عنوان برنامه غذایی (مثلاً رژیم ماه سوم)",
  "dietitian": "نام کارشناس تغذیه",
  "durationDays": 30,
  "rules": ["قانون ۱", "قانون ۲"],
  "meals": {
    "breakfast": [{ "title": "عنوان", "details": "مقدار دقیق", "ingredients": ["ماده ۱", "ماده ۲"] }],
    "lunch": [{ "title": "عنوان", "details": "مقدار دقیق", "ingredients": ["ماده ۱"] }],
    "dinner": [{ "title": "عنوان", "details": "مقدار دقیق", "ingredients": ["ماده ۱"] }],
    "snack": [{ "title": "عنوان", "details": "مقدار دقیق", "perishable": false, "ingredients": ["ماده ۱"] }],
    "lateNight": [{ "title": "عنوان", "details": "مقدار دقیق", "ingredients": ["ماده ۱"] }]
  },
  "supplements": [
    {
      "name": "نام مکمل",
      "frequency": "daily_morning | daily_lunch | daily_dinner | twice_daily | every_other_day | weekly | monthly",
      "slot": "breakfast | lunch | dinner",
      "note": "توضیح کوتاه",
      "monthlyCount": 30
    }
  ],
  "monthlyShopping": [
    { "item": "نام ماده غذایی", "amount": "مقدار تقریبی یک ماه", "category": "لبنیات | پروتئین | نان و غلات | سبزی و صیفی | میوه | حبوبات | آجیل و دانه | سایر" }
  ]
}`;

const VALID_FREQS: SupplementFrequency[] = [
  'daily_morning',
  'daily_lunch',
  'daily_dinner',
  'twice_daily',
  'every_other_day',
  'weekly',
  'monthly',
];

const VALID_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function normalizeMealList(raw: unknown, prefix: string): DietItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x, idx) => ({
      id: `${prefix}-${Date.now()}-${idx}`,
      title: String(x.title ?? '').trim() || `گزینه ${idx + 1}`,
      details: String(x.details ?? '').trim(),
      perishable: Boolean(x.perishable),
      ingredients: Array.isArray(x.ingredients)
        ? x.ingredients.map((i) => String(i).trim()).filter(Boolean)
        : [],
    }));
}

/**
 * Parses a pasted/uploaded diet JSON (from AI prompt or manual edit) and produces:
 * - DietPlan
 * - Supplements with frequency & stock
 * - Monthly food shopping list (auto-derived from monthlyShopping OR meal ingredients)
 * - Monthly supplement shopping list
 */
export function parseDietImport(rawText: string, todayIso: string = getTodayIso()): ImportedDietBundle {
  const jsonStr = extractJsonText(rawText);
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    throw new Error('فرمت JSON معتبر نیست. مطمئن شو خروجی کامل JSON را پیست کرده‌ای.');
  }

  const mealsObj = (parsed.meals ?? parsed.items ?? {}) as Record<string, unknown>;
  const categories: DietCategory[] = ['breakfast', 'lunch', 'dinner', 'snack', 'lateNight'];
  const items: Record<DietCategory, DietItem[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
    lateNight: [],
  };
  for (const cat of categories) {
    items[cat] = normalizeMealList(mealsObj[cat], cat);
  }
  // Support legacy snack1/snack2 if present
  if (items.snack.length === 0 && (mealsObj.snack1 || mealsObj.snack2)) {
    items.snack = [
      ...normalizeMealList(mealsObj.snack1, 'sn1'),
      ...normalizeMealList(mealsObj.snack2, 'sn2'),
    ];
  }

  const totalMeals = categories.reduce((acc, c) => acc + items[c].length, 0);
  if (totalMeals === 0) {
    throw new Error('هیچ وعده غذایی در فایل پیدا نشد.');
  }

  const plan: DietPlan = {
    id: `plan-${Date.now()}`,
    title: String(parsed.title ?? 'برنامه غذایی جدید').trim(),
    dietitian: parsed.dietitian ? String(parsed.dietitian).trim() : undefined,
    startDate: todayIso,
    durationDays: Number(parsed.durationDays) || 30,
    rules: Array.isArray(parsed.rules) ? parsed.rules.map((r) => String(r).trim()).filter(Boolean) : [],
    updatedAt: todayIso,
    items,
  };

  // Parse supplements
  const rawSupps = Array.isArray(parsed.supplements) ? parsed.supplements : [];
  const supplements: Supplement[] = rawSupps
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx) => {
      const freq = VALID_FREQS.includes(s.frequency as SupplementFrequency)
        ? (s.frequency as SupplementFrequency)
        : 'daily_lunch';
      const slot = VALID_SLOTS.includes(s.slot as MealSlot)
        ? (s.slot as MealSlot)
        : freq === 'daily_morning'
        ? 'breakfast'
        : freq === 'daily_dinner'
        ? 'dinner'
        : 'lunch';
      const monthlyCount =
        Number(s.monthlyCount) ||
        (freq === 'twice_daily' ? 60 : freq === 'every_other_day' ? 15 : freq === 'weekly' ? 4 : freq === 'monthly' ? 1 : 30);
      return {
        id: `sup-${Date.now()}-${idx}`,
        name: String(s.name ?? '').trim() || `مکمل ${idx + 1}`,
        frequency: freq,
        slot,
        anchorDate: todayIso,
        monthDay: freq === 'monthly' ? 1 : undefined,
        note: s.note ? String(s.note).trim() : undefined,
        stockCount: monthlyCount,
        lowStockThreshold: Math.max(1, Math.round(monthlyCount * 0.15)),
      };
    });

  // Parse monthly food shopping (or auto-derive from meal ingredients if omitted)
  let foodShopping: FoodShoppingItem[] = [];
  if (Array.isArray(parsed.monthlyShopping) && parsed.monthlyShopping.length > 0) {
    foodShopping = parsed.monthlyShopping
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((x, idx) => ({
        id: `food-imp-${Date.now()}-${idx}`,
        item: String(x.item ?? '').trim(),
        amount: String(x.amount ?? 'به اندازه نیاز ماه').trim(),
        category: String(x.category ?? 'سایر').trim(),
        have: false,
      }))
      .filter((x) => Boolean(x.item));
  } else {
    const ingCounts = new Map<string, number>();
    for (const cat of categories) {
      for (const meal of items[cat]) {
        for (const ing of meal.ingredients) {
          ingCounts.set(ing, (ingCounts.get(ing) ?? 0) + 1);
        }
      }
    }
    foodShopping = Array.from(ingCounts.entries()).map(([ing, count], idx) => ({
      id: `food-auto-${Date.now()}-${idx}`,
      item: ing,
      amount: count > 2 ? 'مصرف پرتکرار ماهانه' : 'به اندازه نیاز ماه',
      category: 'مواد لازم رژیم',
      have: false,
    }));
  }

  const supplementShopping = supplements.map((s) => `${s.name} (حدود ${s.stockCount} عدد برای این ماه)`);

  return { plan, supplements, foodShopping, supplementShopping };
}
