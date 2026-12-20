import React, { useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Utensils } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import {
  addDaysIso,
  formatDualDate,
  getSaturdayOfWeek,
  toPersianDigits,
} from '../engine/jalali';
import { getDayType, getEffectiveDietPlan } from '../engine/template';

interface WeekViewProps {
  store: RoutineStore;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
}

export const WeekView: React.FC<WeekViewProps> = ({ store, selectedDate, onSelectDate }) => {
  const { state } = store;
  const [weekStart, setWeekStart] = useState(() => getSaturdayOfWeek(selectedDate));
  const [activeDay, setActiveDay] = useState(selectedDate);

  const days = Array.from({ length: 7 }, (_, i) => addDaysIso(weekStart, i));
  const activePlan = getEffectiveDietPlan(activeDay, state);
  const allSnacks = activePlan?.items.snack ?? [];
  const breakfastItems = activePlan?.items.breakfast ?? [];
  const dinnerItems = activePlan?.items.dinner ?? [];
  const lateNightItems = activePlan?.items.lateNight ?? [];
  const activeMeal = state.mealPlans[activeDay] ?? {};
  const activeDayType = getDayType(activeDay, state);
  const activeDual = formatDualDate(activeDay, state.settings.calendarMode);
  const selectedEveningSnack = allSnacks.find((s) => s.id === activeMeal.eveningSnackId);

  return (
    <div className="space-y-4 pb-28 lg:pb-10">
      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => setWeekStart(addDaysIso(weekStart, -7))}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <h2 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
            <Utensils className="w-4 h-4 text-[#A50044]" />
            چیدن وعده‌های هفته
          </h2>
          <button
            onClick={() => setWeekStart(addDaysIso(weekStart, 7))}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {days.map((iso) => {
            const dual = formatDualDate(iso, state.settings.calendarMode);
            const meal = state.mealPlans[iso];
            const dType = getDayType(iso, state);
            const missingCount =
              dType === 'workday'
                ? [!meal?.breakfastId, !meal?.morningSnackId, !meal?.eveningSnackId, !meal?.dinnerId].filter(
                    Boolean
                  ).length
                : [!meal?.breakfastId, !meal?.dinnerId].filter(Boolean).length;
            const isNear = iso >= selectedDate && iso <= addDaysIso(selectedDate, 2);
            const isActive = iso === activeDay;

            return (
              <button
                key={iso}
                onClick={() => {
                  setActiveDay(iso);
                  onSelectDate(iso);
                }}
                className={`flex flex-col items-center py-2.5 px-1 rounded-2xl border transition ${
                  isActive
                    ? 'bg-[#004D98] text-white border-[#004D98]'
                    : isNear && missingCount > 0
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300/80 dark:border-amber-700 text-slate-800 dark:text-slate-100'
                    : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="text-[10px] opacity-80">{dual.weekday.slice(0, 2)}</span>
                <span className="text-sm font-bold mt-0.5">{dual.primaryDayNum}</span>
                {missingCount > 0 ? (
                  <span
                    className={`mt-1 text-[9px] px-1.5 rounded-full font-semibold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : isNear
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    {toPersianDigits(missingCount)} خالی
                  </span>
                ) : (
                  <span className="mt-1 text-[9px] text-emerald-500 font-bold">✓</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-5 shadow-sm space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {activeDual.weekday}، {activeDual.primary}
          </h3>
          <p className="text-xs text-slate-400">{activeDual.secondary}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">صبحانه</span>
            <select
              value={activeMeal.breakfastId ?? ''}
              onChange={(e) =>
                store.updateMealSelection(activeDay, { breakfastId: e.target.value || undefined })
              }
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs"
            >
              <option value="">-- انتخاب نشده --</option>
              {breakfastItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} — {item.details}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              ناهار (منوی شرکت یا رژیم)
            </span>
            <input
              type="text"
              placeholder="مثلاً: سالاد سزار (شرکت) یا قورمه سبزی"
              value={activeMeal.lunchNote ?? ''}
              onChange={(e) => store.updateMealSelection(activeDay, { lunchNote: e.target.value })}
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              میان‌وعده صبح (۱۱:۳۰)
            </span>
            <select
              value={activeMeal.morningSnackId ?? ''}
              onChange={(e) =>
                store.updateMealSelection(activeDay, { morningSnackId: e.target.value || undefined })
              }
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs"
            >
              <option value="">-- انتخاب نشده --</option>
              {allSnacks.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} {item.perishable ? '(یخچالی/فقط صبح)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              میان‌وعده عصر / قبل پیاده‌روی (۱۷:۳۰)
            </span>
            <select
              value={activeMeal.eveningSnackId ?? ''}
              onChange={(e) =>
                store.updateMealSelection(activeDay, { eveningSnackId: e.target.value || undefined })
              }
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs"
            >
              <option value="">-- انتخاب نشده --</option>
              {allSnacks.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} {item.perishable ? '⚠️ فاسدشدنی' : '✓ ماندگار'}
                </option>
              ))}
            </select>
            {activeDayType === 'workday' && selectedEveningSnack?.perishable && (
              <p className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                <AlertCircle className="w-3.5 h-3.5" />
                شرکت یخچال ندارد؛ برای عصر گزینه ماندگار بردار.
              </p>
            )}
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              شام (همراه ۱ پیاله ماست کم‌چرب)
            </span>
            <select
              value={activeMeal.dinnerId ?? ''}
              onChange={(e) =>
                store.updateMealSelection(activeDay, { dinnerId: e.target.value || undefined })
              }
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs"
            >
              <option value="">-- انتخاب نشده --</option>
              {dinnerItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} — {item.details}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              وعده آخر شب (سبک)
            </span>
            <select
              value={activeMeal.lateNightId ?? ''}
              onChange={(e) =>
                store.updateMealSelection(activeDay, { lateNightId: e.target.value || undefined })
              }
              className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs"
            >
              <option value="">-- انتخاب نشده --</option>
              {lateNightItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} — {item.details}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </div>
  );
};
