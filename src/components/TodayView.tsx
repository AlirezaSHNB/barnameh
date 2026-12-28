import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Pill,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { DayChange, FootballMatch, MealSlot, Proposal } from '../types';
import { addDaysIso, formatDualDate } from '../engine/jalali';
import { newChangeId, proposeForAdd, proposeForExit } from '../engine/planner';
import {
  buildDaySchedule,
  buildRelaxedGroups,
  isCheckableBlock,
  phaseForMinute,
  phaseMeta,
  shouldShowClockInRelaxed,
} from '../engine/schedule';
import { dosesForDate } from '../engine/supplements';
import { fmt, fmtHours, nowHHMM, toDayMin, toMin } from '../engine/time';
import { calculateWorkCycle, loggedHours } from '../engine/workHours';
import { ProposalPicker } from './ProposalPicker';
import { TimePicker } from './Pickers';
import { FocusTimerModal } from './FocusTimerModal';
import { ConsistencyCard } from './ConsistencyCard';
import { dayTypeLabel, fmtNum, slotLabel, t } from '../i18n';

interface TodayViewProps {
  store: RoutineStore;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  onOpenChangeModal: (initialTab?: 'add' | 'remove' | 'leave') => void;
}

const CATEGORY_DOT: Record<string, string> = {
  core: 'bg-slate-400',
  meal: 'bg-emerald-500',
  commute: 'bg-sky-500',
  work: 'bg-brand-primary',
  health: 'bg-teal-500',
  leisure: 'bg-amber-500',
  sleep: 'bg-indigo-500',
  football: 'bg-brand-secondary',
  custom: 'bg-fuchsia-500',
};

