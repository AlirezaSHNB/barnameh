import React, { useState } from 'react';
import {
  Bell,
  Copy,
  Download,
  FileUp,
  Palette,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { EnabledModules } from '../types';
import {
  AI_PROFILE_PROMPT,
  COLOR_THEMES,
  parseProfileImport,
  type ImportedProfile,
} from '../engine/profileImport';
import { toPersianDigits } from '../engine/jalali';
import {
  buildPlannedNotifications,
  sendTestNotification,
  syncLocalNotifications,
} from '../engine/notifications';
import { t } from '../i18n';
import { TemplateEditor } from './TemplateEditor';

interface PersonalizeSettingsProps {
  store: RoutineStore;
  selectedDate: string;
}

const MODULE_ITEMS: { key: keyof EnabledModules; label: string; desc: string }[] = [
  { key: 'work', label: 'کار و مرخصی', desc: 'ساعت کار ماهانه، ورود و خروج، مرخصی ۲۰ ساعته' },
  { key: 'football', label: 'فوتبال', desc: 'برنامه بازی‌ها و تنظیم خودکار شب بازی' },
  { key: 'diet', label: 'رژیم و وعده‌ها', desc: 'برنامه غذایی، چیدن هفته و آرشیو رژیم‌ها' },
  { key: 'supplements', label: 'مکمل‌ها', desc: 'یادآوری مصرف مکمل‌ها و موجودی' },
  { key: 'shopping', label: 'خرید', desc: 'لیست خرید خوراکی ماهانه و غیرخوراکی' },
  { key: 'health', label: 'سلامت و وزن', desc: 'نمودار وزن، اندازه‌ها و پیگیری عادت‌ها' },
  { key: 'reports', label: 'گزارش و PDF', desc: 'گزارش‌گیری و خروجی PDF دوره‌ای' },
];

export const PersonalizeSettings: React.FC<PersonalizeSettingsProps> = ({
  store,
  selectedDate,
}) => {
  const { state } = store;
  const s = state.settings;

  // Quick habit adder
  const [habitEmoji, setHabitEmoji] = useState('🧘');
  const [habitLabel, setHabitLabel] = useState('');

  // AI Profile Import state
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [profileJson, setProfileJson] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profilePreview, setProfilePreview] = useState<ImportedProfile | null>(null);
  const [backupMsg, setBackupMsg] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const plannedNotifCount = buildPlannedNotifications(state).length;

  const handleParseProfile = () => {
    setProfileError('');
    try {
      setProfilePreview(parseProfileImport(profileJson));
    } catch (e) {
      setProfilePreview(null);
      setProfileError(e instanceof Error ? e.message : 'خطا در خواندن JSON');
    }
  };

  const handleProfileFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      const txt = String(r.result ?? '');
      setProfileJson(txt);
      try {
        setProfilePreview(parseProfileImport(txt));
        setProfileError('');
      } catch (err) {
        setProfilePreview(null);
        setProfileError(err instanceof Error ? err.message : 'فایل معتبر نیست');
      }
    };
    r.readAsText(file);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barnameh-backup-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('فایل بکاپ دانلود شد.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        store.importState(JSON.parse(String(reader.result)));
        setBackupMsg('بکاپ با موفقیت بازیابی شد!');
      } catch {
        setBackupMsg('فایل JSON معتبر نبود.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      {/* 1. AI Personalization Guide & Importer */}
      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
              <Sparkles className="w-4 h-4 text-brand-secondary" />
              شخصی‌سازی کامل «برنامه» با هوش مصنوعی
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              هر کاربری می‌تواند سبک زندگی خودش را به هوش مصنوعی بگوید و قالب اختصاصی، تم، بخش‌ها و عادت‌های خودش را یکجا ایمپورت کند.
            </p>
          </div>
          {s.customTemplates && (
            <button
              onClick={() => store.updateSettings({ customTemplates: undefined })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              بازگشت به قالب پیش‌فرض
            </button>
          )}
        </div>

        <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1 list-decimal list-inside bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-3.5">
          <li>پرامپت آماده زیر را کپی کن و بخش «مشخصات من» را با سبک زندگی خودت پر کن.</li>
          <li>آن را به ChatGPT، Gemini یا Claude بده تا JSON شخصی تو را بسازد.</li>
          <li>خروجی را اینجا پیست یا آپلود کن تا اپ کاملاً برای خودت تنظیم شود.</li>
        </ol>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">پرامپت آماده برای هوش مصنوعی:</span>
            <button
              onClick={() => {
                navigator.clipboard?.writeText(AI_PROFILE_PROMPT);
                setCopiedPrompt(true);
                setTimeout(() => setCopiedPrompt(false), 2000);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-primary text-white text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedPrompt ? 'کپی شد!' : 'کپی پرامپت شخصی‌سازی'}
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
            <span className="text-xs font-bold">ایمپورت JSON پروفایل شخصی:</span>
            <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">
              <FileUp className="w-3.5 h-3.5" />
              آپلود فایل
              <input type="file" accept=".json,.txt,application/json,text/plain" onChange={handleProfileFile} className="hidden" />
            </label>
          </div>
          <textarea
            rows={4}
            dir="ltr"
            value={profileJson}
            onChange={(e) => setProfileJson(e.target.value)}
            placeholder='{ "profileName": "...", "colorTheme": "emerald", "enabledModules": { ... }, "workdayBlocks": [...] }'
            className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 text-xs font-mono"
          />
          {profileError && <p className="text-xs text-rose-600">{profileError}</p>}
          <button
            onClick={handleParseProfile}
            className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold"
          >
            پیش‌نمایش پروفایل شخصی
          </button>
        </div>

        {profilePreview && (
          <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-4 space-y-2.5 text-xs">
            <p className="font-bold text-emerald-900 dark:text-emerald-200">
              پروفایل آماده اعمال: {profilePreview.profileName} ({profilePreview.tagline})
            </p>
            <p>
              تم: <strong>{COLOR_THEMES.find((t) => t.id === profilePreview.colorTheme)?.label}</strong> •
              عادت سریع: <strong>{toPersianDigits(profilePreview.quickHabits.length)}</strong> •
              قالب روز کاری:{' '}
              <strong>{toPersianDigits(profilePreview.customTemplates?.workday?.length ?? 0)} بخش</strong>
            </p>
            <button
              onClick={() => {
                store.applyImportedProfile(profilePreview);
                setProfilePreview(null);
                setProfileJson('');
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700"
            >
              اعمال پروفایل روی اپ
            </button>
          </div>
        )}
      </div>

      {/* 2. Color Theme & Appearance */}
      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Palette className="w-4 h-4 text-brand-primary" />
          ظاهر، تم رنگی و نام پروفایل
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-500">نام کاربر</span>
            <input
              type="text"
              value={s.profileName}
              onChange={(e) => store.updateSettings({ profileName: e.target.value })}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">شعار / زیرعنوان</span>
            <input
              type="text"
              value={s.tagline}
              onChange={(e) => store.updateSettings({ tagline: e.target.value })}
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">انتخاب تم رنگی:</span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {COLOR_THEMES.map((t) => {
              const active = s.colorTheme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => store.updateSettings({ colorTheme: t.id })}
                  className={`flex items-center gap-2 p-2.5 rounded-2xl border text-xs font-semibold transition ${
                    active
                      ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800'
                      : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0"
                    style={{ background: `linear-gradient(135deg, ${t.primary}, ${t.secondary})` }}
                  />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span>{t(s.language, 'languageLabel')}</span>
            <select
              value={s.language ?? 'fa'}
              onChange={(e) => store.updateSettings({ language: e.target.value as 'fa' | 'en' })}
              className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5"
            >
              <option value="fa">فارسی (RTL)</option>
              <option value="en">English (LTR)</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>حالت روشن / تیره</span>
            <select
              value={s.themeMode}
              onChange={(e) => store.updateSettings({ themeMode: e.target.value as 'system' | 'light' | 'dark' })}
              className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5"
            >
              <option value="system">خودکار با دستگاه</option>
              <option value="light">روشن</option>
              <option value="dark">تیره</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>تقویم اصلی / فرعی</span>
            <select
              value={s.calendarMode}
              onChange={(e) =>
                store.updateSettings({ calendarMode: e.target.value as 'jalali-primary' | 'gregorian-primary' })
              }
              className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5"
            >
              <option value="jalali-primary">شمسی اصلی / میلادی فرعی</option>
              <option value="gregorian-primary">میلادی اصلی / شمسی فرعی</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2.5 Visual Daily Template Editor & Saved Presets */}
      <TemplateEditor store={store} />

      {/* 3. Modular Feature Toggles */}
      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-3">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Sliders className="w-4 h-4 text-brand-primary" />
          انتخاب بخش‌های فعال اپ
        </h3>
        <p className="text-xs text-slate-400">
          هر بخشی را که نیاز نداری خاموش کن تا اپ دقیقاً متناسب با سبک زندگی خودت خلوت شود:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MODULE_ITEMS.map((m) => {
            const on = s.enabledModules[m.key];
            return (
              <button
                key={m.key}
                onClick={() => store.toggleModule(m.key)}
                className={`flex items-center justify-between gap-2 p-3 rounded-2xl border text-right transition ${
                  on
                    ? 'border-[#004D98]/40 bg-[#004D98]/5 dark:bg-[#004D98]/15'
                    : 'border-slate-200/70 dark:border-slate-800 opacity-60'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-white">{m.label}</p>
                  <p className="text-[11px] text-slate-500">{m.desc}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                    on ? 'bg-brand-primary text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {on ? 'فعال' : 'خاموش'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Customizable Quick Daily Habits */}
      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-3">
        <h3 className="text-sm font-bold">عادت‌های سریع روزانه (دکمه‌های صفحه امروز)</h3>
        <div className="flex flex-wrap gap-2">
          {s.quickHabits.map((h) => (
            <span
              key={h.id}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              <span>{h.emoji}</span>
              <span>{h.label}</span>
              <button
                onClick={() =>
                  store.updateSettings({
                    quickHabits: s.quickHabits.filter((x) => x.id !== h.id),
                  })
                }
                className="text-slate-400 hover:text-rose-500"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={habitEmoji}
            onChange={(e) => setHabitEmoji(e.target.value)}
            className="w-14 text-center rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="مثلاً: مدیتیشن، زبان، نقاشی..."
            value={habitLabel}
            onChange={(e) => setHabitLabel(e.target.value)}
            className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
          />
          <button
            onClick={() => {
              if (!habitLabel.trim()) return;
              store.updateSettings({
                quickHabits: [
                  ...s.quickHabits,
                  { id: `qh-${Date.now()}`, label: habitLabel.trim(), emoji: habitEmoji || '✨' },
                ],
              });
              setHabitLabel('');
            }}
            className="px-3.5 py-2 rounded-xl bg-brand-primary text-white text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            افزودن
          </button>
        </div>
      </div>

      {/* 5. Local Notifications + Work & Leave Numbers + JSON Backup */}
      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-4 text-xs">
        <div className="space-y-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-bold flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-brand-primary" />
                یادآورها و نوتیفیکیشن محلی (بدون سرور)
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                میان‌وعده‌ها، آب، مکمل‌ها، پیاده‌روی، روتین خواب و ۱۵ دقیقه قبل فوتبال ({toPersianDigits(plannedNotifCount)} یادآور در صف ۴۸ ساعت آینده)
              </p>
            </div>
            <button
              onClick={() =>
                store.updateSettings({
                  notificationsEnabled: s.notificationsEnabled === false ? true : false,
                })
              }
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 ${
                s.notificationsEnabled !== false
                  ? 'bg-brand-primary text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
              }`}
            >
              {s.notificationsEnabled !== false ? 'فعال' : 'خاموش'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                const msg = await sendTestNotification();
                setNotifMsg(msg);
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              ارسال نوتیفیکیشن تست
            </button>
            <button
              onClick={async () => {
                const res = await syncLocalNotifications(state);
                setNotifMsg(
                  res.native
                    ? `${toPersianDigits(res.scheduled)} یادآور روی گوشی زمان‌بندی شد.`
                    : `در نسخه اندروید (APK)، ${toPersianDigits(plannedNotifCount)} یادآور به‌صورت دقیق زمان‌بندی می‌شوند.`
                );
              }}
              className="px-3.5 py-2 rounded-xl bg-brand-primary text-white font-semibold"
            >
              همگام‌سازی یادآورها
            </button>
          </div>
          {notifMsg && <p className="text-emerald-600 dark:text-emerald-400">{notifMsg}</p>}
        </div>

        {s.enabledModules.work && (
          <div className="space-y-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <p className="font-bold">تنظیمات کار و مرخصی</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between gap-2">
                <span>روز شروع دوره کاری ماه</span>
                <select
                  value={s.workCycleStartDay ?? 1}
                  onChange={(e) => store.updateSettings({ workCycleStartDay: Number(e.target.value) })}
                  className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                >
                  <option value={1}>۱ ماه (یکم تا آخر ماه)</option>
                  <option value={21}>۲۱ ماه قبل تا ۲۰ ماه جاری</option>
                  <option value={26}>۲۶ ماه قبل تا ۲۵ ماه جاری</option>
                  {Array.from({ length: 28 }, (_, i) => i + 1)
                    .filter((d) => d !== 1 && d !== 21 && d !== 26)
                    .map((d) => (
                      <option key={d} value={d}>
                        {toPersianDigits(d)} ماه قبل تا {toPersianDigits(d - 1)} ماه جاری
                      </option>
                    ))}
                </select>
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>ساعت کار ماهانه</span>
                <input
                  type="number"
                  value={s.monthlyTargetHours}
                  onChange={(e) => store.updateSettings({ monthlyTargetHours: Number(e.target.value) || 176 })}
                  className="w-20 text-center rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1.5"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>مرخصی ماهانه (س)</span>
                <input
                  type="number"
                  value={s.leaveMonthlyAllowance}
                  onChange={(e) => store.updateSettings({ leaveMonthlyAllowance: Number(e.target.value) || 20 })}
                  className="w-20 text-center rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1.5"
                />
              </label>
              <label className="flex items-center justify-between gap-2">
                <span>مانده اولیه (س)</span>
                <input
                  type="number"
                  value={s.leaveInitialBalance}
                  onChange={(e) => store.updateSettings({ leaveInitialBalance: Number(e.target.value) || 0 })}
                  className="w-20 text-center rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1.5"
                />
              </label>
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <p className="font-bold">بکاپ و بازیابی کامل (۱۰۰٪ محلی بدون سرور)</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleExportJson}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-brand-primary text-white font-semibold"
            >
              <Download className="w-4 h-4" />
              خروجی JSON
            </button>
            <label className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer">
              <Upload className="w-4 h-4" />
              ورودی JSON
              <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
            </label>
          </div>
          {backupMsg && <p className="text-emerald-600">{backupMsg}</p>}
          <button
            onClick={() => store.updateSettings({ tourDone: false })}
            className="w-full py-2 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            مشاهده مجدد تور راهنمای اپ
          </button>
        </div>
      </div>
    </div>
  );
};
