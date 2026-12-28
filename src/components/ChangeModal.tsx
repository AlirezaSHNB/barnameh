import React, { useEffect, useState } from 'react';
import { CalendarOff, MinusCircle, PlusCircle, Sparkles, X } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { DayChange, KnownItemType, Proposal } from '../types';
import { addDaysIso, formatDualDate } from '../engine/jalali';
import {
  knownItem,
  newChangeId,
  proposeForAdd,
  proposeForExit,
  proposeForLateStart,
  proposeForRemove,
} from '../engine/planner';
import { buildDaySchedule } from '../engine/schedule';
import { fmt, fmtHours, toDayMin, toMin } from '../engine/time';
import { calculateLeaveBalance, calculateWorkCycle, isWorkdayIso } from '../engine/workHours';
import { ProposalPicker } from './ProposalPicker';
import { PersianDatePicker, TimePicker } from './Pickers';
import { parseQuickCommand } from '../engine/quickCommand';
import { fmtNum, t } from '../i18n';

interface ChangeModalProps {
  store: RoutineStore;
  selectedDate: string;
  initialTab?: 'add' | 'remove' | 'leave';
  onClose: () => void;
}

export const ChangeModal: React.FC<ChangeModalProps> = ({
  store,
  selectedDate,
  initialTab = 'add',
  onClose,
}) => {
  const { state } = store;
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';

  const availableActivities = state.settings.activityTypes.filter(
    (a) => state.settings.enabledModules.football || a.type !== 'football'
  );
  const defaultAct = availableActivities[0];

  const [tab, setTab] = useState<'add' | 'remove' | 'leave'>(
    initialTab === 'leave' && !state.settings.enabledModules.work ? 'add' : initialTab
  );
  const [targetDate, setTargetDate] = useState(selectedDate);

  // Add item form state (respects enabledModules!)
  const [itemType, setItemType] = useState<KnownItemType>(defaultAct?.type ?? 'custom');
  const [title, setTitle] = useState(defaultAct?.label ?? '');
  const [startTime, setStartTime] = useState('21:00');
  const [endTime, setEndTime] = useState(() =>
    fmt(toDayMin('21:00') + (defaultAct?.defaultDuration ?? 90))
  );
  const [mealsCompatible, setMealsCompatible] = useState(defaultAct?.mealsCompatible ?? false);

  // Remove item state
  const [removeBlockId, setRemoveBlockId] = useState('');

  // Leave state
  const [leaveMode, setLeaveMode] = useState<'full' | 'hourly'>('full');
  const [leaveHours, setLeaveHours] = useState(2);
  const [leavePos, setLeavePos] = useState<'start' | 'end'>('end');

  // Step 2: Proposals (ONLY computed & shown AFTER user submits!)
  const [step, setStep] = useState<'form' | 'proposals'>('form');
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [pendingKind, setPendingKind] = useState<'add' | 'remove' | 'leave'>('add');
  const [formError, setFormError] = useState('');
  const [quickText, setQuickText] = useState('');

  // Close on Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const dual = formatDualDate(targetDate, state.settings.calendarMode, lang);
  const schedule = buildDaySchedule(targetDate, state);
  const isWorkday = isWorkdayIso(targetDate, state.holidays);
  const leaveBal = calculateLeaveBalance(state, targetDate);

  const selectKnown = (type: KnownItemType) => {
    setItemType(type);
    if (type === 'custom') {
      setTitle('');
      setMealsCompatible(false);
      return;
    }
    const k = knownItem(type);
    if (k) {
      setTitle(k.label);
      setMealsCompatible(k.mealsCompatible);
      const s = toDayMin(startTime);
      setEndTime(fmt(s + k.defaultDuration));
    }
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError(isEn ? 'Please enter a title for the new item.' : 'لطفاً عنوان مورد جدید را وارد کن.');
      return;
    }
    const s = toDayMin(startTime);
    let endM = toDayMin(endTime);
    if (endM <= s) endM += 1440;
    if (endM - s > 12 * 60) {
      setFormError(
        isEn
          ? 'Selected range is longer than 12 hours. Check start and end times.'
          : 'بازه انتخاب‌شده بیش از ۱۲ ساعت است؛ ساعت شروع و پایان را چک کن.'
      );
      return;
    }
    const props = proposeForAdd(schedule.blocks, {
      title: title.trim(),
      start: s,
      end: endM,
      itemType,
      compatibleWithMeals: mealsCompatible,
    });
    setProposals(props);
    setPendingKind('add');
    setStep('proposals');
  };

  const handleSubmitRemove = () => {
    setFormError('');
    if (!removeBlockId) {
      setFormError(isEn ? 'Select an item to remove.' : 'یک مورد از برنامه را انتخاب کن.');
      return;
    }
    const props = proposeForRemove(schedule.blocks, removeBlockId);
    setProposals(props);
    setPendingKind('remove');
    setStep('proposals');
  };

  const handleSubmitLeave = () => {
    setFormError('');
    if (!isWorkday) {
      setFormError(isEn ? 'Leave can only be logged on workdays.' : 'مرخصی فقط برای روزهای کاری قابل ثبت است.');
      return;
    }
    if (leaveMode === 'full') {
      store.updateWorkLog(targetDate, { leaveHours: 8, leavePosition: 'full' });
      const chg: DayChange = {
        id: newChangeId(),
        kind: 'leave',
        title: isEn ? 'Full Day Leave (8h)' : 'مرخصی روزانه (۸ ساعت)',
        leaveHours: 8,
        leavePosition: 'full',
        adjustments: {},
        optionTitle: isEn ? 'Converted day to full leave' : 'تبدیل روز به مرخصی کامل',
      };
      store.applyDayChange(targetDate, chg);
      onClose();
      return;
    }
    const log = state.dayLogs[targetDate];
    const currentParams = log?.params ?? {};
    const work = calculateWorkCycle(targetDate, state);
    if (leavePos === 'start') {
      const props = proposeForLateStart(targetDate, state, currentParams, leaveHours, schedule.changes);
      setProposals(props);
    } else {
      const suggested = work.suggestedExit(targetDate);
      const earlyExit = fmt(toMin(suggested) - leaveHours * 60);
      const props = proposeForExit(targetDate, state, currentParams, earlyExit, suggested, schedule.changes);
      setProposals(props);
    }
    setPendingKind('leave');
    setStep('proposals');
  };

  const handleConfirmProposal = (proposal: Proposal, applyNextDay: boolean) => {
    const nextDay = applyNextDay ? addDaysIso(targetDate, 1) : undefined;
    const nextPatch = applyNextDay
      ? { sleepEarlyRecommended: true, noCaffeineAfter15: true }
      : undefined;

    if (pendingKind === 'add') {
      const s = toDayMin(startTime);
      let endM = toDayMin(endTime);
      if (endM <= s) endM += 1440;
      const chg: DayChange = {
        id: newChangeId(),
        kind: 'add',
        title: title.trim(),
        itemType,
        start: s,
        end: endM,
        compatibleWithMeals: mealsCompatible,
        adjustments: proposal.adjustments,
        params: proposal.params,
        optionTitle: proposal.title,
      };
      store.applyDayChange(targetDate, chg, nextDay, nextPatch);
    } else if (pendingKind === 'remove') {
      const target = schedule.blocks.find((b) => b.id === removeBlockId);
      const chg: DayChange = {
        id: newChangeId(),
        kind: 'remove',
        title: `${isEn ? 'Remove' : 'حذف'}: ${target?.title ?? ''}`,
        targetBlockId: removeBlockId,
        adjustments: proposal.adjustments,
        optionTitle: proposal.title,
      };
      store.applyDayChange(targetDate, chg, nextDay, nextPatch);
    } else if (pendingKind === 'leave') {
      store.updateWorkLog(targetDate, { leaveHours, leavePosition: leavePos });
      const chg: DayChange = {
        id: newChangeId(),
        kind: 'leave',
        title: isEn
          ? `Hourly Leave (${leaveHours}h ${leavePos === 'start' ? 'morning' : 'afternoon'})`
          : `مرخصی ساعتی (${fmtNum(leaveHours, lang)} ساعت ${leavePos === 'start' ? 'ابتدای روز' : 'انتهای روز'})`,
        leaveHours,
        leavePosition: leavePos,
        adjustments: proposal.adjustments,
        params: proposal.params,
        optionTitle: proposal.title,
      };
      store.applyDayChange(targetDate, chg, nextDay, nextPatch);
    }
    onClose();
  };

  const removableBlocks = schedule.blocks.filter(
    (b) => b.role !== 'wake' && b.role !== 'sleep' && b.role !== 'work'
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl theme-card shadow-2xl overflow-hidden animate-modal safe-bottom"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
              {t(lang, 'changePlan')}
            </h2>
            <p className="text-xs text-slate-400 truncate">
              {dual.weekday} · {dual.primary} ({dual.secondary})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 shrink-0 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            aria-label={t(lang, 'cancel')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        {step === 'form' && (
          <div
            className={`grid ${
              state.settings.enabledModules.work ? 'grid-cols-3' : 'grid-cols-2'
            } gap-1.5 p-2 theme-subtle border-b border-slate-100 dark:border-slate-800 text-xs`}
          >
            {[
              { id: 'add', label: isEn ? 'Add' : 'اضافه کردن', icon: PlusCircle },
              { id: 'remove', label: isEn ? 'Remove' : 'کم کردن', icon: MinusCircle },
              ...(state.settings.enabledModules.work
                ? [{ id: 'leave', label: t(lang, 'leave'), icon: CalendarOff }]
                : []),
            ].map((tb) => {
              const Icon = tb.icon;
              return (
                <button
                  key={tb.id}
                  onClick={() => {
                    setTab(tb.id as typeof tab);
                    setFormError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-semibold transition ${
                    tab === tb.id
                      ? 'bg-brand-primary text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tb.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-4">
          {step === 'proposals' ? (
            <ProposalPicker
              lang={lang}
              heading={isEn ? 'How should the rest of your day adjust?' : 'چطور در بقیه برنامه بنشیند؟'}
              subheading={
                isEn
                  ? 'Your change stays untouched — choose how to rebalance surrounding items:'
                  : 'خودِ تغییرِ تو دست نمی‌خورد؛ یکی از پیشنهادها برای جابه‌جایی بقیه کارها را انتخاب کن:'
              }
              proposals={proposals}
              onConfirm={handleConfirmProposal}
              onBack={() => setStep('form')}
            />
          ) : (
            <>
              {/* Quick Command 1-Line Shortcut */}
              {tab === 'add' && (
                <div className="flex items-center gap-1.5 rounded-2xl bg-brand-soft px-3 py-2 border border-brand-primary/20">
                  <Sparkles className="w-3.5 h-3.5 text-brand-primary shrink-0" />
                  <input
                    type="text"
                    value={quickText}
                    onChange={(e) => setQuickText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const parsed = parseQuickCommand(quickText, targetDate);
                        if (!parsed) {
                          setFormError(
                            isEn
                              ? 'Include a time & title, e.g. "tomorrow 21:15 football"'
                              : 'ساعت و عنوان را بنویس، مثلاً: «فردا ۲۱:۱۵ فوتبال»'
                          );
                          return;
                        }
                        setFormError('');
                        setTargetDate(parsed.dateIso);
                        setTitle(parsed.title);
                        setItemType(parsed.itemType);
                        setStartTime(parsed.start);
                        setEndTime(parsed.end);
                        setMealsCompatible(parsed.mealsCompatible);
                        const sched = buildDaySchedule(parsed.dateIso, state);
                        const sM = toDayMin(parsed.start);
                        let eM = toDayMin(parsed.end);
                        if (eM <= sM) eM += 1440;
                        setProposals(
                          proposeForAdd(sched.blocks, {
                            title: parsed.title,
                            start: sM,
                            end: eM,
                            itemType: parsed.itemType,
                            compatibleWithMeals: parsed.mealsCompatible,
                          })
                        );
                        setPendingKind('add');
                        setStep('proposals');
                      }
                    }}
                    placeholder={
                      isEn
                        ? 'Quick add: "tomorrow 21:15 football" + Enter'
                        : 'ثبت سریع: «فردا ۲۱:۱۵ فوتبال» و Enter'
                    }
                    className="flex-1 min-w-0 bg-transparent text-xs outline-none placeholder:text-slate-400"
                  />
                </div>
              )}

              <PersianDatePicker
                lang={lang}
                label={isEn ? 'Date' : 'تاریخ تغییر'}
                value={targetDate}
                onChange={setTargetDate}
                mode={state.settings.calendarMode}
              />

              {formError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                  {formError}
                </div>
              )}

              {/* ADD ITEM FORM */}
              {tab === 'add' && (
                <form onSubmit={handleSubmitAdd} className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {isEn ? 'Activity type:' : 'نوع کار (مورد شناخته‌شده یا آزاد):'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {availableActivities.map((k, idx) => (
                        <button
                          key={`${k.type}-${idx}`}
                          type="button"
                          onClick={() => {
                            setItemType(k.type);
                            setTitle(k.label);
                            setMealsCompatible(k.mealsCompatible);
                            setEndTime(fmt(toDayMin(startTime) + k.defaultDuration));
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                            title === k.label
                              ? 'bg-brand-primary text-white border-transparent'
                              : 'theme-subtle border-transparent text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {k.emoji} {k.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => selectKnown('custom')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                          itemType === 'custom' && !availableActivities.some((a) => a.label === title)
                            ? 'bg-brand-secondary text-white border-transparent'
                            : 'theme-subtle border-transparent text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        ✏️ {isEn ? 'Custom' : 'مورد آزاد'}
                      </button>
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {isEn ? 'Title' : 'عنوان'}
                    </span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={isEn ? 'e.g. Dinner with friends, Movie...' : 'مثلاً: فوتبال بارسلونا، قرار با دوست...'}
                      className="w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3.5 py-2.5 text-xs"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <TimePicker
                      lang={lang}
                      label={isEn ? 'Start time' : 'ساعت شروع'}
                      value={startTime}
                      onChange={(val) => {
                        setStartTime(val);
                        const k = knownItem(itemType);
                        if (k && val) setEndTime(fmt(toDayMin(val) + k.defaultDuration));
                      }}
                      presets={['19:30', '20:30', '21:15', '23:30']}
                    />
                    <TimePicker
                      lang={lang}
                      label={isEn ? 'End time' : 'ساعت پایان'}
                      value={endTime}
                      onChange={setEndTime}
                      presets={['21:30', '22:30', '23:15', '01:30']}
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mealsCompatible}
                      onChange={(e) => setMealsCompatible(e.target.checked)}
                      className="rounded"
                    />
                    <span>
                      {isEn
                        ? 'Meals & snacks can happen at the same time'
                        : 'خوردن و نوشیدن (شام / میان‌وعده) همزمان با این کار مشکلی ندارد'}
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold hover:opacity-90 transition"
                  >
                    {isEn ? 'Review Schedule Options →' : 'ثبت و بررسی پیشنهادهای برنامه ←'}
                  </button>
                </form>
              )}

              {/* REMOVE ITEM FORM */}
              {tab === 'remove' && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-500">
                    {isEn ? 'Which item should be removed from this day?' : 'کدام کار از برنامه این روز حذف شود؟'}
                  </p>
                  <div className="max-h-60 overflow-y-auto space-y-1.5">
                    {removableBlocks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setRemoveBlockId(b.id)}
                        className={`w-full flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs transition text-start ${
                          removeBlockId === b.id
                            ? 'border-brand-secondary bg-brand-secondary-soft text-brand-secondary font-bold'
                            : 'border-transparent theme-subtle text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{b.title}</span>
                        <span className="text-[11px] opacity-70 tabular-nums shrink-0">
                          {b.timeLabel ?? fmtNum(fmt(b.start), lang)}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSubmitRemove}
                    className="w-full py-3 rounded-2xl bg-brand-secondary text-white text-xs font-bold hover:opacity-90 transition"
                  >
                    {isEn ? 'Review Removal Options →' : 'بررسی اثر حذف و پیشنهادها ←'}
                  </button>
                </div>
              )}

              {/* LEAVE FORM */}
              {tab === 'leave' && (
                <div className="space-y-4">
                  <div className="rounded-2xl theme-subtle p-3.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 dark:text-white">
                        {isEn ? 'Rolling Leave Balance' : 'مانده مرخصی (جمع‌شونده)'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {isEn
                          ? `+${state.settings.leaveMonthlyAllowance}h/mo · Full day = 8h`
                          : `ماهی ${fmtNum(state.settings.leaveMonthlyAllowance, lang)} ساعت شارژ · هر روز کامل = ۸ ساعت`}
                      </p>
                    </div>
                    <strong className="text-base text-brand-primary shrink-0">
                      {fmtNum(fmtHours(leaveBal.balance), lang)} {isEn ? 'h' : 'ساعت'}
                    </strong>
                  </div>

                  {!isWorkday ? (
                    <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 text-xs text-amber-900 dark:text-amber-200">
                      {isEn
                        ? 'This date is not a workday. Leave can only be logged on workdays.'
                        : 'این تاریخ روز کاری نیست (پنجشنبه، جمعه یا تعطیل رسمی است). مرخصی فقط برای روزهای کاری ثبت می‌شود.'}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setLeaveMode('full')}
                          className={`py-2.5 rounded-2xl text-xs font-bold border transition ${
                            leaveMode === 'full'
                              ? 'bg-brand-primary text-white border-transparent'
                              : 'theme-subtle border-transparent'
                          }`}
                        >
                          {isEn ? 'Full Day (8h)' : 'مرخصی کامل (۸ ساعت)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLeaveMode('hourly')}
                          className={`py-2.5 rounded-2xl text-xs font-bold border transition ${
                            leaveMode === 'hourly'
                              ? 'bg-brand-primary text-white border-transparent'
                              : 'theme-subtle border-transparent'
                          }`}
                        >
                          {isEn ? 'Hourly Leave' : 'مرخصی ساعتی'}
                        </button>
                      </div>

                      {leaveMode === 'hourly' && (
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-xs text-slate-500">{isEn ? 'Hours' : 'تعداد ساعت'}</span>
                            <select
                              value={leaveHours}
                              onChange={(e) => setLeaveHours(Number(e.target.value))}
                              className="w-full rounded-xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
                            >
                              {[1, 2, 3, 4, 5, 6, 7].map((h) => (
                                <option key={h} value={h}>
                                  {fmtNum(h, lang)} {isEn ? 'h' : 'ساعت'}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block space-y-1">
                            <span className="text-xs text-slate-500">{isEn ? 'When' : 'زمان مرخصی'}</span>
                            <select
                              value={leavePos}
                              onChange={(e) => setLeavePos(e.target.value as 'start' | 'end')}
                              className="w-full rounded-xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs"
                            >
                              <option value="end">{isEn ? 'End of day (leave early)' : 'انتهای روز (زودتر رفتن)'}</option>
                              <option value="start">{isEn ? 'Start of day (arrive late)' : 'ابتدای روز (دیرتر رفتن)'}</option>
                            </select>
                          </label>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleSubmitLeave}
                        className="w-full py-3 rounded-2xl bg-brand-primary text-white text-xs font-bold hover:opacity-90 transition"
                      >
                        {leaveMode === 'full'
                          ? isEn
                            ? 'Save Full-Day Leave (8h)'
                            : 'ثبت مرخصی روزانه (۸ ساعت)'
                          : isEn
                          ? 'Review Schedule Options →'
                          : 'بررسی پیشنهادهای برنامه ←'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
