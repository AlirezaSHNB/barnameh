import React, { useState } from 'react';
import { Copy, FileUp, Sparkles, Upload } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { ColorTheme, EnabledModules, ScheduleStyle } from '../types';
import {
  AI_PROFILE_PROMPT,
  COLOR_THEMES,
  parseProfileImport,
  type ImportedProfile,
} from '../engine/profileImport';
import { AI_DIET_PROMPT, parseDietImport, type ImportedDietBundle } from '../engine/dietImport';
import { getTodayIso, toPersianDigits } from '../engine/jalali';
import { BrandLogo } from './BrandLogo';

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
  const lang = store.state.settings.language ?? 'fa';
  const isEn = lang === 'en';
  const [step, setStep] = useState<'profile' | 'ai' | 'diet'>('profile');

  // Step 1: Personal profile
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('برنامه شخصی و آرامش روزانه');
  const [age, setAge] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [theme, setTheme] = useState<ColorTheme>('ocean');
  const [scheduleStyle, setScheduleStyle] = useState<ScheduleStyle>('timed');
  const [modules, setModules] = useState<EnabledModules>({
    work: true,
    football: false,
    diet: true,
    supplements: false,
    shopping: true,
    health: true,
    reports: true,
  });
  const [error, setError] = useState('');

  // Step 2: Immediate AI Personalization
  const [copied, setCopied] = useState(false);
  const [aiJson, setAiJson] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiPreview, setAiPreview] = useState<ImportedProfile | null>(null);

  // Step 3: Optional Diet Plan Import (skippable)
  const [copiedDiet, setCopiedDiet] = useState(false);
  const [dietJson, setDietJson] = useState('');
  const [dietError, setDietError] = useState('');
  const [dietPreview, setDietPreview] = useState<ImportedDietBundle | null>(null);

  const saveStep1AndContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('لطفاً اسمت را وارد کن.');
      return;
    }
    setError('');
    const h = parseFloat(heightCm);
    const w = parseFloat(weightKg);
    const a = parseInt(age, 10);

    store.updateSettings({
      profileName: name.trim(),
      tagline: tagline.trim() || 'برنامه شخصی من',
      age: Number.isFinite(a) && a > 5 ? a : undefined,
      heightCm: Number.isFinite(h) && h > 80 ? h : undefined,
      colorTheme: theme,
      scheduleStyle,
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
    setStep('ai');
  };

  const goToDietOrFinish = () => {
    if (modules.diet) setStep('diet');
    else store.updateSettings({ onboarded: true });
  };

  const finishWithGeneral = () => {
    goToDietOrFinish();
  };

  const handleParseDiet = () => {
    setDietError('');
    try {
      setDietPreview(parseDietImport(dietJson, getTodayIso()));
    } catch (err) {
      setDietPreview(null);
      setDietError(err instanceof Error ? err.message : 'فرمت JSON معتبر نیست.');
    }
  };

  const handleDietFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const txt = String(r.result ?? '');
      setDietJson(txt);
      try {
        setDietPreview(parseDietImport(txt, getTodayIso()));
        setDietError('');
      } catch (err) {
        setDietPreview(null);
        setDietError(err instanceof Error ? err.message : 'فایل معتبر نیست.');
      }
    };
    r.readAsText(f);
  };

  const applyDietAndFinish = () => {
    if (dietPreview) {
      store.importDietBundle(dietPreview.plan, dietPreview.supplements, dietPreview.foodShopping);
    }
    store.updateSettings({ onboarded: true });
  };

  const handleParseAi = () => {
    setAiError('');
    try {
      setAiPreview(parseProfileImport(aiJson));
    } catch (err) {
      setAiPreview(null);
      setAiError(err instanceof Error ? err.message : 'فرمت JSON معتبر نیست.');
    }
  };

  const handleAiFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const txt = String(r.result ?? '');
      setAiJson(txt);
      try {
        setAiPreview(parseProfileImport(txt));
        setAiError('');
      } catch (err) {
        setAiPreview(null);
        setAiError(err instanceof Error ? err.message : 'فایل معتبر نیست.');
      }
    };
    r.readAsText(f);
  };

  const applyAiAndFinish = () => {
    if (aiPreview) {
      store.applyImportedProfile({
        ...aiPreview,
        profileName: aiPreview.profileName || name.trim(),
      });
    }
    goToDietOrFinish();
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
          settings: { ...(parsed.settings ?? {}), onboarded: true, tourDone: true },
        });
      } catch {
        setError('فایل بکاپ JSON معتبر نبود.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
      {step === 'profile' ? (
        <form
          onSubmit={saveStep1AndContinue}
          className="w-full max-w-lg theme-card p-6 shadow-2xl space-y-5 my-auto animate-modal"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <BrandLogo size="lg" />
              <div className="min-w-0 flex-1">
                <h1 className="text-base sm:text-lg font-bold leading-snug text-slate-900 dark:text-white">
                  {isEn ? 'Welcome to Barnameh' : 'خوش آمدی به Barnameh'}
                </h1>
                <p className="text-[11px] leading-relaxed text-slate-400 mt-0.5">
                  {isEn
                    ? 'Step 1 · 100% private & stored on your device.'
                    : 'قدم ۱ · اطلاعاتت ۱۰۰٪ روی دستگاه خودت ذخیره می‌شود.'}
                </p>
              </div>
            </div>
            <div className="flex rounded-xl theme-subtle p-0.5 text-[11px] font-bold shrink-0">
              <button
                type="button"
                onClick={() => store.updateSettings({ language: 'fa' })}
                className={`px-2.5 py-1 rounded-lg ${!isEn ? 'bg-brand-primary text-white' : 'text-slate-500'}`}
              >
                فا
              </button>
              <button
                type="button"
                onClick={() => store.updateSettings({ language: 'en' })}
                className={`px-2.5 py-1 rounded-lg ${isEn ? 'bg-brand-primary text-white' : 'text-slate-500'}`}
              >
                EN
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Your Name *' : 'اسمت *'}
              </span>
              <input
                type="text"
                required
                placeholder={isEn ? 'e.g. Alex, Sara...' : 'مثلاً: سارا، امیر، ...'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3.5 py-2.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Short Goal / Tagline' : 'شعار یا هدف کوتاه'}
              </span>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3.5 py-2.5"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-slate-500">{isEn ? 'Age' : 'سن (سال)'}</span>
              <input type="number" placeholder={isEn ? '25' : '۲۵'} value={age} onChange={(e) => setAge(e.target.value)} className="w-full rounded-xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">{isEn ? 'Height (cm)' : 'قد (سانتی‌متر)'}</span>
              <input type="number" placeholder={isEn ? '175' : '۱۷۵'} value={heightCm} onChange={(e) => setHeightCm(e.target.value)} className="w-full rounded-xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2" />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">{isEn ? 'Weight (kg)' : 'وزن فعلی (کیلو)'}</span>
              <input type="number" step="0.1" placeholder={isEn ? '70' : '۷۰'} value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="w-full rounded-xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2" />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {isEn ? 'How do you prefer to see your day?' : 'دوست داری برنامه‌ات چطوری نمایش داده بشه؟'}
            </span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setScheduleStyle('timed')}
                className={`p-3 rounded-2xl border text-start transition space-y-0.5 ${
                  scheduleStyle === 'timed'
                    ? 'border-brand-primary bg-brand-soft'
                    : 'border-slate-200/80 dark:border-slate-800 theme-subtle'
                }`}
              >
                <p className="font-bold text-slate-800 dark:text-white">
                  ⏱️ {isEn ? 'Timed & Structured' : 'ساعتی و منظم'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isEn ? 'Rounded times for clear order' : 'ساعت‌های رند برای نظم بیشتر'}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setScheduleStyle('relaxed')}
                className={`p-3 rounded-2xl border text-start transition space-y-0.5 ${
                  scheduleStyle === 'relaxed'
                    ? 'border-brand-primary bg-brand-soft'
                    : 'border-slate-200/80 dark:border-slate-800 theme-subtle'
                }`}
              >
                <p className="font-bold text-slate-800 dark:text-white">
                  🌿 {isEn ? 'Relaxed & Flexible' : 'آرام و کلی'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isEn ? 'Morning / Afternoon / Evening / Night' : 'صبح، ظهر، عصر، شب — بدون استرس ساعت'}
                </p>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {isEn ? 'Choose Theme:' : 'انتخاب تم:'}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-36 overflow-y-auto">
              {COLOR_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTheme(t.id);
                    store.updateSettings({ colorTheme: t.id });
                  }}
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
                        ? 'bg-brand-primary text-white border-transparent'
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
              ادامه برای شخصی‌سازی برنامه ←
            </button>
            <label className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4" />
              بازیابی بکاپ JSON
              <input type="file" accept="application/json" onChange={handleImportBackup} className="hidden" />
            </label>
          </div>
        </form>
      ) : step === 'ai' ? (
        <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 my-auto">
          <div>
            <p className="text-[11px] font-semibold text-brand-primary">قدم ۲ از ۲ · شخصی‌سازی هوشمند</p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              برنامه‌ات را دقیقاً برای خودت بساز!
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              پرامپت زیر را کپی کن، به سوالاتش جواب بده و به یک هوش مصنوعی (ChatGPT / Gemini / Claude) بده. خروجی JSON را همین‌جا پیست یا آپلود کن تا قالب روزانه، عادت‌ها و بخش‌هایت دقیقاً مطابق زندگی تو چیده شود.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">پرامپت سوالات شخصی‌سازی:</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(AI_PROFILE_PROMPT);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-primary text-white text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'کپی شد!' : 'کپی پرامپت'}
              </button>
            </div>
            <pre
              dir="ltr"
              className="max-h-28 overflow-y-auto rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap"
            >
              {AI_PROFILE_PROMPT}
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">خروجی JSON هوش مصنوعی:</span>
              <label className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold cursor-pointer">
                <FileUp className="w-3.5 h-3.5" />
                آپلود فایل
                <input type="file" accept=".json,.txt,application/json,text/plain" onChange={handleAiFile} className="hidden" />
              </label>
            </div>
            <textarea
              rows={4}
              dir="ltr"
              value={aiJson}
              onChange={(e) => setAiJson(e.target.value)}
              placeholder='{ "workdayBlocks": [...], "offdayBlocks": [...], ... }'
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 text-xs font-mono"
            />
            {aiError && <p className="text-xs text-rose-600">{aiError}</p>}
            {aiJson.trim() && !aiPreview && (
              <button
                type="button"
                onClick={handleParseAi}
                className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold"
              >
                بررسی و پیش‌نمایش JSON
              </button>
            )}
          </div>

          {aiPreview && (
            <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3.5 text-xs space-y-2">
              <p className="font-bold text-emerald-900 dark:text-emerald-200">
                پروفایل آماده اعمال است! ({toPersianDigits(aiPreview.customTemplates?.workday?.length ?? 0)} بخش روز کاری)
              </p>
              <button
                type="button"
                onClick={applyAiAndFinish}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold"
              >
                اعمال برنامه شخصی من و ورود به اپ
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStep('profile')}
              className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              بازگشت به قدم قبل
            </button>
            <button
              type="button"
              onClick={finishWithGeneral}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              فعلاً با برنامه عمومی شروع کن (بعداً تنظیم می‌کنم)
            </button>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4 my-auto">
          <div>
            <p className="text-[11px] font-semibold text-brand-secondary">قدم ۳ از ۳ · برنامه غذایی (اختیاری)</p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              برنامه غذایی و مکمل‌هایت را اضافه کن
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              اگر رژیم غذایی داری، فایلش را همراه پرامپت زیر به هوش مصنوعی بده و خروجی JSON را اینجا پیست کن تا وعده‌ها، مکمل‌ها و لیست خرید ماهانه‌ات آماده شود. اگر نداری، راحت رد کن!
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">پرامپت آماده رژیم غذایی:</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(AI_DIET_PROMPT);
                  setCopiedDiet(true);
                  setTimeout(() => setCopiedDiet(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-primary text-white text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedDiet ? 'کپی شد!' : 'کپی پرامپت رژیم'}
              </button>
            </div>
            <pre
              dir="ltr"
              className="max-h-24 overflow-y-auto rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap"
            >
              {AI_DIET_PROMPT}
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">خروجی JSON رژیم:</span>
              <label className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold cursor-pointer">
                <FileUp className="w-3.5 h-3.5" />
                آپلود فایل
                <input type="file" accept=".json,.txt,application/json,text/plain" onChange={handleDietFile} className="hidden" />
              </label>
            </div>
            <textarea
              rows={4}
              dir="ltr"
              value={dietJson}
              onChange={(e) => setDietJson(e.target.value)}
              placeholder='{ "title": "...", "meals": { ... }, "supplements": [...], "monthlyShopping": [...] }'
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 text-xs font-mono"
            />
            {dietError && <p className="text-xs text-rose-600">{dietError}</p>}
            {dietJson.trim() && !dietPreview && (
              <button
                type="button"
                onClick={handleParseDiet}
                className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold"
              >
                بررسی و پیش‌نمایش رژیم
              </button>
            )}
          </div>

          {dietPreview && (
            <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3.5 text-xs space-y-2">
              <p className="font-bold text-emerald-900 dark:text-emerald-200">
                {dietPreview.plan.title} · {toPersianDigits(dietPreview.supplements.length)} مکمل ·{' '}
                {toPersianDigits(dietPreview.foodShopping.length)} قلم خرید ماهانه
              </p>
              <button
                type="button"
                onClick={applyDietAndFinish}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold"
              >
                ثبت رژیم و ورود به اپ
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStep('ai')}
              className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              بازگشت
            </button>
            <button
              type="button"
              onClick={() => store.updateSettings({ onboarded: true })}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              رد کردن (بعداً اضافه می‌کنم)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
