import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Calendar as CalIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import {
  formatDualDate,
  getPersianWeekdayIndex,
  monthCursorFor,
  monthDays,
  PERSIAN_WEEKDAYS_SHORT,
  shiftMonthCursor,
  toPersianDigits,
} from '../engine/jalali';
import { buildDaySchedule, isCheckableBlock } from '../engine/schedule';
import { getDayType } from '../engine/template';

interface CalendarViewProps {
  store: RoutineStore;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  onJumpToTodayView: (iso: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  store,
  selectedDate,
  onSelectDate,
  onJumpToTodayView,
}) => {
  const { state } = store;
  const mode = state.settings.calendarMode;
  const [cursor, setCursor] = useState(() => monthCursorFor(selectedDate, mode));

  useEffect(() => {
    setCursor(monthCursorFor(selectedDate, mode));
  }, [mode]);

  const { title: monthTitle, days: daysIso } = monthDays(cursor, mode);
  const firstWeekdayOffset = daysIso.length > 0 ? getPersianWeekdayIndex(daysIso[0]) : 0;

  const selectedDetail = buildDaySchedule(selectedDate, state);
  const selectedDual = formatDualDate(selectedDate, mode);
  const selectedHoliday = state.holidays.find((h) => h.date === selectedDate);
  const selectedMeal = state.mealPlans[selectedDate];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-28 lg:pb-10 items-start">
      {/* Month Calendar Card */}
      <div className="lg:col-span-8 rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCursor((c) => shiftMonthCursor(c, -1))}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="ماه قبل"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold text-slate-900 dark:text-white min-w-[120px] text-center">
              {monthTitle}
            </h2>
            <button
              onClick={() => setCursor((c) => shiftMonthCursor(c, 1))}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              aria-label="ماه بعد"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>

          <button
            onClick={() =>
              store.updateSettings({
                calendarMode: mode === 'jalali-primary' ? 'gregorian-primary' : 'jalali-primary',
              })
            }
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#004D98]" />
            <span>{mode === 'jalali-primary' ? 'شمسی / میلادی' : 'میلادی / شمسی'}</span>
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400 mb-2">
          {PERSIAN_WEEKDAYS_SHORT.map((w, i) => (
            <div key={w} className={i === 6 ? 'text-[#A50044]' : ''}>
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekdayOffset }).map((_, idx) => (
            <div key={`empty-${idx}`} />
          ))}

          {daysIso.map((iso) => {
            const dType = getDayType(iso, state);
            const dual = formatDualDate(iso, mode);
            const hasFootball =
              state.settings.enabledModules.football &&
              state.footballMatches.some((m) => m.date === iso);
            const isHoliday = dType === 'holiday' || dType === 'friday';
            const hasLeave =
              state.settings.enabledModules.work && (state.workLogs[iso]?.leaveHours ?? 0) > 0;
            const meal = state.mealPlans[iso];
            const missingMeal =
              state.settings.enabledModules.diet &&
              Boolean(state.dietPlan) &&
              dType === 'workday' &&
              (!meal?.breakfastId || !meal?.dinnerId || !meal?.morningSnackId);
            const dayLog = state.dayLogs[iso];
            const sched = buildDaySchedule(iso, state);
            const checkable = sched.blocks.filter(isCheckableBlock);
            const pct =
              dayLog && checkable.length > 0
                ? Math.round(
                    (checkable.filter((b) => dayLog.completedTaskIds.includes(b.id)).length /
                      checkable.length) *
                      100
                  )
                : 0;
            const isSelected = iso === selectedDate;

            return (
              <button
                key={iso}
                onClick={() => onSelectDate(iso)}
                className={`relative flex flex-col items-center justify-between py-2 px-1 min-h-[70px] sm:min-h-[80px] rounded-2xl border text-center transition ${
                  isSelected
                    ? 'bg-brand-primary text-white border-transparent shadow-sm'
                    : isHoliday
                    ? 'bg-[#A50044]/6 dark:bg-[#A50044]/15 border-[#A50044]/20 text-slate-900 dark:text-slate-100'
                    : 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800 text-slate-800 dark:text-slate-100 hover:border-slate-400/50'
                }`}
              >
                {/* Primary date on top, secondary cleanly below it */}
                <div className="flex flex-col items-center">
                  <span
                    className={`text-sm font-bold leading-tight ${
                      isSelected ? 'text-white' : isHoliday ? 'text-[#A50044] dark:text-rose-300' : ''
                    }`}
                  >
                    {dual.primaryDayNum}
                  </span>
                  <span
                    dir="ltr"
                    className={`text-[9px] leading-tight mt-0.5 whitespace-nowrap ${
                      isSelected ? 'text-white/75' : 'text-slate-400'
                    }`}
                  >
                    {dual.secondaryDayNum}
                  </span>
                </div>

                {/* Clean centered indicators row */}
                <div className="flex items-center justify-center gap-1 mt-1 h-3">
                  {hasFootball && (
                    <span className="text-[10px] leading-none" title="فوتبال">
                      ⚽
                    </span>
                  )}
                  {hasLeave && <span className="w-1.5 h-1.5 rounded-full bg-purple-500" title="مرخصی" />}
                  {missingMeal && !isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="وعده انتخاب نشده" />
                  )}
                </div>

                {/* Slim progress strip */}
                <div
                  className={`h-1 w-4/5 rounded-full mt-1 overflow-hidden ${
                    isSelected ? 'bg-white/25' : 'bg-slate-200/70 dark:bg-slate-800'
                  }`}
                >
                  {pct > 0 && (
                    <div
                      className={`h-full rounded-full ${isSelected ? 'bg-amber-300' : 'bg-brand-primary'}`}
                      style={{ width: `${pct}%` }}
                    />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">⚽ فوتبال</span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#A50044]" /> تعطیل رسمی / جمعه
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-purple-500" /> مرخصی
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> وعده انتخاب‌نشده
          </span>
        </div>
      </div>

      {/* Selected Day Detail Card */}
      <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-5 shadow-sm space-y-4">
        <div>
          <p className="text-xs text-slate-400">{selectedDual.weekday}</p>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selectedDual.primary}</h3>
          <p className="text-xs text-slate-400">{selectedDual.secondary}</p>
        </div>

        {selectedHoliday && (
          <div className="rounded-2xl bg-[#A50044]/10 text-[#A50044] dark:text-rose-200 px-3 py-2 text-xs font-medium">
            تعطیل: {selectedHoliday.title}
          </div>
        )}

        {selectedDetail.fixtures.length > 0 && (
          <div className="space-y-1.5">
            {selectedDetail.fixtures.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-2xl bg-gradient-to-l from-[#A50044]/10 to-[#004D98]/10 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-slate-800 dark:text-white">
                  ⚽ {m.home} {m.away ? `- ${m.away}` : ''}
                </span>
                <span className="font-bold text-[#A50044] dark:text-rose-300">
                  {m.timeConfirmed ? toPersianDigits(m.time) : 'TBD'}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <p>
            ناهار:{' '}
            <strong className="text-slate-900 dark:text-white">
              {selectedMeal?.lunchNote || 'انتخاب نشده'}
            </strong>
          </p>
          <p>
            تعداد کارهای روز:{' '}
            <strong className="text-slate-900 dark:text-white">
              {toPersianDigits(selectedDetail.blocks.length)} مورد
            </strong>
          </p>
          {selectedDetail.changes.length > 0 && (
            <p>
              تغییرات اعمال‌شده:{' '}
              <strong className="text-[#004D98] dark:text-blue-300">
                {toPersianDigits(selectedDetail.changes.length)} مورد
              </strong>
            </p>
          )}
        </div>

        <button
          onClick={() => onJumpToTodayView(selectedDate)}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-[#004D98] text-white text-xs font-bold hover:bg-[#00356B] transition"
        >
          <CalIcon className="w-4 h-4" />
          باز کردن برنامه کامل این روز
        </button>
      </div>
    </div>
  );
};
