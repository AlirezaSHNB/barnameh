import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import type { CalendarMode } from '../types';
import {
  addDaysIso,
  formatDualDate,
  getPersianWeekdayIndex,
  getTodayIso,
  monthCursorFor,
  monthDays,
  PERSIAN_WEEKDAYS_SHORT,
  shiftMonthCursor,
  toPersianDigits,
} from '../engine/jalali';

interface PersianDatePickerProps {
  value: string; // ISO YYYY-MM-DD
  onChange: (iso: string) => void;
  mode: CalendarMode;
  label?: string;
  compact?: boolean;
}

export const PersianDatePicker: React.FC<PersianDatePickerProps> = ({
  value,
  onChange,
  mode,
  label,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => monthCursorFor(value || getTodayIso(), mode));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCursor(monthCursorFor(value || getTodayIso(), mode));
  }, [value, mode]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const dual = formatDualDate(value || getTodayIso(), mode);
  const { title, days } = monthDays(cursor, mode);
  const offset = days.length > 0 ? getPersianWeekdayIndex(days[0]) : 0;
  const today = getTodayIso();

  return (
    <div ref={ref} className="relative">
      {label && <span className="block text-[11px] font-medium text-slate-500 mb-1">{label}</span>}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#004D98]/60 transition text-right ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2.5 text-xs'
        }`}
      >
        <div className="min-w-0 truncate">
          <span className="font-semibold text-slate-800 dark:text-slate-100">{dual.primary}</span>
          {!compact && (
            <span className="text-[10px] text-slate-400 mr-1.5">({dual.secondary})</span>
          )}
        </div>
        <Calendar className="w-4 h-4 text-[#004D98] shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 z-50 w-72 rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 shadow-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCursor((c) => shiftMonthCursor(c, -1))}
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold">{title}</span>
            <button
              type="button"
              onClick={() => setCursor((c) => shiftMonthCursor(c, 1))}
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
            {PERSIAN_WEEKDAYS_SHORT.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: offset }).map((_, i) => (
              <div key={`e-${i}`} />
            ))}
            {days.map((iso) => {
              const d = formatDualDate(iso, mode);
              const selected = iso === value;
              const isToday = iso === today;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-xl text-xs font-semibold transition ${
                    selected
                      ? 'bg-[#004D98] text-white'
                      : isToday
                      ? 'bg-[#A50044]/12 text-[#A50044] dark:text-rose-300'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {d.primaryDayNum}
                </button>
              );
            })}
          </div>

          <div className="flex gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onChange(today);
                setOpen(false);
              }}
              className="flex-1 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              امروز
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(addDaysIso(today, 1));
                setOpen(false);
              }}
              className="flex-1 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              فردا
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface TimePickerProps {
  value: string; // HH:MM or ''
  onChange: (hhmm: string) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  presets?: string[];
  compact?: boolean;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  label,
  placeholder = 'انتخاب ساعت',
  disabled = false,
  allowClear = false,
  presets,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [selH, setSelH] = useState(() => (value ? value.split(':')[0] : '09'));
  const [selM, setSelM] = useState(() => (value ? value.split(':')[1] : '00'));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value && value.includes(':')) {
      const [h, m] = value.split(':');
      setSelH(h.padStart(2, '0'));
      setSelM(m.padStart(2, '0'));
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const pick = (h: string, m: string) => {
    setSelH(h);
    setSelM(m);
    onChange(`${h}:${m}`);
  };

  return (
    <div ref={ref} className="relative">
      {label && <span className="block text-[11px] font-medium text-slate-500 mb-1">{label}</span>}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          className={`flex-1 flex items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#004D98]/60 transition disabled:opacity-40 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2.5 text-xs'
          }`}
        >
          <span className={`font-bold tabular-nums ${value ? 'text-slate-800 dark:text-white' : 'text-slate-400 font-normal'}`}>
            {value ? toPersianDigits(value) : placeholder}
          </span>
          <Clock className="w-3.5 h-3.5 text-[#004D98] shrink-0" />
        </button>
        {allowClear && value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500"
            title="پاک کردن"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && !disabled && (
        <div className="absolute right-0 mt-2 z-50 w-72 rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 shadow-2xl p-3.5 space-y-3">
          {presets && presets.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    const [h, m] = p.split(':');
                    pick(h, m);
                    setOpen(false);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-[#004D98]/10 text-[#004D98] dark:text-blue-300 text-[11px] font-bold tabular-nums"
                >
                  {toPersianDigits(p)}
                </button>
              ))}
            </div>
          )}

          <div>
            <p className="text-[10px] font-semibold text-slate-400 mb-1.5">ساعت</p>
            <div className="grid grid-cols-6 gap-1">
              {HOURS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => pick(h, selM)}
                  className={`py-1.5 rounded-xl text-xs font-bold tabular-nums transition ${
                    selH === h
                      ? 'bg-[#004D98] text-white'
                      : 'bg-slate-50 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {toPersianDigits(h)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[10px] font-semibold text-slate-400 mb-1.5">دقیقه</p>
            <div className="grid grid-cols-6 gap-1">
              {MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    pick(selH, m);
                    setOpen(false);
                  }}
                  className={`py-1.5 rounded-xl text-xs font-bold tabular-nums transition ${
                    selM === m
                      ? 'bg-[#A50044] text-white'
                      : 'bg-slate-50 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {toPersianDigits(m)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
