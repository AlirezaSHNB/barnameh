import React, { useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { toPersianDigits } from '../engine/jalali';

interface AppTourModalProps {
  onDone: () => void;
}

const TOUR_STEPS = [
  {
    icon: CheckCircle2,
    title: 'صفحه «امروز» — تایم‌لاین آرام روزانه',
    body: 'برنامه روزت را با ساعت‌های رند می‌بینی. فقط کارهای مهم روز تیک‌خوردنی هستند تا خسته‌کننده نشود، و کنار آن آب و عادت‌های سریع روزانه را ثبت می‌کنی.',
  },
  {
    icon: SlidersHorizontal,
    title: 'دکمه «تغییر در برنامه» — پیشنهادهای هوشمند',
    body: 'هر وقت کار جدیدی (فوتبال، مهمانی، فیلم یا مورد آزاد)، حذف یک کار یا مرخصی داشتی، تغییرت را ثبت کن تا اپ ۱ تا ۳ پیشنهاد برای چیدن بقیه روز نشان بدهد — بدون دستکاری کارِ خودت!',
  },
  {
    icon: Calendar,
    title: 'تقویم ماهانه دوگانه (شمسی و میلادی)',
    body: 'می‌توانی بین «شمسی اصلی / میلادی فرعی» و برعکس جابه‌جا شوی، با یک نگاه تعطیلات و پیشرفت روزها را ببینی و با کلیک روی هر روز وارد جزئیاتش شوی.',
  },
  {
    icon: Sparkles,
    title: 'بخش‌های ماژولار + شخصی‌سازی با هوش مصنوعی',
    body: 'در «بیشتر -> شخصی‌سازی و تنظیمات» هر بخشی را که نیاز نداری خاموش کن، تم رنگی را عوض کن، و هر زمان خواستی دوباره با پرامپت AI برنامه‌ات را آپدیت کن.',
  },
  {
    icon: BarChart3,
    title: 'گزارش‌گیری، PDF و بکاپ ۱۰۰٪ محلی',
    body: 'از برنامه روزانه، هفتگی، ماهانه، سالانه و گزارش کار و مرخصی خروجی PDF بگیر. همه داده‌ها فقط روی دستگاه خودت هستند و هر زمان می‌توانی بکاپ JSON بگیری.',
  },
];

export const AppTourModal: React.FC<AppTourModalProps> = ({ onDone }) => {
  const [idx, setIdx] = useState(0);
  const current = TOUR_STEPS[idx];
  const Icon = current.icon;
  const isLast = idx === TOUR_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            تور آشنایی · {toPersianDigits(idx + 1)} از {toPersianDigits(TOUR_STEPS.length)}
          </span>
          <button
            onClick={onDone}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <span>رد کردن</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center space-y-3 py-2">
          <div className="w-14 h-14 rounded-3xl bg-brand-gradient flex items-center justify-center text-white shadow-md">
            <Icon className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">{current.title}</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {current.body}
          </p>
        </div>

        {/* Dots */}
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
            className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold disabled:opacity-40"
          >
            قبلی
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onDone}
              className="flex-1 py-2.5 rounded-2xl bg-brand-gradient text-white text-xs font-bold shadow-sm"
            >
              شروع استفاده از برنامه!
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="flex-1 py-2.5 rounded-2xl bg-brand-primary text-white text-xs font-bold"
            >
              بعدی
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
