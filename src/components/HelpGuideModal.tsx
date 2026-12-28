import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { t } from '../i18n';

interface HelpGuideModalProps {
  lang: Language;
  onClose: () => void;
  onReplayTour: () => void;
}

interface GuideItem {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  titleFa: string;
  titleEn: string;
  pointsFa: string[];
  pointsEn: string[];
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    id: 'today',
    icon: CheckCircle2,
    titleFa: 'صفحه «امروز» — تایم‌لاین آرام و کارهای مهم',
    titleEn: 'Today — Calm Timeline & Key Tasks',
    pointsFa: [
      'بالای برنامه روز می‌تونی با یک ضربه بین دو حالت «ساعتی» (دقیق و رند برای نظم بالا) و «آرام» (صبح، ظهر، عصر، شب — بدون استرس ساعت) جابه‌جا بشی.',
      'فقط کارهای مهم روز دایره تیک دارند تا تیک زدن خسته‌کننده نشود؛ بقیه فقط برای نظم ذهنی نمایش داده می‌شوند.',
      'کارت بالای صفحه کار «الان / بعدی» (به‌همراه دکمه تایمر تمرکز) و درصد پیشرفت امروزت را به‌صورت زنده نشان می‌دهد.',
      'برای ثبت آب، روی نوار آبی یا دکمه +۲۵۰ml بزن؛ برای عادت‌های سریع و ثبت حال امروز یک ضربه کافی است.',
    ],
    pointsEn: [
      'Switch anytime between Timed mode (rounded clocks for crisp structure) and Relaxed mode (Morning / Afternoon / Evening / Night with zero clock pressure).',
      'Only key tasks are checkable so tracking stays effortless; routine anchors appear cleanly without checkbox fatigue.',
      'The hero card highlights your live Now / Up Next block (with a built-in Focus Timer button) and circular completion progress.',
      'Tap any bar on the hydration meter or +250ml to log water, and log Quick Habits or your daily energy in one tap.',
    ],
  },
  {
    id: 'adjust',
    icon: SlidersHorizontal,
    titleFa: 'دکمه «تغییر برنامه» — پیشنهادهای هوشمند دو مرحله‌ای',
    titleEn: 'Adjust Plan — Two-Step Smart Rebalancing',
    pointsFa: [
      'وقتی برنامه روز عوض شد (فوتبال، مهمانی، فیلم، کار آزاد، حذف یک کار یا مرخصی)، اول تغییرت را ثبت کن و دکمه بررسی پیشنهادها را بزن.',
      'اپ به کارِ خودت دست نمی‌زند؛ ۱ تا ۳ پیشنهاد برای جابه‌جایی بقیه کارهای روز نشان می‌دهد تا خودت یکی را انتخاب کنی.',
      'در طول فوتبال یا فیلم، فقط کارهایی که همزمان با آن شدنی است (مثل خوردن شام یا میان‌وعده) سر جایشان می‌مانند.',
      'اگر ساعت خروجت را دیرتر یا زودتر از میانگین ثبت کنی، اپ خودش پیشنهاد تنظیم عصر را باز می‌کند.',
    ],
    pointsEn: [
      'Whenever plans shift (add an event, remove a task, or log leave), submit your change first to see 1–3 tailored options.',
      'Your own event stays untouched — the app only proposes how to shift or trim surrounding blocks.',
      'During watchable events (matches, movies), meal/snack blocks stay compatible while focus tasks move cleanly.',
      'Logging an early or late work check-out automatically triggers evening rebalancing suggestions.',
    ],
  },
  {
    id: 'calendar',
    icon: Calendar,
    titleFa: 'تقویم ماهانه دوگانه (شمسی و میلادی)',
    titleEn: 'Dual Jalali & Gregorian Calendar',
    pointsFa: [
      'با دکمه بالای تقویم هر زمان بخواهی بین «شمسی اصلی / میلادی فرعی» و برعکس جابه‌جا شو.',
      'روی هر روز، آیکون فوتبال (⚽)، نقطه مرخصی، نقطه وعده ناقص و نوار پیشرفت آن روز را یکجا می‌بینی.',
      'با کلیک روی هر روز، خلاصه آن نمایش داده می‌شود و با دکمه «باز کردن برنامه این روز» مستقیم واردش می‌شوی.',
    ],
    pointsEn: [
      'Toggle between Jalali-primary and Gregorian-primary with one tap in the calendar header.',
      'Each day cell displays match icons, leave dots, unplanned-meal dots, and a slim progress bar.',
      'Tap any day to preview its summary, then jump straight into its full timeline.',
    ],
  },
  {
    id: 'week-work',
    icon: Clock,
    titleFa: 'برنامه‌ریزی هفته، ساعت کار و مرخصی',
    titleEn: 'Weekly Planner, Work Hours & Leave',
    pointsFa: [
      'در تب «هفته» می‌توانی قبل از شروع هفته ساعت ورود و خروج کل هفته (یا یک روز خاص) را ست کنی.',
      'در «بیشتر ← کار و مرخصی» می‌توانی بازه تاریخ دلخواه ثبت کنی (مثلاً خروج ۱۷:۰۰ تا ۲۵ ماه)، دوره ماهانه را ببندی یا بین ماه‌ها جابه‌جا شوی.',
      'روز شروع دوره کاری ماه (یکم، بیست‌ویکم، بیست‌وششم یا هر روز دلخواه) از «تنظیمات ← تنظیمات کار و مرخصی» قابل تغییر است.',
    ],
    pointsEn: [
      'In the Week tab, set default check-in/out times for the upcoming week (plus optional per-day overrides).',
      'In More → Work, add date-range schedules (e.g., exit 17:00 until the 25th), switch months, or close a cycle.',
      'Customize your monthly cycle start day (1st, 21st, 26th, or any day 1–28) in Settings → Work & Leave.',
    ],
  },
  {
    id: 'diet',
    icon: Utensils,
    titleFa: 'رژیم غذایی، مکمل‌ها و لیست خرید ماهانه',
    titleEn: 'Diet Plan, Supplements & Grocery List',
    pointsFa: [
      'در «بیشتر ← رژیم» پرامپت آماده را کپی کن و همراه فایل رژیمت به هوش مصنوعی بده؛ خروجی JSON را پیست کن تا وعده‌ها، مکمل‌ها و لیست خرید ماهانه خودکار ساخته شوند.',
      'برنامه غذایی جدید به‌طور پیش‌فرض از فردا فعال می‌شود و رژیم قبلی در آرشیو ذخیره می‌ماند.',
      'مکمل‌ها بر اساس الگوی مصرف (روزانه، یک‌روز در میان، هفتگی، ماهانه) فقط در روزهای لازم در صفحه «امروز» ظاهر می‌شوند.',
    ],
    pointsEn: [
      'Copy the built-in AI diet prompt in More → Diet, paste your diet file into any AI, and import the JSON to auto-build meals, supplements, and monthly groceries.',
      'Replacing a diet activates tomorrow by default and archives your previous plan safely.',
      'Supplements automatically appear on Today only on the days they are due (daily, every other day, weekly, or monthly).',
    ],
  },
  {
    id: 'personalize',
    icon: Sparkles,
    titleFa: 'شخصی‌سازی با AI، تم‌ها و بخش‌های ماژولار',
    titleEn: 'AI Personalization, Themes & Modules',
    pointsFa: [
      'در «بیشتر ← تنظیمات» می‌توانی هر زمان با پرامپت AI کل روتینت را دوباره شخصی‌سازی کنی یا با ویرایشگر بصری قالب، بخش‌ها را دستی ویرایش کنی.',
      '۱۰ تم متفاوت داریم که علاوه بر رنگ، جنس پس‌زمینه، انحنای کارت‌ها و حس‌وحال اپ را عوض می‌کنند.',
      'بخش‌هایی مثل فوتبال، کار، رژیم یا مکمل را اگر نیاز نداری خاموش کن تا اپ کاملاً خلوت شود.',
    ],
    pointsEn: [
      'Re-run the AI Personalization prompt anytime in More → Settings, or fine-tune blocks manually in the Visual Template Editor.',
      'Choose from 10 distinct themes — each changes surface tone, card radius, shadows, and hero style, not just accent colors.',
      'Turn off any module you do not use (Work, Football, Diet, Supplements, etc.) to keep the UI ultra-minimal.',
    ],
  },
  {
    id: 'sync-reports',
    icon: RefreshCw,
    titleFa: 'گزارش PDF، یادآورها و همگام‌سازی بدون سرور',
    titleEn: 'PDF Reports, Reminders & Zero-Server Sync',
    pointsFa: [
      'در «بیشتر ← گزارش و PDF» می‌توانی خروجی PDF روزانه، هفتگی، ماهانه، سالانه و کار و مرخصی بگیری.',
      'برای انتقال یا همگام‌سازی بین گوشی و لپ‌تاپ بدون نیاز به سرور، از «تنظیمات ← همگام‌سازی» کد همگام‌سازی (ادغام هوشمند) یا Google Drive شخصی خودت را استفاده کن.',
    ],
    pointsEn: [
      'Export clean printable PDFs (Daily, Weekly, Monthly, Yearly, Work & Leave) from More → Reports.',
      'Sync across phone and laptop with zero servers via Settings → Cross-Device Sync using instant Sync Codes (Smart Merge) or your private Google Drive AppData.',
    ],
  },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({
  lang,
  onClose,
  onReplayTour,
}) => {
  const isEn = lang === 'en';
  const [openId, setOpenId] = useState<string>('today');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl theme-card shadow-2xl overflow-hidden animate-modal safe-bottom"
      >
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 shrink-0 rounded-2xl bg-brand-soft text-brand-primary flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isEn ? 'Barnameh Feature Guide' : 'راهنمای کامل امکانات برنامه'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {isEn ? 'Quick tips for every section of the app' : 'نکات سریع برای استفاده بهتر از همه بخش‌ها'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 shrink-0 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label={t(lang, 'cancel')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2">
          {GUIDE_ITEMS.map((item) => {
            const Icon = item.icon;
            const expanded = openId === item.id;
            const points = isEn ? item.pointsEn : item.pointsFa;
            return (
              <div
                key={item.id}
                className="rounded-2xl theme-subtle overflow-hidden border border-transparent transition"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(expanded ? '' : item.id)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-3 text-start"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-brand-primary shrink-0" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {isEn ? item.titleEn : item.titleFa}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      expanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {expanded && (
                  <ul className="px-4 pb-3.5 pt-0.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc list-inside">
                    {points.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onReplayTour();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-soft text-brand-primary text-xs font-bold"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{t(lang, 'viewTourAgain')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold"
          >
            {isEn ? 'Got it' : 'متوجه شدم'}
          </button>
        </div>
      </div>
    </div>
  );
};