export const TodayView: React.FC<TodayViewProps> = ({
  store,
  selectedDate,
  onSelectDate,
  onOpenChangeModal,
}) => {
  const { state } = store;
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';
  const scheduleStyle = state.settings.scheduleStyle ?? 'timed';
  const isRelaxed = scheduleStyle === 'relaxed';
  const dual = formatDualDate(selectedDate, state.settings.calendarMode, lang);
  const schedule = buildDaySchedule(selectedDate, state);
  const { dayType, display, blocks, warnings, pendingFixtures, changes } = schedule;
  const relaxedGroups = isRelaxed ? buildRelaxedGroups(display) : [];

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

  const [exitProposals, setExitProposals] = useState<{ exit: string; proposals: Proposal[] } | null>(null);
  const [matchModal, setMatchModal] = useState<{ match: FootballMatch; proposals: Proposal[] } | null>(null);
  const [timerBlock, setTimerBlock] = useState<{ id: string; title: string; duration: number; checkable: boolean } | null>(null);

  const checkableBlocks = blocks.filter(isCheckableBlock);
  const completedCount = checkableBlocks.filter((b) => dayLog.completedTaskIds.includes(b.id)).length;
  const progressPct =
    checkableBlocks.length > 0 ? Math.round((completedCount / checkableBlocks.length) * 100) : 0;

  const nowObj = new Date();
  const nowMins = nowObj.getHours() * 60 + nowObj.getMinutes();
  const currentBlock = blocks.find(
    (b) => b.start <= nowMins && nowMins < b.start + Math.max(b.duration, 25)
  );
  const nextBlock =
    currentBlock ?? blocks.find((b) => b.start > nowMins) ?? blocks[blocks.length - 1];
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressPct / 100);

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
      title: isEn
        ? `Exit at ${exitProposals.exit}`
        : `خروج ساعت ${fmtNum(exitProposals.exit, lang)}`,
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-5 pb-28 lg:pb-10 items-start">
      {/* Side Column on Desktop */}
      <div className="lg:col-span-5 space-y-3.5 min-w-0">
        {/* Minimal Signature Hero Card */}
        <div className="hero-card-mesh text-white p-4 sm:p-5 shadow-md space-y-3.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => onSelectDate(addDaysIso(selectedDate, -1))}
              className="p-2 shrink-0 rounded-2xl bg-white/12 hover:bg-white/20 text-white transition"
              aria-label={t(lang, 'prev')}
            >
              {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>

            <div className="text-center flex-1 min-w-0">
              <div className="flex items-center justify-center gap-1.5 flex-wrap mb-0.5">
                <span className="text-[11px] font-medium text-white/80">{dual.weekday}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-white">
                  {dayTypeLabel(dayType, lang)}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">{dual.primary}</h1>
              <p className="text-[11px] text-white/70 truncate">{dual.secondary}</p>
            </div>

            <button
              onClick={() => onSelectDate(addDaysIso(selectedDate, 1))}
              className="p-2 shrink-0 rounded-2xl bg-white/12 hover:bg-white/20 text-white transition"
              aria-label={t(lang, 'next')}
            >
              {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Compact Progress Ring + Now/Next Spotlight */}
          <div className="flex items-center gap-3.5 rounded-2xl bg-white/10 backdrop-blur-xs p-3 border border-white/15">
            <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
              <svg className="w-14 h-14 -rotate-90" viewBox="0 0 60 60">
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] font-extrabold leading-none">
                  {fmtNum(progressPct, lang)}{isEn ? '%' : '٪'}
                </span>
                <span className="text-[9px] text-white/75 mt-0.5">
                  {fmtNum(completedCount, lang)}/{fmtNum(checkableBlocks.length, lang)}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse shrink-0" />
                <span className="text-[10px] font-semibold text-white/80 truncate">
                  {currentBlock ? t(lang, 'nowInPlan') : t(lang, 'upNext')}
                </span>
              </div>
              {nextBlock ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{nextBlock.title}</p>
                    <p className="text-[11px] text-white/75 tabular-nums truncate">
                      {isRelaxed && !shouldShowClockInRelaxed(nextBlock)
                        ? (() => {
                            const pm = phaseMeta(phaseForMinute(nextBlock.start));
                            return `${pm.emoji} ${isEn ? pm.labelEn : pm.labelFa}`;
                          })()
                        : nextBlock.timeLabel ?? fmtNum(fmt(nextBlock.start), lang)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTimerBlock({
                        id: nextBlock.id,
                        title: nextBlock.title,
                        duration: nextBlock.duration > 0 ? nextBlock.duration : 20,
                        checkable: isCheckableBlock(nextBlock),
                      })
                    }
                    className="p-2 shrink-0 rounded-xl bg-white/18 hover:bg-white/28 text-white transition"
                    title={isEn ? 'Start Focus Timer' : 'شروع تایمر این فعالیت'}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                </div>
              ) : (
                <p className="text-xs text-white/80">{t(lang, 'freeDayMsg')}</p>
              )}
            </div>
          </div>
        </div>

        {/* Work Check-In / Check-Out */}
        {dayType === 'workday' && state.settings.enabledModules.work && (
          <div className="theme-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-white min-w-0">
                <Clock className="w-4 h-4 text-brand-primary shrink-0" />
                <span className="truncate">{t(lang, 'workHours')}</span>
              </div>
              <span className="text-[11px] font-semibold text-brand-primary shrink-0">
                {t(lang, 'suggestedExit')}: {fmtNum(suggestedExit, lang)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-slate-500 truncate">{t(lang, 'checkIn')}</span>
                  <button
                    onClick={() => store.updateWorkLog(selectedDate, { checkIn: nowHHMM() })}
                    className="text-[10px] font-semibold text-brand-primary hover:underline shrink-0"
                  >
                    {t(lang, 'nowBtn')}
                  </button>
                </div>
                <TimePicker
                  compact
                  allowClear
                  lang={lang}
                  value={workLog?.checkIn ?? ''}
                  onChange={(v) => store.updateWorkLog(selectedDate, { checkIn: v || undefined })}
                  placeholder={t(lang, 'logCheckIn')}
                  presets={['09:00', '09:15', '09:30']}
                />
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] text-slate-500 truncate">{t(lang, 'checkOut')}</span>
                  <button
                    onClick={() => handleExitChange(nowHHMM())}
                    className="text-[10px] font-semibold text-brand-secondary hover:underline shrink-0"
                  >
                    {t(lang, 'nowBtn')}
                  </button>
                </div>
                <TimePicker
                  compact
                  allowClear
                  lang={lang}
                  value={workLog?.checkOut ?? ''}
                  onChange={handleExitChange}
                  placeholder={t(lang, 'logCheckOut')}
                  presets={['17:00', '18:00', '18:15', '19:00']}
                />
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
              <span className="text-slate-500">
                {t(lang, 'remainingAvg')}: <strong>{fmtNum(fmtHours(workCycle.avgPerDay), lang)}</strong>
              </span>
              {workedToday !== undefined && (
                <span className="px-2.5 py-0.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold">
                  {t(lang, 'workedToday')}: {fmtNum(fmtHours(workedToday), lang)}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Water & Quick Habits */}
        <div className="theme-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-2xl bg-brand-soft text-brand-primary shrink-0">
                <Droplets className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">{t(lang, 'waterToday')}</p>
                <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums truncate">
                  {fmtNum(dayLog.waterLiters.toFixed(2), lang)} / {fmtNum('2.5', lang)} {t(lang, 'litersUnit')}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => store.adjustWater(selectedDate, -0.25)}
                className="w-8 h-8 rounded-xl theme-subtle text-slate-600 dark:text-slate-300 font-bold text-sm"
              >
                −
              </button>
              <button
                onClick={() => store.adjustWater(selectedDate, 0.25)}
                className="px-3 h-8 rounded-xl bg-brand-primary text-white font-semibold text-xs hover:opacity-90"
              >
                +{fmtNum('250', lang)}ml
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {Array.from({ length: 10 }, (_, idx) => {
              const filled = dayLog.waterLiters >= (idx + 1) * 0.25;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    store.updateDayLog(selectedDate, (l) => ({
                      ...l,
                      waterLiters: (idx + 1) * 0.25,
                    }))
                  }
                  className={`flex-1 h-2 rounded-full transition-all ${
                    filled
                      ? 'bg-brand-primary'
                      : 'theme-subtle hover:opacity-80'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Quick Daily Habits */}
        {state.settings.quickHabits.length > 0 && (
          <div className="theme-card p-4">
            <p className="text-[11px] font-semibold text-slate-400 mb-2.5">{t(lang, 'quickDaily')}</p>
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
                    className={`min-w-0 flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-2xl text-[11px] font-medium border transition ${
                      isDone
                        ? 'bg-brand-primary text-white border-transparent shadow-xs'
                        : 'theme-subtle text-slate-600 dark:text-slate-300 border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className="text-base leading-none">{h.emoji}</span>
                    <span className="truncate max-w-full px-0.5">{h.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 7-Day Consistency Heatmap & 1-Tap Mood/Note */}
        <ConsistencyCard store={store} selectedDate={selectedDate} />

        {/* Supplements Due Today */}
        {state.settings.enabledModules.supplements && dueDoses.length > 0 && (
          <div className="theme-card p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 mb-2.5">
              <Pill className="w-4 h-4 text-brand-secondary shrink-0" />
              <span>
                {t(lang, 'supplementsToday')} ({fmtNum(dueDoses.length, lang)} {t(lang, 'doses')})
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {dueDoses.map((d) => {
                const key = `${d.supId}:${d.slot}`;
                const taken = dayLog.takenDoses.includes(key);
                return (
                  <button
                    key={key}
                    onClick={() => store.toggleDose(selectedDate, d.supId, d.slot)}
                    className={`max-w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs border transition ${
                      taken
                        ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-200 line-through opacity-75'
                        : d.low
                        ? 'bg-amber-500/10 border-amber-400/50 text-amber-900 dark:text-amber-200'
                        : 'theme-subtle border-transparent text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 shrink-0 rounded-full flex items-center justify-center ${
                        taken ? 'bg-emerald-500 text-white' : 'border border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {taken && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span className="truncate">{d.name}</span>
                    <span className="text-[10px] opacity-65 shrink-0">({slotLabel(d.slot, lang)})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Column (Warnings + Pending Matches + Timeline) */}
      <div className="lg:col-span-7 space-y-3.5 min-w-0">
        {warnings.length > 0 && (
          <div className="space-y-2">
            {warnings.map((w, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* Pending Football Fixtures Banner */}
        {state.settings.enabledModules.football &&
          pendingFixtures.map((m) => (
            <div
              key={m.id}
              className="theme-card bg-brand-secondary-soft p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-brand-secondary truncate">
                  ⚽ {t(lang, 'matchToday')}: {m.home} — {m.away}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-300 mt-0.5">
                  {m.timeConfirmed
                    ? `${fmtNum(m.time, lang)} · ${m.competition}`
                    : t(lang, 'tbdMatchHint')}
                </p>
              </div>
              {m.timeConfirmed && (
                <button
                  onClick={() => openMatchProposals(m)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-brand-secondary text-white text-xs font-bold hover:opacity-90 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t(lang, 'adjustForMatch')}
                </button>
              )}
            </div>
          ))}

        {/* Applied Changes Chips */}
        {changes.length > 0 && (
          <div className="theme-card p-3.5 space-y-2">
            <p className="text-[11px] font-semibold text-slate-400">{t(lang, 'appliedChanges')}</p>
            <div className="flex flex-wrap gap-1.5">
              {changes.map((c) => (
                <div
                  key={c.id}
                  className="max-w-full inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-brand-soft text-brand-primary text-xs"
                >
                  <span className="font-semibold truncate">{c.title}</span>
                  <button
                    onClick={() => store.removeDayChange(selectedDate, c.id)}
                    className="hover:text-rose-500 shrink-0"
                    title={t(lang, 'delete')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Daily Timeline (Timed vs. Relaxed Mode) */}
        <div className="theme-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-bold text-slate-800 dark:text-white truncate">
                {t(lang, 'daySchedule')}
              </h2>
              <div className="inline-flex rounded-xl theme-subtle p-0.5 text-[11px] font-semibold shrink-0">
                <button
                  type="button"
                  onClick={() => store.updateSettings({ scheduleStyle: 'timed' })}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    !isRelaxed
                      ? 'bg-brand-primary text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isEn ? 'Timed' : 'ساعتی'}
                </button>
                <button
                  type="button"
                  onClick={() => store.updateSettings({ scheduleStyle: 'relaxed' })}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    isRelaxed
                      ? 'bg-brand-primary text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isEn ? 'Relaxed' : 'آرام'}
                </button>
              </div>
            </div>
            <button
              onClick={() => onOpenChangeModal('add')}
              className="text-xs font-semibold text-brand-primary hover:underline shrink-0"
            >
              {t(lang, 'changePlan')}
            </button>
          </div>

          {isRelaxed ? (
            <div className="space-y-4">
              {relaxedGroups.map((group) => (
                <div key={group.phase} className="space-y-1.5">
                  <div className="flex items-center gap-1.5 px-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>{group.emoji}</span>
                    <span>{isEn ? group.labelEn : group.labelFa}</span>
                  </div>
                  <div className="space-y-1.5">
                    {group.blocks.map((block) => {
                      const isInfo = block.role === 'info';
                      const checkable = !isInfo && isCheckableBlock(block);
                      const done = checkable && dayLog.completedTaskIds.includes(block.id);
                      const isFootball = block.category === 'football';
                      const showClock = shouldShowClockInRelaxed(block);

                      return (
                        <div
                          key={block.id}
                          onClick={() => checkable && store.toggleTask(selectedDate, block.id)}
                          className={`group flex items-start gap-3 px-3.5 py-2.5 rounded-2xl border transition ${
                            isInfo
                              ? 'border-dashed border-brand-secondary/40 bg-brand-secondary-soft cursor-default'
                              : isFootball
                              ? `bg-brand-secondary-soft border-brand-secondary/30 ${checkable ? 'cursor-pointer' : ''}`
                              : done
                              ? 'border-transparent opacity-55 cursor-pointer'
                              : checkable
                              ? 'theme-subtle border-transparent hover:border-slate-300/80 dark:hover:border-slate-700 cursor-pointer'
                              : 'bg-transparent border-slate-100 dark:border-slate-800/70'
                          }`}
                        >
                          <div className="pt-0.5 w-5 flex justify-center shrink-0">
                            {checkable ? (
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center transition ${
                                  done
                                    ? 'bg-brand-primary text-white'
                                    : 'border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 group-hover:border-brand-primary'
                                }`}
                              >
                                {done && <Check className="w-3 h-3" />}
                              </div>
                            ) : (
                              <span
                                className={`w-2 h-2 rounded-full mt-1.5 ${CATEGORY_DOT[block.category]}`}
                              />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-sm font-medium break-words ${
                                  done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {block.title}
                              </p>
                              {showClock && (
                                <span className="shrink-0 text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-lg bg-brand-soft text-brand-primary">
                                  {fmtNum(fmt(block.start), lang)}
                                </span>
                              )}
                            </div>
                            {block.subtitle && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                                {block.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
          <div className="timeline-rail space-y-1.5">
            {display.map((block) => {
              const isInfo = block.role === 'info';
              const checkable = !isInfo && isCheckableBlock(block);
              const done = checkable && dayLog.completedTaskIds.includes(block.id);
              const isFootball = block.category === 'football';
              const isNow = currentBlock?.id === block.id;
              const timeStr =
                block.timeLabel ??
                (block.duration >= 30
                  ? `${fmtNum(fmt(block.start), lang)} ${t(lang, 'until')} ${fmtNum(fmt(block.start + block.duration), lang)}`
                  : fmtNum(fmt(block.start), lang));

              return (
                <div
                  key={block.id}
                  onClick={() => checkable && store.toggleTask(selectedDate, block.id)}
                  className={`relative group flex items-start gap-3 px-3 py-2.5 rounded-2xl border transition ${
                    isInfo
                      ? 'border-dashed border-brand-secondary/40 bg-brand-secondary-soft cursor-default'
                      : isNow
                      ? 'bg-brand-soft border-brand-primary/30'
                      : isFootball
                      ? `bg-brand-secondary-soft border-brand-secondary/30 ${checkable ? 'cursor-pointer' : ''}`
                      : done
                      ? 'border-transparent opacity-55 cursor-pointer'
                      : checkable
                      ? 'theme-subtle border-transparent hover:border-slate-300/80 dark:hover:border-slate-700 cursor-pointer'
                      : 'bg-transparent border-transparent py-2'
                  }`}
                >
                  <div className="pt-0.5 w-5 flex justify-center shrink-0 z-10">
                    {checkable ? (
                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center transition ${
                          done
                            ? 'bg-brand-primary text-white'
                            : 'border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 group-hover:border-brand-primary'
                        }`}
                      >
                        {done && <Check className="w-3 h-3" />}
                      </div>
                    ) : (
                      <span
                        className={`w-2.5 h-2.5 rounded-full mt-1.5 ring-4 ring-[var(--surface-card)] ${
                          isNow ? 'bg-brand-primary animate-pulse' : CATEGORY_DOT[block.category]
                        }`}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold tabular-nums text-brand-primary">
                        {timeStr}
                      </span>
                      {block.strict && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-brand-secondary-soft text-brand-secondary">
                          {t(lang, 'strictBadge')}
                        </span>
                      )}
                      {block.adjusted && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300">
                          {t(lang, 'adjustedBadge')}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm font-medium mt-0.5 break-words ${
                        done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {block.title}
                    </p>
                    {block.subtitle && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                        {block.subtitle}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      </div>

      {/* Automatic Exit Proposals Modal */}
      {exitProposals && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl theme-card p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold truncate">
                {isEn ? `Exit time changed (${exitProposals.exit})` : `تغییر ساعت خروج (${fmtNum(exitProposals.exit, lang)})`}
              </p>
              <button onClick={() => setExitProposals(null)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProposalPicker
              heading={isEn ? 'How should we adjust your evening?' : 'برنامه عصر چطور تنظیم شود؟'}
              subheading={isEn ? 'Your exit time differs from today’s target; pick an option:' : 'ساعت خروجت با میانگین امروز تفاوت دارد؛ یک گزینه انتخاب کن:'}
              proposals={exitProposals.proposals}
              onConfirm={confirmExitProposal}
            />
          </div>
        </div>
      )}

      {/* Pending Football Match Modal */}
      {matchModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl theme-card p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold truncate">
                ⚽ {matchModal.match.home} — {matchModal.match.away} ({fmtNum(matchModal.match.time, lang)})
              </p>
              <button onClick={() => setMatchModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProposalPicker
              heading={isEn ? 'How should this match fit tonight?' : 'چطور بازی در برنامه امشب بنشیند؟'}
              subheading={isEn ? 'Only meal/watchable items stay during the match; others shift cleanly.' : 'در طول فوتبال فقط کارهای همزمان (خوردن/نوشیدن) مجاز است؛ بقیه جابه‌جا می‌شوند.'}
              proposals={matchModal.proposals}
              onConfirm={confirmMatchProposal}
            />
          </div>
        </div>
      )}
      {/* Built-in Focus / Activity Timer Modal */}
      {timerBlock && (
        <FocusTimerModal
          title={timerBlock.title}
          initialMinutes={timerBlock.duration}
          checkable={timerBlock.checkable}
          lang={lang}
          onMarkDone={() => {
            if (!dayLog.completedTaskIds.includes(timerBlock.id)) {
              store.toggleTask(selectedDate, timerBlock.id);
            }
          }}
          onClose={() => setTimerBlock(null)}
        />
      )}
    </div>
  );
};
