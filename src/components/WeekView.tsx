import React, { useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, Clock, Utensils } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import {
  addDaysIso,
  EN_WEEKDAYS,
  formatDualDate,
  getPersianWeekdayIndex,
  getSaturdayOfWeek,
  PERSIAN_WEEKDAYS,
} from '../engine/jalali';
import { getDayType, getEffectiveDietPlan } from '../engine/template';
import { TimePicker } from './Pickers';
import { fmtNum, t } from '../i18n';

interface WeekViewProps {
  store: RoutineStore;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
}

export const WeekView: React.FC<WeekViewProps> = ({ store, selectedDate, onSelectDate }) => {
  const { state } = store;
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';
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
  const activeDual = formatDualDate(activeDay, state.settings.calendarMode, lang);
  const selectedEveningSnack = allSnacks.find((s) => s.id === activeMeal.eveningSnackId);

  const weeklyPlan = state.weeklyWorkPlans?.[weekStart] ?? { weekStartIso: weekStart };
  const activeWeekdayIdx = getPersianWeekdayIndex(activeDay);
  const activeDayOverride = weeklyPlan.dayOverrides?.[activeWeekdayIdx];
  const weekRangeLabel = `${formatDualDate(days[0], state.settings.calendarMode, lang).primary} ${t(lang, 'until')} ${formatDualDate(days[6], state.settings.calendarMode, lang).primary}`;
  const weekdayNames = isEn ? EN_WEEKDAYS : PERSIAN_WEEKDAYS;

  return (
    <div className="space-y-3.5 pb-28 lg:pb-10">
      {/* Compact 7-day Strip */}
      <div className="theme-card p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <button
            onClick={() => setWeekStart(addDaysIso(weekStart, -7))}
            className="p-2 shrink-0 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label={t(lang, 'prev')}
          >
            {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
          <div className="text-center min-w-0">
            <h2 className="text-sm font-bold text-slate-800 dark:text-white flex items-center justify-center gap-1.5">
              <Utensils className="w-4 h-4 text-brand-secondary shrink-0" />
              <span className="truncate">{t(lang, 'weekPlanner')}</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">{weekRangeLabel}</p>
          </div>
          <button
            onClick={() => setWeekStart(addDaysIso(weekStart, 7))}
            className="p-2 shrink-0 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label={t(lang, 'next')}
          >
            {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {days.map((iso) => {
            const dual = formatDualDate(iso, state.settings.calendarMode, lang);
            const meal = state.mealPlans[iso];
            const dType = getDayType(iso, state);
            const missingCount =
              !state.settings.enabledModules.diet
                ? 0
                : dType === 'workday'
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
                className={`min-w-0 overflow-hidden flex flex-col items-center py-2 px-0.5 rounded-2xl border transition ${
                  isActive
                    ? 'bg-brand-primary text-white border-transparent shadow-xs'
                    : isNear && missingCount > 0
                    ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300/70 dark:border-amber-700 text-slate-800 dark:text-slate-100'
                    : 'theme-subtle border-transparent text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="text-[10px] opacity-75 truncate max-w-full">
                  {dual.weekday.slice(0, 2)}
                </span>
                <span className="text-xs sm:text-sm font-bold mt-0.5">{dual.primaryDayNum}</span>
                {state.settings.enabledModules.diet &&
                  (missingCount > 0 ? (
                    <span
                      className={`mt-1 w-4 h-4 flex items-center justify-center rounded-full text-[9px] font-bold ${
                        isActive
                          ? 'bg-white/25 text-white'
                          : isNear
                          ? 'bg-amber-500 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {fmtNum(missingCount, lang)}
                    </span>
                  ) : (
                    <span className={`mt-1 text-[10px] font-bold ${isActive ? 'text-emerald-200' : 'text-emerald-500'}`}>
                      ✓
                    </span>
                  ))}
              </button>
            );
          })}
        </div>
      </div>

      {/* Weekly Default Enter & Exit Time Planner */}
      {state.settings.enabledModules.work && (
        <div className="theme-card p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-brand-primary shrink-0" />
                <span className="truncate">{t(lang, 'weeklyWorkTitle')}</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">{t(lang, 'weeklyWorkDesc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setWeekStart(addDaysIso(getSaturdayOfWeek(selectedDate), 7))}
              className="px-3 py-1.5 rounded-xl bg-brand-soft text-brand-primary text-xs font-semibold hover:opacity-80 shrink-0"
            >
              {t(lang, 'nextWeekBtn')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl theme-subtle">
            <TimePicker
              label={t(lang, 'defaultWeekIn')}
              allowClear
              lang={lang}
              value={weeklyPlan.defaultCheckIn ?? ''}
              onChange={(v) =>
                store.updateWeeklyWorkPlan(weekStart, { defaultCheckIn: v || undefined })
              }
              placeholder={fmtNum(state.settings.defaultCheckIn, lang)}
              presets={['08:30', '09:00', '09:15', '09:30']}
            />
            <TimePicker
              label={t(lang, 'defaultWeekOut')}
              allowClear
              lang={lang}
              value={weeklyPlan.defaultCheckOut ?? ''}
              onChange={(v) =>
                store.updateWeeklyWorkPlan(weekStart, { defaultCheckOut: v || undefined })
              }
              placeholder={t(lang, 'monthlyAvgPlaceholder')}
              presets={['17:00', '17:15', '18:00', '18:15', '19:00']}
            />
          </div>

          {activeWeekdayIdx <= 4 && (
            <div className="space-y-2 pt-1 text-xs">
              <p className="font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'dayOverrideLabel')} {weekdayNames[activeWeekdayIdx]} ({activeDual.primary}):
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <TimePicker
                  compact
                  allowClear
                  lang={lang}
                  label={t(lang, 'dayIn')}
                  value={activeDayOverride?.checkIn ?? ''}
                  onChange={(v) =>
                    store.updateWeeklyWorkPlan(weekStart, {
                      dayOverrides: {
                        [activeWeekdayIdx]: {
                          ...activeDayOverride,
                          checkIn: v || undefined,
                        },
                      },
                    })
                  }
                  placeholder={t(lang, 'sameAsWeek')}
                />
                <TimePicker
                  compact
                  allowClear
                  lang={lang}
                  label={t(lang, 'dayOut')}
                  value={activeDayOverride?.checkOut ?? ''}
                  onChange={(v) =>
                    store.updateWeeklyWorkPlan(weekStart, {
                      dayOverrides: {
                        [activeWeekdayIdx]: {
                          ...activeDayOverride,
                          checkOut: v || undefined,
                        },
                      },
                    })
                  }
                  placeholder={t(lang, 'sameAsWeek')}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Daily Meal Picker */}
      {state.settings.enabledModules.diet && (
        <div className="theme-card p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {activeDual.weekday} · {activeDual.primary}
            </h3>
            <p className="text-xs text-slate-400">{activeDual.secondary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{t(lang, 'breakfast')}</span>
              <select
                value={activeMeal.breakfastId ?? ''}
                onChange={(e) =>
                  store.updateMealSelection(activeDay, { breakfastId: e.target.value || undefined })
                }
                className="w-full max-w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
              >
                <option value="">— {t(lang, 'notSelected')} —</option>
                {breakfastItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t(lang, 'lunchInputLabel')}
              </span>
              <input
                type="text"
                placeholder={isEn ? 'e.g. Caesar salad / grilled chicken' : 'مثلاً: سالاد سزار یا قورمه سبزی'}
                value={activeMeal.lunchNote ?? ''}
                onChange={(e) => store.updateMealSelection(activeDay, { lunchNote: e.target.value })}
                className="w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
              />
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t(lang, 'morningSnack')}
              </span>
              <select
                value={activeMeal.morningSnackId ?? ''}
                onChange={(e) =>
                  store.updateMealSelection(activeDay, { morningSnackId: e.target.value || undefined })
                }
                className="w-full max-w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
              >
                <option value="">— {t(lang, 'notSelected')} —</option>
                {allSnacks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t(lang, 'eveningSnack')}
              </span>
              <select
                value={activeMeal.eveningSnackId ?? ''}
                onChange={(e) =>
                  store.updateMealSelection(activeDay, { eveningSnackId: e.target.value || undefined })
                }
                className="w-full max-w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
              >
                <option value="">— {t(lang, 'notSelected')} —</option>
                {allSnacks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} {item.perishable ? '⚠️' : '✓'}
                  </option>
                ))}
              </select>
              {activeDayType === 'workday' && selectedEveningSnack?.perishable && (
                <p className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(lang, 'perishableWarn')}</span>
                </p>
              )}
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t(lang, 'dinner')}
              </span>
              <select
                value={activeMeal.dinnerId ?? ''}
                onChange={(e) =>
                  store.updateMealSelection(activeDay, { dinnerId: e.target.value || undefined })
                }
                className="w-full max-w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
              >
                <option value="">— {t(lang, 'notSelected')} —</option>
                {dinnerItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 min-w-0">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t(lang, 'lateNight')}
              </span>
              <select
                value={activeMeal.lateNightId ?? ''}
                onChange={(e) =>
                  store.updateMealSelection(activeDay, { lateNightId: e.target.value || undefined })
                }
                className="w-full max-w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
              >
                <option value="">— {t(lang, 'notSelected')} —</option>
                {lateNightItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
