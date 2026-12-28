import React, { useState } from 'react';
import { Flame, MessageSquare } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import { addDaysIso, formatDualDate } from '../engine/jalali';
import { buildDaySchedule, isCheckableBlock } from '../engine/schedule';
import { fmtNum } from '../i18n';

interface ConsistencyCardProps {
  store: RoutineStore;
  selectedDate: string;
}

const MOODS: { id: 'great' | 'okay' | 'low'; emoji: string; fa: string; en: string }[] = [
  { id: 'great', emoji: '😊', fa: 'عالی', en: 'Great' },
  { id: 'okay', emoji: '🙂', fa: 'معمولی', en: 'Okay' },
  { id: 'low', emoji: '😮‍💨', fa: 'خسته', en: 'Low' },
];

export const ConsistencyCard: React.FC<ConsistencyCardProps> = ({ store, selectedDate }) => {
  const { state } = store;
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';
  const dayLog = state.dayLogs[selectedDate];
  const [showNote, setShowNote] = useState(Boolean(dayLog?.dailyNote));

  // Last 7 days ending on selectedDate
  const last7 = Array.from({ length: 7 }, (_, i) => addDaysIso(selectedDate, i - 6)).map((iso) => {
    const log = state.dayLogs[iso];
    const dual = formatDualDate(iso, state.settings.calendarMode, lang);
    const sched = buildDaySchedule(iso, state);
    const checkable = sched.blocks.filter(isCheckableBlock);
    const done = log
      ? checkable.filter((b) => log.completedTaskIds.includes(b.id)).length
      : 0;
    const score =
      (log?.waterLiters ?? 0) >= 1.5 ||
      done > 0 ||
      (log?.doneHabits?.length ?? 0) > 0 ||
      Boolean(log?.exerciseDone);
    const strong =
      (log?.waterLiters ?? 0) >= 2 &&
      (checkable.length === 0 || done >= Math.ceil(checkable.length * 0.5));
    return {
      iso,
      shortDay: dual.weekday.slice(0, 2),
      dayNum: dual.primaryDayNum,
      active: score,
      strong,
      mood: log?.mood,
    };
  });

  // Gentle consecutive active days streak ending on selectedDate (or yesterday)
  let streak = 0;
  for (let i = last7.length - 1; i >= 0; i--) {
    if (last7[i].active) streak++;
    else if (i === last7.length - 1) continue; // Don't break streak if today just started
    else break;
  }

  return (
    <div className="theme-card p-4 space-y-3">
      {/* Header + Gentle Streak */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-400">
          {isEn ? '7-Day Rhythm & Energy' : 'ریتم ۷ روزه و حال امروز'}
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
          <Flame className="w-3 h-3" />
          {fmtNum(streak, lang)} {isEn ? 'day streak' : 'روز پیوسته'}
        </span>
      </div>

      {/* 7-Day Minimal Heatmap */}
      <div className="grid grid-cols-7 gap-1.5">
        {last7.map((d) => {
          const isCurrent = d.iso === selectedDate;
          return (
            <div
              key={d.iso}
              className={`flex flex-col items-center py-1.5 rounded-xl text-center transition ${
                d.strong
                  ? 'bg-brand-primary text-white'
                  : d.active
                  ? 'bg-brand-soft text-brand-primary'
                  : 'theme-subtle text-slate-400'
              } ${isCurrent ? 'ring-2 ring-brand-secondary/50' : ''}`}
            >
              <span className="text-[9px] opacity-80">{d.shortDay}</span>
              <span className="text-[11px] font-bold leading-tight mt-0.5">{d.dayNum}</span>
              <span className="text-[10px] leading-none mt-0.5 h-3">
                {d.mood === 'great' ? '😊' : d.mood === 'okay' ? '🙂' : d.mood === 'low' ? '😮‍💨' : d.active ? '•' : ''}
              </span>
            </div>
          );
        })}
      </div>

      {/* 1-Tap Mood Check-in + Optional Note Toggle */}
      <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          {MOODS.map((m) => {
            const active = dayLog?.mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  store.updateDayLog(selectedDate, (l) => ({
                    ...l,
                    mood: l.mood === m.id ? undefined : m.id,
                  }))
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold transition ${
                  active
                    ? 'bg-brand-primary text-white shadow-xs'
                    : 'theme-subtle text-slate-600 dark:text-slate-300 hover:opacity-85'
                }`}
              >
                <span>{m.emoji}</span>
                <span>{isEn ? m.en : m.fa}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowNote((v) => !v)}
          className={`p-1.5 rounded-xl transition ${
            showNote || dayLog?.dailyNote
              ? 'bg-brand-soft text-brand-primary'
              : 'text-slate-400 hover:text-slate-600'
          }`}
          title={isEn ? 'Daily note' : 'یادداشت کوتاه امروز'}
        >
          <MessageSquare className="w-3.5 h-3.5" />
        </button>
      </div>

      {showNote && (
        <input
          type="text"
          value={dayLog?.dailyNote ?? ''}
          onChange={(e) =>
            store.updateDayLog(selectedDate, (l) => ({
              ...l,
              dailyNote: e.target.value,
            }))
          }
          placeholder={isEn ? 'One-line note about today...' : 'یک خط یادداشت کوتاه درباره امروز...'}
          className="w-full rounded-xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-1.5 text-xs"
        />
      )}
    </div>
  );
};
