import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  Footprints,
  Headphones,
  Pill,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { DayChange, FootballMatch, MealSlot, Proposal } from '../types';
import { addDaysIso, formatDualDate, toPersianDigits } from '../engine/jalali';
import { newChangeId, proposeForAdd, proposeForExit } from '../engine/planner';
import { buildDaySchedule, isCheckableBlock } from '../engine/schedule';
import { dosesForDate, SLOT_LABELS } from '../engine/supplements';
import { fmt, fmtHours, nowHHMM, toDayMin, toMin } from '../engine/time';
import { calculateWorkCycle, loggedHours } from '../engine/workHours';
import { ProposalPicker } from './ProposalPicker';
import { TimePicker } from './Pickers';

interface TodayViewProps {
  store: RoutineStore;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  onOpenChangeModal: (initialTab?: 'add' | 'remove' | 'leave') => void;
}

const DAY_TYPE_LABELS: Record<string, { label: string; tone: string }> = {
  workday: { label: 'روز کاری', tone: 'bg-[#004D98]/10 text-[#004D98] dark:bg-[#004D98]/25 dark:text-blue-200' },
  thursday: { label: 'پنجشنبه آزاد', tone: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' },
  friday: { label: 'جمعه (نیمه‌آزاد)', tone: 'bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  holiday: { label: 'تعطیل رسمی', tone: 'bg-[#A50044]/10 text-[#A50044] dark:bg-[#A50044]/25 dark:text-rose-200' },
  leave: { label: 'مرخصی روزانه', tone: 'bg-purple-500/10 text-purple-700 dark:text-purple-300' },
};

const CATEGORY_DOT: Record<string, string> = {
  core: 'bg-slate-400',
  meal: 'bg-emerald-500',
  commute: 'bg-sky-500',
  work: 'bg-[#004D98]',
  health: 'bg-teal-500',
  leisure: 'bg-amber-500',
  sleep: 'bg-indigo-500',
  football: 'bg-[#A50044]',
  custom: 'bg-fuchsia-500',
};

export const TodayView: React.FC<TodayViewProps> = ({
  store,
  selectedDate,
  onSelectDate,
  onOpenChangeModal,
}) => {
  const { state } = store;
  const dual = formatDualDate(selectedDate, state.settings.calendarMode);
  const schedule = buildDaySchedule(selectedDate, state);
  const { dayType, display, blocks, warnings, pendingFixtures, changes } = schedule;

  const dayLog = state.dayLogs[selectedDate] ?? {
    date: selectedDate,
    completedTaskIds: [],
    waterLiters: 0,
    metroWalkFast: null,
    exerciseDone: false,
    bookDone: false,
    podcastDone: false,
    takenDoses: [],
    changes: [],
  };

  const workLog = state.workLogs[selectedDate];
  const workCycle = calculateWorkCycle(selectedDate, state);
  const suggestedExit = workCycle.suggestedExit(selectedDate);
  const workedToday = loggedHours(workLog);

  // Proposal modal triggered by late/early exit or pending football match
  const [exitProposals, setExitProposals] = useState<{ exit: string; proposals: Proposal[] } | null>(null);
  const [matchModal, setMatchModal] = useState<{ match: FootballMatch; proposals: Proposal[] } | null>(null);

  const checkableBlocks = blocks.filter(isCheckableBlock);
  const completedCount = checkableBlocks.filter((b) => dayLog.completedTaskIds.includes(b.id)).length;
  const progressPct =
    checkableBlocks.length > 0 ? Math.round((completedCount / checkableBlocks.length) * 100) : 0;

  // Due supplement doses today
  const dueDoses: { supId: string; name: string; slot: MealSlot; low: boolean }[] = [];
  for (const sup of state.supplements) {
    for (const slot of dosesForDate(sup, selectedDate)) {
      dueDoses.push({
        supId: sup.id,
        name: sup.name,
        slot,
        low: sup.stockCount <= sup.lowStockThreshold,
      });
    }
  }

  const handleExitChange = (newExit: string) => {
    store.updateWorkLog(selectedDate, { checkOut: newExit || undefined });
    if (!newExit) return;
    const diff = Math.abs(toMin(newExit) - toMin(suggestedExit));
    if (diff >= 20) {
      const props = proposeForExit(
        selectedDate,
        state,
        dayLog.params ?? {},
        newExit,
        suggestedExit,
        changes
      );
      setExitProposals({ exit: newExit, proposals: props });
    }
  };

  const confirmExitProposal = (proposal: Proposal, applyNextDay: boolean) => {
    if (!exitProposals) return;
    const chg: DayChange = {
      id: newChangeId(),
      kind: 'exit',
      title: `خروج ساعت ${toPersianDigits(exitProposals.exit)}`,
      adjustments: proposal.adjustments,
      params: proposal.params,
      optionTitle: proposal.title,
    };
    const nextDay = applyNextDay ? addDaysIso(selectedDate, 1) : undefined;
    store.applyDayChange(
      selectedDate,
      chg,
      nextDay,
      applyNextDay ? { sleepEarlyRecommended: true, noCaffeineAfter15: true } : undefined
    );
    setExitProposals(null);
  };

  const openMatchProposals = (m: FootballMatch) => {
    const start = toDayMin(m.timeConfirmed ? m.time : '21:15');
    const end = start + m.durationMinutes;
    const props = proposeForAdd(blocks, {
      title: `${m.home}${m.away ? ` - ${m.away}` : ''}`,
      start,
      end,
      itemType: 'football',
      compatibleWithMeals: true,
    });
    setMatchModal({ match: m, proposals: props });
  };

  const confirmMatchProposal = (proposal: Proposal, applyNextDay: boolean) => {
    if (!matchModal) return;
    const m = matchModal.match;
    const start = toDayMin(m.timeConfirmed ? m.time : '21:15');
    const end = start + m.durationMinutes;
    const chg: DayChange = {
      id: newChangeId(),
      kind: 'add',
      title: `${m.home}${m.away ? ` - ${m.away}` : ''}`,
      itemType: 'football',
      start,
      end,
      compatibleWithMeals: true,
      matchId: m.id,
      adjustments: proposal.adjustments,
      params: proposal.params,
      optionTitle: proposal.title,
    };
    const nextDay = applyNextDay ? addDaysIso(selectedDate, 1) : undefined;
    store.applyDayChange(
      selectedDate,
      chg,
      nextDay,
      applyNextDay ? { sleepEarlyRecommended: true, noCaffeineAfter15: true } : undefined
    );
    setMatchModal(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pb-28 lg:pb-10 items-start">
      {/* Side Column on Desktop (Controls & Trackers) */}
      <div className="lg:col-span-5 space-y-4">
        {/* Top Date Header Card */}
        <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => onSelectDate(addDaysIso(selectedDate, -1))}
              className="p-2 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition"
              aria-label="روز قبل"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="text-center">
              <div className="flex items-center justify-center gap-2 mb-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {dual.weekday}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${DAY_TYPE_LABELS[dayType].tone}`}
                >
                  {DAY_TYPE_LABELS[dayType].label}
                </span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {dual.primary}
              </h1>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{dual.secondary}</p>
            </div>

            <button
              onClick={() => onSelectDate(addDaysIso(selectedDate, 1))}
              className="p-2 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition"
              aria-label="روز بعد"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <span>کارهای مهم امروز</span>
              <span className="font-semibold text-[#004D98] dark:text-blue-300">
                {toPersianDigits(completedCount)} از {toPersianDigits(checkableBlocks.length)} ({toPersianDigits(progressPct)}٪)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#A50044] to-[#004D98] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Inline Editable Work Check-In / Check-Out + Daily Worked Hours */}
        {dayType === 'workday' && state.settings.enabledModules.work && (
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white">
                <Clock className="w-4 h-4 text-[#004D98]" />
                <span>ساعت کار ({workCycle.range.label})</span>
              </div>
              <span className="text-[11px] font-semibold text-[#004D98] dark:text-blue-300">
                خروج پیشنهادی: {toPersianDigits(suggestedExit)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">ساعت ورود</span>
                  <button
                    onClick={() => store.updateWorkLog(selectedDate, { checkIn: nowHHMM() })}
                    className="text-[10px] font-semibold text-[#004D98] dark:text-blue-300 hover:underline"
                  >
                    الان
                  </button>
                </div>
                <TimePicker
                  compact
                  allowClear
                  value={workLog?.checkIn ?? ''}
                  onChange={(v) => store.updateWorkLog(selectedDate, { checkIn: v || undefined })}
                  placeholder="ثبت ورود"
                  presets={['09:00', '09:15', '09:30']}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">ساعت خروج</span>
                  <button
                    onClick={() => handleExitChange(nowHHMM())}
                    className="text-[10px] font-semibold text-[#A50044] dark:text-rose-300 hover:underline"
                  >
                    الان
                  </button>
                </div>
                <TimePicker
                  compact
                  allowClear
                  value={workLog?.checkOut ?? ''}
                  onChange={handleExitChange}
                  placeholder="ثبت خروج"
                  presets={['17:15', '18:15', '19:00']}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-500">
                میانگین لازم روزهای باقی‌مانده: <strong>{toPersianDigits(fmtHours(workCycle.avgPerDay))}</strong>
              </span>
              {workedToday !== undefined && (
                <span className="px-2.5 py-1 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold">
                  کارکرد امروز: {toPersianDigits(fmtHours(workedToday))}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Water & Quick Daily Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-2xl bg-[#004D98]/10 text-[#004D98] dark:bg-blue-500/15 dark:text-blue-300">
                  <Droplets className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">آب امروز</p>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {toPersianDigits(dayLog.waterLiters.toFixed(2))} / ۲.۵ لیتر
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => store.adjustWater(selectedDate, -0.25)}
                  className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-sm"
                >
                  −
                </button>
                <button
                  onClick={() => store.adjustWater(selectedDate, 0.25)}
                  className="px-3 h-8 rounded-xl bg-[#004D98] text-white font-semibold text-xs hover:bg-[#00356B]"
                >
                  +۲۵۰ml
                </button>
              </div>
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#004D98] transition-all"
                style={{ width: `${Math.min(100, (dayLog.waterLiters / 2.5) * 100)}%` }}
              />
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-sm">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2.5">ثبت سریع روزانه</p>
            <div className="grid grid-cols-3 gap-2">
              {state.settings.quickHabits.map((h) => {
                const isDone =
                  (dayLog.doneHabits ?? []).includes(h.id) ||
                  (h.id === 'exercise' && dayLog.exerciseDone) ||
                  (h.id === 'book' && dayLog.bookDone) ||
                  (h.id === 'podcast' && dayLog.podcastDone);
                return (
                  <button
                    key={h.id}
                    onClick={() => store.toggleQuickHabit(selectedDate, h.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded-2xl text-xs font-medium border transition ${
                      isDone
                        ? 'bg-brand-primary text-white border-transparent'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
                    }`}
                  >
                    <span className="text-base leading-none">{h.emoji}</span>
                    <span className="truncate max-w-full">{h.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Metro Fast Walk Prompt */}
        {dayType === 'workday' && (
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              <Footprints className="w-4 h-4 text-[#A50044]" />
              <span>مسیر مترو را تند رفتی؟</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => store.updateDayLog(selectedDate, (l) => ({ ...l, metroWalkFast: true }))}
                className={`py-2 rounded-xl text-xs font-semibold border transition ${
                  dayLog.metroWalkFast === true
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                بله (۱۵–۲۰ دقیقه)
              </button>
              <button
                onClick={() => store.updateDayLog(selectedDate, (l) => ({ ...l, metroWalkFast: false }))}
                className={`py-2 rounded-xl text-xs font-semibold border transition ${
                  dayLog.metroWalkFast === false
                    ? 'bg-[#A50044] text-white border-[#A50044]'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                نه (۳۰ دقیقه جبرانی)
              </button>
            </div>
          </div>
        )}

        {/* Supplements Due Today */}
        {state.settings.enabledModules.supplements && dueDoses.length > 0 && (
        <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <Pill className="w-4 h-4 text-[#A50044]" />
              <span>مکمل‌های امروز ({toPersianDigits(dueDoses.length)} دوز)</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {dueDoses.map((d) => {
              const key = `${d.supId}:${d.slot}`;
              const taken = dayLog.takenDoses.includes(key);
              return (
                <button
                  key={key}
                  onClick={() => store.toggleDose(selectedDate, d.supId, d.slot)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs border transition ${
                    taken
                      ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-800 dark:text-emerald-200 line-through opacity-80'
                      : d.low
                      ? 'bg-amber-500/10 border-amber-400/50 text-amber-900 dark:text-amber-200'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center ${
                      taken ? 'bg-emerald-500 text-white' : 'border border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {taken && <Check className="w-3 h-3" />}
                  </span>
                  <span>{d.name}</span>
                  <span className="text-[10px] opacity-70">({SLOT_LABELS[d.slot]})</span>
                </button>
              );
            })}
          </div>
        </div>
        )}
      </div>

      {/* Main Column on Desktop (Warnings + Pending Matches + Timeline) */}
      <div className="lg:col-span-7 space-y-4">
        {warnings.length > 0 && (
          <div className="space-y-2">
            {warnings.map((w, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* Pending Football Fixtures Banner */}
        {state.settings.enabledModules.football && pendingFixtures.map((m) => (
          <div
            key={m.id}
            className="rounded-3xl bg-gradient-to-l from-[#A50044]/12 to-[#004D98]/12 border border-[#A50044]/30 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <p className="text-xs font-bold text-[#A50044] dark:text-rose-200">
                ⚽ امروز بازی داریم: {m.home} — {m.away}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                {m.timeConfirmed
                  ? `ساعت ${toPersianDigits(m.time)} (${m.competition})`
                  : 'ساعت دقیق هنوز اعلام نشده (از بخش فوتبال ساعتش را ثبت کن)'}
              </p>
            </div>
            {m.timeConfirmed && (
              <button
                onClick={() => openMatchProposals(m)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#A50044] text-white text-xs font-bold hover:bg-[#7E0034]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                تنظیم برنامه امروز برای بازی
              </button>
            )}
          </div>
        ))}

        {/* Applied Changes Chips (with Undo) */}
        {changes.length > 0 && (
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-4 space-y-2">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">تغییرات اعمال‌شده امروز:</p>
            <div className="flex flex-wrap gap-2">
              {changes.map((c) => (
                <div
                  key={c.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#004D98]/10 text-[#004D98] dark:text-blue-200 text-xs"
                >
                  <span className="font-semibold">{c.title}</span>
                  <span className="opacity-70 text-[11px]">({c.optionTitle})</span>
                  <button
                    onClick={() => store.removeDayChange(selectedDate, c.id)}
                    className="hover:text-rose-500"
                    title="لغو این تغییر"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Daily Timeline */}
        <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-bold text-slate-800 dark:text-white">برنامه روز</h2>
            <button
              onClick={() => onOpenChangeModal('add')}
              className="text-xs font-semibold text-[#A50044] dark:text-rose-300 hover:underline"
            >
              تغییر در برنامه
            </button>
          </div>

          <div className="space-y-2">
            {display.map((block) => {
              const isInfo = block.role === 'info';
              const checkable = !isInfo && isCheckableBlock(block);
              const done = checkable && dayLog.completedTaskIds.includes(block.id);
              const isFootball = block.category === 'football';
              const timeStr =
                block.timeLabel ??
                (block.duration >= 30
                  ? `${toPersianDigits(fmt(block.start))} تا ${toPersianDigits(fmt(block.start + block.duration))}`
                  : toPersianDigits(fmt(block.start)));

              return (
                <div
                  key={block.id}
                  onClick={() => checkable && store.toggleTask(selectedDate, block.id)}
                  className={`group flex items-start gap-3 p-3 rounded-2xl border transition ${
                    isInfo
                      ? 'border-dashed border-[#A50044]/40 bg-[#A50044]/5 cursor-default'
                      : isFootball
                      ? `bg-gradient-to-l from-[#A50044]/10 to-[#004D98]/10 border-[#A50044]/30 ${checkable ? 'cursor-pointer' : ''}`
                      : done
                      ? 'bg-slate-50/60 dark:bg-slate-800/30 border-transparent opacity-60 cursor-pointer'
                      : checkable
                      ? 'bg-slate-50/40 dark:bg-slate-900/30 border-slate-200/70 dark:border-slate-800 hover:border-[#004D98]/40 cursor-pointer'
                      : 'bg-transparent border-transparent px-3 py-2'
                  }`}
                >
                  <div className="pt-0.5 w-5 flex justify-center shrink-0">
                    {checkable ? (
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center transition ${
                          done
                            ? 'bg-[#004D98] text-white'
                            : 'border-2 border-slate-300 dark:border-slate-600 group-hover:border-[#004D98]'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" />}
                      </div>
                    ) : (
                      <span className={`w-2 h-2 rounded-full mt-1.5 ${CATEGORY_DOT[block.category]}`} />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold tabular-nums text-[#004D98] dark:text-blue-300">
                        {timeStr}
                      </span>
                      <span className={`w-2 h-2 rounded-full ${CATEGORY_DOT[block.category]}`} />
                      {block.strict && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#A50044]/10 text-[#A50044] dark:text-rose-300">
                          سفت
                        </span>
                      )}
                      {block.fixedCore && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          ثابت
                        </span>
                      )}
                      {block.adjusted && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300">
                          تنظیم‌شده
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm font-medium mt-0.5 ${
                        done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {block.title}
                    </p>
                    {block.subtitle && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {block.subtitle}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Automatic Late/Early Exit Proposals Modal */}
      {exitProposals && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">
                تغییر ساعت خروج ({toPersianDigits(exitProposals.exit)})
              </p>
              <button onClick={() => setExitProposals(null)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProposalPicker
              heading="برنامه عصر چطور تنظیم شود؟"
              subheading="ساعت خروجت با میانگین امروز تفاوت دارد؛ یک گزینه انتخاب کن:"
              proposals={exitProposals.proposals}
              onConfirm={confirmExitProposal}
            />
          </div>
        </div>
      )}

      {/* Pending Football Match Modal */}
      {matchModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">
                ⚽ {matchModal.match.home} — {matchModal.match.away} ({toPersianDigits(matchModal.match.time)})
              </p>
              <button onClick={() => setMatchModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProposalPicker
              heading="چطور بازی در برنامه امشب بنشیند؟"
              subheading="در طول فوتبال فقط کارهای همزمان (خوردن/نوشیدن) مجاز است؛ بقیه جابه‌جا می‌شوند."
              proposals={matchModal.proposals}
              onConfirm={confirmMatchProposal}
            />
          </div>
        </div>
      )}
    </div>
  );
};
