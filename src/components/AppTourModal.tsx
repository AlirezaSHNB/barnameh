import React, { useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { fmtNum, t } from '../i18n';

interface AppTourModalProps {
  lang?: Language;
  onDone: () => void;
}

const TOUR_STEPS = [
  {
    icon: CheckCircle2,
    titleFa: 'صفحه «امروز» — تایم‌لاین آرام روزانه',
    titleEn: 'Today — Your Calm Daily Timeline',
    bodyFa: 'برنامه روزت را با ساعت‌های رند می‌بینی. فقط کارهای مهم روز تیک‌خوردنی هستند تا خسته‌کننده نشود، و کنار آن آب و عادت‌های سریع را ثبت می‌کنی.',
    bodyEn: 'See your whole day in clean round times. Only key tasks are checkable so it stays effortless, alongside quick water and habit taps.',
  },
  {
    icon: SlidersHorizontal,
    titleFa: 'دکمه «تغییر برنامه» — پیشنهادهای هوشمند',
    titleEn: 'Adjust Plan — Smart Rebalancing',
    bodyFa: 'هر وقت کار جدیدی (فوتبال، مهمانی، فیلم یا مورد آزاد)، حذف یک کار یا مرخصی داشتی، تغییرت را ثبت کن تا اپ گزینه‌های چیدن بقیه روز را پیشنهاد بدهد.',
    bodyEn: 'Whenever plans shift (a match, hangout, movie, or day off), log it once and pick from 1–3 smart ways to rebalance the rest of your day.',
  },
  {
    icon: Calendar,
    titleFa: 'تقویم ماهانه دوگانه (شمسی و میلادی)',
    titleEn: 'Dual Jalali & Gregorian Calendar',
    bodyFa: 'بین «شمسی اصلی / میلادی فرعی» و برعکس جابه‌جا شو، با یک نگاه تعطیلات و پیشرفت روزها را ببین و روی هر روز کلیک کن.',
    bodyEn: 'Switch between Jalali-first and Gregorian-first anytime, spot holidays and daily progress at a glance, and tap any day to inspect it.',
  },
  {
    icon: Sparkles,
    titleFa: 'بخش‌های ماژولار + شخصی‌سازی با AI',
    titleEn: 'Modular Features + AI Personalization',
    bodyFa: 'در «تنظیمات» هر بخشی را که نیاز نداری خاموش کن، تم و سبک ظاهری را عوض کن، و هر زمان خواستی دوباره با پرامپت AI برنامه‌ات را آپدیت کن.',
    bodyEn: 'Toggle off modules you do not need, switch between distinct visual themes, and re-import your custom lifestyle via AI anytime.',
  },
  {
    icon: BarChart3,
    titleFa: 'گزارش‌گیری، PDF و بکاپ ۱۰۰٪ محلی',
    titleEn: 'Reports, PDF Export & 100% Local Data',
    bodyFa: 'از برنامه روزانه، هفتگی، ماهانه و گزارش کار خروجی PDF بگیر. همه داده‌ها فقط روی دستگاه خودت هستند و هر زمان می‌توانی بکاپ JSON بگیری.',
    bodyEn: 'Export daily, weekly, monthly, or work reports to PDF. Everything stays private on your device with instant JSON backup.',
  },
];

export const AppTourModal: React.FC<AppTourModalProps> = ({ lang = 'fa', onDone }) => {
  const [idx, setIdx] = useState(0);
  const current = TOUR_STEPS[idx];
  const Icon = current.icon;
  const isLast = idx === TOUR_STEPS.length - 1;
  const isEn = lang === 'en';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md theme-card p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full theme-subtle text-slate-600 dark:text-slate-300">
            {isEn
              ? `Tour · ${idx + 1} of ${TOUR_STEPS.length}`
              : `تور آشنایی · ${fmtNum(idx + 1, lang)} از ${fmtNum(TOUR_STEPS.length, lang)}`}
          </span>
          <button
            onClick={onDone}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <span>{t(lang, 'skipTour')}</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center space-y-3 py-2">
          <div className="w-14 h-14 rounded-3xl bg-brand-gradient flex items-center justify-center text-white shadow-md">
            <Icon className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {isEn ? current.titleEn : current.titleFa}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {isEn ? current.bodyEn : current.bodyFa}
          </p>
        </div>

        <div className="flex justify-center gap-1.5">
          {TOUR_STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === idx ? 'w-6 bg-brand-primary' : 'w-1.5 bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            className="px-4 py-2.5 rounded-2xl theme-subtle text-xs font-semibold disabled:opacity-40"
          >
            {t(lang, 'prev')}
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onDone}
              className="flex-1 py-2.5 rounded-2xl bg-brand-gradient text-white text-xs font-bold shadow-sm"
            >
              {t(lang, 'startApp')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="flex-1 py-2.5 rounded-2xl bg-brand-primary text-white text-xs font-bold"
            >
              {t(lang, 'next')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
