import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Calendar as CalIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import {
  EN_WEEKDAYS_SHORT,
  formatDualDate,
  getPersianWeekdayIndex,
  monthCursorFor,
  monthDays,
  PERSIAN_WEEKDAYS_SHORT,
  shiftMonthCursor,
} from '../engine/jalali';
import { buildDaySchedule, isCheckableBlock } from '../engine/schedule';
import { getDayType } from '../engine/template';
import { fmtNum, t } from '../i18n';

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
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';
  const mode = state.settings.calendarMode;
  const [cursor, setCursor] = useState(() => monthCursorFor(selectedDate, mode));

  useEffect(() => {
    setCursor(monthCursorFor(selectedDate, mode));
  }, [mode]);

  const { title: monthTitle, days: daysIso } = monthDays(cursor, mode, lang);
  const firstWeekdayOffset = daysIso.length > 0 ? getPersianWeekdayIndex(daysIso[0]) : 0;
  const weekdaysShort = isEn ? EN_WEEKDAYS_SHORT : PERSIAN_WEEKDAYS_SHORT;

  const selectedDetail = buildDaySchedule(selectedDate, state);
  const selectedDual = formatDualDate(selectedDate, mode, lang);
  const selectedHoliday = state.holidays.find((h) => h.date === selectedDate);
  const selectedMeal = state.mealPlans[selectedDate];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-5 pb-28 lg:pb-10 items-start">
      {/* Month Calendar Card */}
      <div className="lg:col-span-8 theme-card p-3.5 sm:p-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCursor((c) => shiftMonthCursor(c, -1))}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              aria-label={t(lang, 'prev')}
            >
              {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white min-w-[100px] text-center">
              {monthTitle}
            </h2>
            <button
              onClick={() => setCursor((c) => shiftMonthCursor(c, 1))}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
              aria-label={t(lang, 'next')}
            >
              {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <button
            onClick={() =>
              store.updateSettings({
                calendarMode: mode === 'jalali-primary' ? 'gregorian-primary' : 'jalali-primary',
              })
            }
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl theme-subtle text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:opacity-85 shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-brand-primary shrink-0" />
            <span>{mode === 'jalali-primary' ? t(lang, 'jalaliGregorian') : t(lang, 'gregorianJalali')}</span>
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[11px] font-semibold text-slate-400 mb-1.5">
          {weekdaysShort.map((w, i) => (
            <div key={w} className={i === 6 ? 'text-brand-secondary' : ''}>
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {Array.from({ length: firstWeekdayOffset }).map((_, idx) => (
            <div key={`empty-${idx}`} />
          ))}

          {daysIso.map((iso) => {
            const dType = getDayType(iso, state);
            const dual = formatDualDate(iso, mode, lang);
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
                className={`relative min-w-0 overflow-hidden flex flex-col items-center justify-between py-1.5 px-0.5 min-h-[64px] sm:min-h-[76px] rounded-2xl border text-center transition ${
                  isSelected
                    ? 'bg-brand-primary text-white border-transparent shadow-sm'
                    : isHoliday
                    ? 'bg-brand-secondary-soft border-brand-secondary/20 text-slate-900 dark:text-slate-100'
                    : 'theme-subtle border-transparent text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col items-center w-full">
                  <span
                    className={`text-xs sm:text-sm font-bold leading-tight ${
                      isSelected ? 'text-white' : isHoliday ? 'text-brand-secondary' : ''
                    }`}
                  >
                    {dual.primaryDayNum}
                  </span>
                  <span
                    dir="ltr"
                    className={`text-[8px] sm:text-[9px] leading-tight mt-0.5 truncate max-w-full ${
                      isSelected ? 'text-white/75' : 'text-slate-400'
                    }`}
                  >
                    {dual.secondaryDayNum}
                  </span>
                </div>

                <div className="flex items-center justify-center gap-0.5 mt-1 h-2.5">
                  {hasFootball && <span className="text-[9px] leading-none">⚽</span>}
                  {hasLeave && <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />}
                  {missingMeal && !isSelected && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                </div>

                <div
                  className={`h-1 w-3/4 rounded-full mt-0.5 overflow-hidden ${
                    isSelected ? 'bg-white/25' : 'bg-slate-200/80 dark:bg-slate-800'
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

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          {state.settings.enabledModules.football && (
            <span className="flex items-center gap-1">⚽ {t(lang, 'navFootball')}</span>
          )}
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-brand-secondary" /> {t(lang, 'holiday')}
          </span>
          {state.settings.enabledModules.work && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-purple-500" /> {t(lang, 'leave')}
            </span>
          )}
          {state.settings.enabledModules.diet && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" /> {t(lang, 'missingMeal')}
            </span>
          )}
        </div>
      </div>

      {/* Selected Day Detail Card */}
      <div className="lg:col-span-4 theme-card p-4 sm:p-5 space-y-3.5 min-w-0">
        <div>
          <p className="text-xs text-slate-400">{selectedDual.weekday}</p>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">{selectedDual.primary}</h3>
          <p className="text-xs text-slate-400">{selectedDual.secondary}</p>
        </div>

        {selectedHoliday && (
          <div className="rounded-2xl bg-brand-secondary-soft text-brand-secondary px-3 py-2 text-xs font-medium">
            {selectedHoliday.title}
          </div>
        )}

        {selectedDetail.fixtures.length > 0 && (
          <div className="space-y-1.5">
            {selectedDetail.fixtures.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-brand-secondary-soft px-3 py-2 text-xs"
              >
                <span className="font-semibold text-slate-800 dark:text-white truncate">
                  ⚽ {m.home} {m.away ? `- ${m.away}` : ''}
                </span>
                <span className="font-bold text-brand-secondary shrink-0">
                  {m.timeConfirmed ? fmtNum(m.time, lang) : 'TBD'}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {state.settings.enabledModules.diet && (
            <p>
              {t(lang, 'lunchLabel')}:{' '}
              <strong className="text-slate-900 dark:text-white">
                {selectedMeal?.lunchNote || t(lang, 'notSelected')}
              </strong>
            </p>
          )}
          <p>
            {t(lang, 'dayTasksCount')}:{' '}
            <strong className="text-slate-900 dark:text-white">
              {fmtNum(selectedDetail.blocks.length, lang)} {t(lang, 'itemsUnit')}
            </strong>
          </p>
          {selectedDetail.changes.length > 0 && (
            <p>
              {t(lang, 'appliedChanges')}:{' '}
              <strong className="text-brand-primary">
                {fmtNum(selectedDetail.changes.length, lang)} {t(lang, 'itemsUnit')}
              </strong>
            </p>
          )}
        </div>

        <button
          onClick={() => onJumpToTodayView(selectedDate)}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-brand-primary text-white text-xs font-bold hover:opacity-90 transition"
        >
          <CalIcon className="w-4 h-4" />
          {t(lang, 'openDayPlan')}
        </button>
      </div>
    </div>
  );
};
