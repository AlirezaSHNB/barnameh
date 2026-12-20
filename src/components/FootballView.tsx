import React, { useState } from 'react';
import { Calendar, Check, Clock, Plus, Sparkles, Trash2, Trophy, X } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { DayChange, FootballMatch, Proposal } from '../types';
import { addDaysIso, formatDualDate, getTodayIso, toPersianDigits } from '../engine/jalali';
import { newChangeId, proposeForAdd } from '../engine/planner';
import { buildDaySchedule } from '../engine/schedule';
import { toDayMin } from '../engine/time';
import { ProposalPicker } from './ProposalPicker';
import { PersianDatePicker, TimePicker } from './Pickers';

interface FootballViewProps {
  store: RoutineStore;
  onJumpToDay: (iso: string) => void;
}

interface DraftRow {
  id: string;
  date: string;
  time: string;
  tbd: boolean;
  home: string;
  away: string;
  competition: string;
}

const emptyRow = (): DraftRow => ({
  id: Math.random().toString(36).slice(2, 8),
  date: getTodayIso(),
  time: '23:30',
  tbd: false,
  home: 'Barcelona',
  away: '',
  competition: 'La Liga',
});

export const FootballView: React.FC<FootballViewProps> = ({ store, onJumpToDay }) => {
  const { state } = store;
  const today = getTodayIso();
  const [filter, setFilter] = useState<'upcoming' | 'all'>('upcoming');
  const [showAddForm, setShowAddForm] = useState(false);
  const [rows, setRows] = useState<DraftRow[]>([emptyRow()]);

  // Inline time edit for TBD matches
  const [editingTimeId, setEditingTimeId] = useState<string | null>(null);
  const [editingTimeVal, setEditingTimeVal] = useState('23:30');

  // Apply match to day modal
  const [applyingMatch, setApplyingMatch] = useState<FootballMatch | null>(null);
  const [matchProposals, setMatchProposals] = useState<Proposal[]>([]);

  const visibleMatches = state.footballMatches.filter((m) =>
    filter === 'upcoming' ? m.date >= today : true
  );

  const updateRow = (id: string, patch: Partial<DraftRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleSaveRows = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = rows.filter((r) => r.date && (r.home.trim() || r.away.trim()));
    if (valid.length === 0) return;
    const newMatches: FootballMatch[] = valid.map((r) => ({
      id: `fb-${Date.now()}-${r.id}`,
      date: r.date,
      time: r.tbd ? 'TBD' : r.time,
      timeConfirmed: !r.tbd,
      home: r.home.trim(),
      away: r.away.trim(),
      competition: r.competition.trim() || 'فوتبال',
      durationMinutes: 120,
    }));
    store.addFootballMatches(newMatches);
    setRows([emptyRow()]);
    setShowAddForm(false);
  };

  const openApplyMatch = (m: FootballMatch) => {
    const start = toDayMin(m.timeConfirmed ? m.time : '21:15');
    const end = start + m.durationMinutes;
    const sched = buildDaySchedule(m.date, state);
    const props = proposeForAdd(sched.blocks, {
      title: `${m.home}${m.away ? ` - ${m.away}` : ''}`,
      start,
      end,
      itemType: 'football',
      compatibleWithMeals: true,
    });
    setApplyingMatch(m);
    setMatchProposals(props);
  };

  const confirmApplyMatch = (proposal: Proposal, applyNextDay: boolean) => {
    if (!applyingMatch) return;
    const start = toDayMin(applyingMatch.timeConfirmed ? applyingMatch.time : '21:15');
    const end = start + applyingMatch.durationMinutes;
    const chg: DayChange = {
      id: newChangeId(),
      kind: 'add',
      title: `${applyingMatch.home}${applyingMatch.away ? ` - ${applyingMatch.away}` : ''}`,
      itemType: 'football',
      start,
      end,
      compatibleWithMeals: true,
      matchId: applyingMatch.id,
      adjustments: proposal.adjustments,
      params: proposal.params,
      optionTitle: proposal.title,
    };
    const nextDay = applyNextDay ? addDaysIso(applyingMatch.date, 1) : undefined;
    store.applyDayChange(
      applyingMatch.date,
      chg,
      nextDay,
      applyNextDay ? { sleepEarlyRecommended: true, noCaffeineAfter15: true } : undefined
    );
    setApplyingMatch(null);
  };

  return (
    <div className="space-y-4 pb-28 lg:pb-10">
      {/* Header */}
      <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-white">
            <Trophy className="w-5 h-5 text-[#A50044]" />
            برنامه فوتبال‌ها
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            بازی‌های فصل بارسلونا + بازی‌هایی که خودت اضافه می‌کنی ({toPersianDigits(state.footballMatches.length)} بازی)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 text-xs">
            <button
              onClick={() => setFilter('upcoming')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                filter === 'upcoming'
                  ? 'bg-white dark:bg-[#121C2E] text-[#004D98] dark:text-blue-300 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              پیش‌رو
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                filter === 'all'
                  ? 'bg-white dark:bg-[#121C2E] text-[#004D98] dark:text-blue-300 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              همه
            </button>
          </div>
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-gradient-to-l from-[#A50044] to-[#004D98] text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            افزودن بازی (تکی / چندتایی)
          </button>
        </div>
      </div>

      {/* Structured Single/Multi Match Adder (NO raw text!) */}
      {showAddForm && (
        <form
          onSubmit={handleSaveRows}
          className="rounded-3xl bg-white dark:bg-[#121C2E] border border-[#004D98]/30 p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-white">
              افزودن یک یا چند بازی با انتخاب تاریخ و ساعت
            </h2>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}
              className="text-xs font-semibold text-[#004D98] dark:text-blue-300 hover:underline"
            >
              + ردیف جدید
            </button>
          </div>

          <div className="space-y-2.5">
            {rows.map((r, idx) => (
              <div
                key={r.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 items-end"
              >
                <div className="sm:col-span-3">
                  <PersianDatePicker
                    compact
                    label="تاریخ"
                    value={r.date}
                    onChange={(iso) => updateRow(r.id, { date: iso })}
                    mode={state.settings.calendarMode}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">ساعت</span>
                    <label className="flex items-center gap-1 text-[10px] text-slate-400">
                      <input
                        type="checkbox"
                        checked={r.tbd}
                        onChange={(e) => updateRow(r.id, { tbd: e.target.checked })}
                      />
                      TBD
                    </label>
                  </div>
                  <TimePicker
                    compact
                    disabled={r.tbd}
                    value={r.time}
                    onChange={(v) => updateRow(r.id, { time: v })}
                    presets={['18:30', '21:15', '23:30']}
                  />
                </div>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[10px] text-slate-500">میزبان</span>
                  <input
                    type="text"
                    value={r.home}
                    onChange={(e) => updateRow(r.id, { home: e.target.value })}
                    placeholder="Barcelona"
                    className="w-full rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[10px] text-slate-500">میهمان</span>
                  <input
                    type="text"
                    value={r.away}
                    onChange={(e) => updateRow(r.id, { away: e.target.value })}
                    placeholder="Real Madrid"
                    className="w-full rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[10px] text-slate-500">رقابت</span>
                  <select
                    value={r.competition}
                    onChange={(e) => updateRow(r.id, { competition: e.target.value })}
                    className="w-full rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs"
                  >
                    <option value="La Liga">La Liga</option>
                    <option value="UCL">UCL</option>
                    <option value="Copa del Rey">Copa del Rey</option>
                    <option value="Supercopa">Supercopa</option>
                    <option value="سایر">سایر</option>
                  </select>
                </label>

                <div className="sm:col-span-1 flex justify-end">
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))}
                      className="p-2 text-slate-400 hover:text-rose-500"
                      aria-label={`حذف ردیف ${idx + 1}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#004D98] text-white text-xs font-bold"
            >
              ذخیره {toPersianDigits(rows.length)} بازی
            </button>
          </div>
        </form>
      )}

      {/* Fixtures Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleMatches.map((m) => {
          const dual = formatDualDate(m.date, state.settings.calendarMode);
          const applied = Boolean(
            state.dayLogs[m.date]?.changes.some((c) => c.matchId === m.id)
          );
          return (
            <div
              key={m.id}
              className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-4 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-[#004D98]/10 text-[#004D98] dark:text-blue-300 font-semibold">
                      {m.competition}
                    </span>
                    <span>
                      {dual.weekday}، {dual.primary}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    ⚽ {m.home} {m.away ? `— ${m.away}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{dual.secondary}</p>
                </div>

                <div className="text-left shrink-0">
                  {editingTimeId === m.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="time"
                        value={editingTimeVal}
                        onChange={(e) => setEditingTimeVal(e.target.value)}
                        className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-xs"
                      />
                      <button
                        onClick={() => {
                          store.updateFootballMatch(m.id, {
                            time: editingTimeVal,
                            timeConfirmed: true,
                          });
                          setEditingTimeId(null);
                        }}
                        className="p-1 rounded-lg bg-emerald-600 text-white"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingTimeId(m.id);
                        setEditingTimeVal(m.timeConfirmed ? m.time : '23:30');
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold ${
                        m.timeConfirmed
                          ? 'bg-[#A50044]/10 text-[#A50044] dark:text-rose-200'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      }`}
                      title="برای ویرایش ساعت کلیک کن"
                    >
                      <Clock className="w-3 h-3" />
                      {m.timeConfirmed ? toPersianDigits(m.time) : 'ساعت TBD'}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  {applied ? (
                    <button
                      onClick={() => onJumpToDay(m.date)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      در برنامه اعمال شده (مشاهده روز)
                    </button>
                  ) : (
                    <button
                      onClick={() => openApplyMatch(m)}
                      disabled={!m.timeConfirmed}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#004D98] text-white text-xs font-semibold hover:bg-[#00356B] disabled:opacity-40"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      اعمال در برنامه روز
                    </button>
                  )}
                  <button
                    onClick={() => onJumpToDay(m.date)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-[#004D98]"
                    title="رفتن به این روز"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => store.deleteFootballMatch(m.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-500"
                  title="حذف بازی"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Apply Match Proposals Modal */}
      {applyingMatch && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">
                ⚽ {applyingMatch.home} — {applyingMatch.away} ({toPersianDigits(applyingMatch.time)})
              </p>
              <button
                onClick={() => setApplyingMatch(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProposalPicker
              heading="پیشنهادهای تنظیم برنامه این روز"
              subheading="در طول بازی فقط خوردن و نوشیدن مجاز است؛ کارهای دیگر جابه‌جا می‌شوند."
              proposals={matchProposals}
              onConfirm={confirmApplyMatch}
            />
          </div>
        </div>
      )}
    </div>
  );
};
