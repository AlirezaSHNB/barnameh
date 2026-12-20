import React, { useState } from 'react';
import { Sparkles, Upload } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { ColorTheme, EnabledModules } from '../types';
import { COLOR_THEMES } from '../engine/profileImport';
import { getTodayIso } from '../engine/jalali';

interface OnboardingModalProps {
  store: RoutineStore;
}

const MODULE_LABELS: { key: keyof EnabledModules; label: string }[] = [
  { key: 'work', label: 'کار و مرخصی' },
  { key: 'football', label: 'فوتبال' },
  { key: 'diet', label: 'رژیم و وعده‌ها' },
  { key: 'supplements', label: 'مکمل‌ها' },
  { key: 'shopping', label: 'خرید' },
  { key: 'health', label: 'سلامت و وزن' },
  { key: 'reports', label: 'گزارش و PDF' },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ store }) => {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('اول سالم‌تر، بعد مفیدتر');
  const [age, setAge] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [theme, setTheme] = useState<ColorTheme>('blaugrana');
  const [modules, setModules] = useState<EnabledModules>({
    work: true,
    football: true,
    diet: true,
    supplements: true,
    shopping: true,
    health: true,
    reports: true,
  });
  const [error, setError] = useState('');

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('لطفاً اسمت را وارد کن.');
      return;
    }
    const h = parseFloat(heightCm);
    const w = parseFloat(weightKg);
    const a = parseInt(age, 10);

    store.updateSettings({
      onboarded: true,
      profileName: name.trim(),
      tagline: tagline.trim() || 'برنامه شخصی من',
      age: Number.isFinite(a) && a > 5 ? a : undefined,
      heightCm: Number.isFinite(h) && h > 80 ? h : undefined,
      colorTheme: theme,
      enabledModules: modules,
    });

    if (Number.isFinite(w) && w > 25) {
      const hm = Number.isFinite(h) && h > 80 ? h / 100 : 1.75;
      store.addMeasurement({
        dateIso: getTodayIso(),
        weight: w,
        bmi: Math.round((w / (hm * hm)) * 10) / 10,
        note: 'ثبت اولیه',
      });
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        store.importState({
          ...parsed,
          settings: { ...(parsed.settings ?? {}), onboarded: true },
        });
      } catch {
        setError('فایل بکاپ JSON معتبر نبود.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto">
      <form
        onSubmit={handleStart}
        className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5 my-auto"
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-brand-gradient flex items-center justify-center text-white font-extrabold text-lg">
            ب
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              خوش آمدی به «برنامه» (Barnameh)
            </h1>
            <p className="text-xs text-slate-400">
              اطلاعاتت فقط روی دستگاه خودت ذخیره می‌شود و هر زمان قابل ویرایش است.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">اسمت *</span>
            <input
              type="text"
              required
              placeholder="مثلاً: علیرضا، سارا، ..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">شعار یا هدف کوتاه</span>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="text-slate-500">سن (سال)</span>
            <input
              type="number"
              placeholder="۲۵"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">قد (سانتی‌متر)</span>
            <input
              type="number"
              placeholder="۱۷۸"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">وزن فعلی (کیلو)</span>
            <input
              type="number"
              step="0.1"
              placeholder="۷۵"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">انتخاب تم رنگی:</span>
          <div className="grid grid-cols-3 gap-2">
            {COLOR_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={`flex items-center gap-1.5 p-2 rounded-xl border text-[11px] font-semibold ${
                  theme === t.id
                    ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
                />
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            بخش‌هایی که نیاز داری را انتخاب کن:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {MODULE_LABELS.map((m) => {
              const on = modules[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setModules((prev) => ({ ...prev, [m.key]: !prev[m.key] }))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    on
                      ? 'bg-[#004D98] text-white border-[#004D98]'
                      : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {on ? '✓ ' : ''}
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="submit"
            className="flex-1 py-3 rounded-2xl bg-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md"
          >
            <Sparkles className="w-4 h-4" />
            شروع استفاده از «برنامه»
          </button>
          <label className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="w-4 h-4" />
            بازیابی بکاپ JSON
            <input type="file" accept="application/json" onChange={handleImportBackup} className="hidden" />
          </label>
        </div>
      </form>
    </div>
  );
};
