import React, { useState } from 'react';
import { Calendar, Check, Clock, Plus, Sparkles, Trash2, Trophy, X } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { DayChange, FootballMatch, Proposal } from '../types';
import { addDaysIso, formatDualDate, getTodayIso } from '../engine/jalali';
import { newChangeId, proposeForAdd } from '../engine/planner';
import { buildDaySchedule } from '../engine/schedule';
import { toDayMin } from '../engine/time';
import { ProposalPicker } from './ProposalPicker';
import { PersianDatePicker, TimePicker } from './Pickers';
import { fmtNum, t } from '../i18n';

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
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';
  const today = getTodayIso();
  const [filter, setFilter] = useState<'upcoming' | 'all'>('upcoming');
  const [showAddForm, setShowAddForm] = useState(false);
  const [rows, setRows] = useState<DraftRow[]>([emptyRow()]);

  const [editingTimeId, setEditingTimeId] = useState<string | null>(null);
  const [editingTimeVal, setEditingTimeVal] = useState('23:30');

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
      competition: r.competition.trim() || (isEn ? 'Football' : 'فوتبال'),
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
    <div className="space-y-3.5 pb-28 lg:pb-10">
      {/* Header */}
      <div className="theme-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-white">
            <Trophy className="w-5 h-5 text-brand-secondary shrink-0" />
            <span className="truncate">{t(lang, 'footballTitle')}</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {t(lang, 'footballSubtitle')} ({fmtNum(state.footballMatches.length, lang)} {t(lang, 'matchesUnit')})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl theme-subtle p-1 text-xs">
            <button
              onClick={() => setFilter('upcoming')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                filter === 'upcoming'
                  ? 'bg-white dark:bg-slate-800 text-brand-primary shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {t(lang, 'upcoming')}
            </button>
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-lg font-semibold ${
                filter === 'all'
                  ? 'bg-white dark:bg-slate-800 text-brand-primary shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {t(lang, 'all')}
            </button>
          </div>
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-brand-gradient text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'addMatch')}</span>
          </button>
        </div>
      </div>

      {/* Structured Single/Multi Match Adder */}
      {showAddForm && (
        <form onSubmit={handleSaveRows} className="theme-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 dark:text-white">
              {isEn ? 'Add one or more matches' : 'افزودن یک یا چند بازی'}
            </h2>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              {isEn ? '+ Add row' : '+ ردیف جدید'}
            </button>
          </div>

          <div className="space-y-2.5">
            {rows.map((r, idx) => (
              <div
                key={r.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-2xl theme-subtle items-end"
              >
                <div className="sm:col-span-3">
                  <PersianDatePicker
                    compact
                    lang={lang}
                    label={isEn ? 'Date' : 'تاریخ'}
                    value={r.date}
                    onChange={(iso) => updateRow(r.id, { date: iso })}
                    mode={state.settings.calendarMode}
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">{isEn ? 'Time' : 'ساعت'}</span>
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
                    lang={lang}
                    disabled={r.tbd}
                    value={r.time}
                    onChange={(v) => updateRow(r.id, { time: v })}
                    presets={['18:30', '21:15', '23:30']}
                  />
                </div>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[10px] text-slate-500">{isEn ? 'Home' : 'میزبان'}</span>
                  <input
                    type="text"
                    value={r.home}
                    onChange={(e) => updateRow(r.id, { home: e.target.value })}
                    placeholder="Barcelona"
                    className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[10px] text-slate-500">{isEn ? 'Away' : 'میهمان'}</span>
                  <input
                    type="text"
                    value={r.away}
                    onChange={(e) => updateRow(r.id, { away: e.target.value })}
                    placeholder="Real Madrid"
                    className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-[10px] text-slate-500">{isEn ? 'Competition' : 'رقابت'}</span>
                  <select
                    value={r.competition}
                    onChange={(e) => updateRow(r.id, { competition: e.target.value })}
                    className="w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs"
                  >
                    <option value="La Liga">La Liga</option>
                    <option value="UCL">UCL</option>
                    <option value="Copa del Rey">Copa del Rey</option>
                    <option value="Supercopa">Supercopa</option>
                    <option value="Other">{isEn ? 'Other' : 'سایر'}</option>
                  </select>
                </label>

                <div className="sm:col-span-1 flex justify-end">
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))}
                      className="p-2 text-slate-400 hover:text-rose-500"
                      aria-label={`Remove row ${idx + 1}`}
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
              className="px-4 py-2 rounded-xl theme-subtle text-xs font-semibold"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold"
            >
              {t(lang, 'save')} ({fmtNum(rows.length, lang)})
            </button>
          </div>
        </form>
      )}

      {/* Fixtures Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleMatches.map((m) => {
          const dual = formatDualDate(m.date, state.settings.calendarMode, lang);
          const applied = Boolean(
            state.dayLogs[m.date]?.changes.some((c) => c.matchId === m.id)
          );
          return (
            <div key={m.id} className="theme-card p-4 flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-400 mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-brand-soft text-brand-primary font-semibold">
                      {m.competition}
                    </span>
                    <span className="truncate">
                      {dual.weekday} · {dual.primary}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    ⚽ {m.home} {m.away ? `— ${m.away}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">{dual.secondary}</p>
                </div>

                <div className="shrink-0">
                  {editingTimeId === m.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="time"
                        value={editingTimeVal}
                        onChange={(e) => setEditingTimeVal(e.target.value)}
                        className="rounded-lg theme-subtle border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-xs"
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
                          ? 'bg-brand-secondary-soft text-brand-secondary'
                          : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {m.timeConfirmed ? fmtNum(m.time, lang) : 'TBD'}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-1.5 min-w-0">
                  {applied ? (
                    <button
                      onClick={() => onJumpToDay(m.date)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold truncate"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t(lang, 'appliedInDay')}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => openApplyMatch(m)}
                      disabled={!m.timeConfirmed}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-brand-primary text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40 truncate"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t(lang, 'applyToDay')}</span>
                    </button>
                  )}
                  <button
                    onClick={() => onJumpToDay(m.date)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-brand-primary shrink-0"
                  >
                    <Calendar className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={() => store.deleteFootballMatch(m.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"
                  title={t(lang, 'delete')}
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
          <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl theme-card p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold truncate">
                ⚽ {applyingMatch.home} — {applyingMatch.away} ({fmtNum(applyingMatch.time, lang)})
              </p>
              <button
                onClick={() => setApplyingMatch(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ProposalPicker
              heading={isEn ? 'How should this match fit?' : 'پیشنهادهای تنظیم برنامه این روز'}
              subheading={isEn ? 'Only meals & watchable items stay during the match.' : 'در طول بازی فقط خوردن و نوشیدن مجاز است؛ کارهای دیگر جابه‌جا می‌شوند.'}
              proposals={matchProposals}
              onConfirm={confirmApplyMatch}
            />
          </div>
        </div>
      )}
    </div>
  );
};
