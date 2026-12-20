import React, { useState } from 'react';
import { CalendarOff, MinusCircle, PlusCircle, X } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { DayChange, KnownItemType, Proposal } from '../types';
import { addDaysIso, formatDualDate, toPersianDigits } from '../engine/jalali';
import {
  KNOWN_ITEMS,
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
  const [tab, setTab] = useState<'add' | 'remove' | 'leave'>(initialTab);
  const [targetDate, setTargetDate] = useState(selectedDate);

  // Add item form state
  const [itemType, setItemType] = useState<KnownItemType>('football');
  const [title, setTitle] = useState('فوتبال');
  const [startTime, setStartTime] = useState('21:15');
  const [endTime, setEndTime] = useState('23:15');
  const [mealsCompatible, setMealsCompatible] = useState(true);

  // Remove item state
  const [removeBlockId, setRemoveBlockId] = useState('');

  // Leave state
  const [leaveMode, setLeaveMode] = useState<'full' | 'hourly'>('full');
  const [leaveHours, setLeaveHours] = useState(2);
  const [leavePos, setLeavePos] = useState<'start' | 'end'>('end');

  // Step 2: Proposals (ONLY computed & shown AFTER user clicks Submit!)
  const [step, setStep] = useState<'form' | 'proposals'>('form');
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [pendingKind, setPendingKind] = useState<'add' | 'remove' | 'leave'>('add');
  const [formError, setFormError] = useState('');

  const dual = formatDualDate(targetDate, state.settings.calendarMode);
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
      setFormError('لطفاً عنوان مورد جدید را وارد کن.');
      return;
    }
    const s = toDayMin(startTime);
    let endM = toDayMin(endTime);
    if (endM <= s) endM += 1440;
    if (endM - s > 12 * 60) {
      setFormError('بازه انتخاب‌شده بیش از ۱۲ ساعت است؛ ساعت شروع و پایان را چک کن.');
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
      setFormError('یک مورد از برنامه را انتخاب کن.');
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
      setFormError('مرخصی فقط برای روزهای کاری قابل ثبت است.');
      return;
    }
    if (leaveMode === 'full') {
      store.updateWorkLog(targetDate, { leaveHours: 8, leavePosition: 'full' });
      const chg: DayChange = {
        id: newChangeId(),
        kind: 'leave',
        title: 'مرخصی روزانه (۸ ساعت)',
        leaveHours: 8,
        leavePosition: 'full',
        adjustments: {},
        optionTitle: 'تبدیل روز به مرخصی کامل',
      };
      store.applyDayChange(targetDate, chg);
      onClose();
      return;
    }
    // Hourly leave: compute proposals for shifted start or earlier exit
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
        title: `حذف: ${target?.title ?? ''}`,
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
        title: `مرخصی ساعتی (${toPersianDigits(leaveHours)} ساعت ${leavePos === 'start' ? 'ابتدای روز' : 'انتهای روز'})`,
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">تغییر در برنامه</h2>
            <p className="text-xs text-slate-400">
              {dual.weekday}، {dual.primary} ({dual.secondary})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs: Add / Remove / Leave (Leave hidden if work module disabled) */}
        {step === 'form' && (
          <div className={`grid ${state.settings.enabledModules.work ? 'grid-cols-3' : 'grid-cols-2'} gap-1.5 p-2 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 text-xs`}>
            {[
              { id: 'add', label: 'اضافه کردن', icon: PlusCircle },
              { id: 'remove', label: 'کم کردن', icon: MinusCircle },
              ...(state.settings.enabledModules.work
                ? [{ id: 'leave', label: 'مرخصی', icon: CalendarOff }]
                : []),
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id as typeof tab);
                    setFormError('');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl font-semibold transition ${
                    tab === t.id
                      ? 'bg-[#004D98] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-4">
          {step === 'proposals' ? (
            <ProposalPicker
              heading="چطور در بقیه برنامه بنشیند؟"
              subheading="خودِ تغییرِ تو دست نمی‌خورد؛ یکی از پیشنهادها برای جابه‌جایی بقیه کارها را انتخاب کن:"
              proposals={proposals}
              onConfirm={handleConfirmProposal}
              onBack={() => setStep('form')}
            />
          ) : (
            <>
              <PersianDatePicker
                label="تاریخ تغییر"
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
                      نوع کار (مورد شناخته‌شده یا آزاد):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {state.settings.activityTypes
                        .filter((a) => state.settings.enabledModules.football || a.type !== 'football')
                        .map((k, idx) => (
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
                              ? 'bg-[#004D98] text-white border-[#004D98]'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {k.emoji} {k.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => selectKnown('custom')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                          itemType === 'custom'
                            ? 'bg-[#A50044] text-white border-[#A50044]'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        ✏️ مورد آزاد
                      </button>
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      عنوان
                    </span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثلاً: فوتبال بارسلونا، قرار با دوست، ..."
                      className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <TimePicker
                      label="ساعت شروع"
                      value={startTime}
                      onChange={(val) => {
                        setStartTime(val);
                        const k = knownItem(itemType);
                        if (k && val) setEndTime(fmt(toDayMin(val) + k.defaultDuration));
                      }}
                      presets={['19:30', '20:30', '21:15', '23:30']}
                    />
                    <TimePicker
                      label="ساعت پایان"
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
                    <span>خوردن و نوشیدن (شام / میان‌وعده) همزمان با این کار مشکلی ندارد</span>
                  </label>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-2xl bg-[#004D98] text-white text-xs font-bold hover:bg-[#00356B] transition"
                  >
                    ثبت و بررسی پیشنهادهای برنامه ←
                  </button>
                </form>
              )}

              {/* REMOVE ITEM FORM */}
              {tab === 'remove' && (
                <div className="space-y-4">
                  <p className="text-xs text-slate-500">
                    کدام کار از برنامه این روز حذف شود؟
                  </p>
                  <div className="max-h-60 overflow-y-auto space-y-1.5">
                    {removableBlocks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setRemoveBlockId(b.id)}
                        className={`w-full flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-xs transition ${
                          removeBlockId === b.id
                            ? 'border-[#A50044] bg-[#A50044]/10 text-[#A50044] dark:text-rose-200 font-bold'
                            : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span>{b.title}</span>
                        <span className="text-[11px] opacity-70 tabular-nums">
                          {b.timeLabel ?? toPersianDigits(fmt(b.start))}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSubmitRemove}
                    className="w-full py-3 rounded-2xl bg-[#A50044] text-white text-xs font-bold hover:bg-[#7E0034] transition"
                  >
                    بررسی اثر حذف و پیشنهادها ←
                  </button>
                </div>
              )}

              {/* LEAVE FORM (Workdays only, 20h/mo rolling balance) */}
              {tab === 'leave' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-white">مانده مرخصی (جمع‌شونده)</p>
                      <p className="text-[11px] text-slate-400">
                        ماهی {toPersianDigits(state.settings.leaveMonthlyAllowance)} ساعت شارژ • هر روز کامل = ۸ ساعت
                      </p>
                    </div>
                    <strong className="text-base text-[#004D98] dark:text-blue-300">
                      {toPersianDigits(fmtHours(leaveBal.balance))} ساعت
                    </strong>
                  </div>

                  {!isWorkday ? (
                    <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 text-xs text-amber-900 dark:text-amber-200">
                      این تاریخ روز کاری نیست (پنجشنبه، جمعه یا تعطیل رسمی است). مرخصی فقط برای روزهای کاری ثبت می‌شود.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setLeaveMode('full')}
                          className={`py-2.5 rounded-2xl text-xs font-bold border transition ${
                            leaveMode === 'full'
                              ? 'bg-[#004D98] text-white border-[#004D98]'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          مرخصی کامل روز (۸ ساعت)
                        </button>
                        <button
                          type="button"
                          onClick={() => setLeaveMode('hourly')}
                          className={`py-2.5 rounded-2xl text-xs font-bold border transition ${
                            leaveMode === 'hourly'
                              ? 'bg-[#004D98] text-white border-[#004D98]'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          مرخصی ساعتی
                        </button>
                      </div>

                      {leaveMode === 'hourly' && (
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-xs text-slate-500">تعداد ساعت</span>
                            <select
                              value={leaveHours}
                              onChange={(e) => setLeaveHours(Number(e.target.value))}
                              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
                            >
                              {[1, 2, 3, 4, 5, 6, 7].map((h) => (
                                <option key={h} value={h}>
                                  {toPersianDigits(h)} ساعت
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="block space-y-1">
                            <span className="text-xs text-slate-500">زمان مرخصی</span>
                            <select
                              value={leavePos}
                              onChange={(e) => setLeavePos(e.target.value as 'start' | 'end')}
                              className="w-full rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
                            >
                              <option value="end">انتهای روز (زودتر رفتن)</option>
                              <option value="start">ابتدای روز (دیرتر رفتن)</option>
                            </select>
                          </label>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleSubmitLeave}
                        className="w-full py-3 rounded-2xl bg-[#004D98] text-white text-xs font-bold hover:bg-[#00356B] transition"
                      >
                        {leaveMode === 'full' ? 'ثبت مرخصی روزانه (۸ ساعت)' : 'بررسی پیشنهادهای برنامه ←'}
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
