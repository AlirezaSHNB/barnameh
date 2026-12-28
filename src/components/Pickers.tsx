import React, { useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import type { CalendarMode, Language } from '../types';
import {
  addDaysIso,
  EN_WEEKDAYS_SHORT,
  formatDualDate,
  getPersianWeekdayIndex,
  getTodayIso,
  monthCursorFor,
  monthDays,
  PERSIAN_WEEKDAYS_SHORT,
  shiftMonthCursor,
} from '../engine/jalali';
import { fmtNum, t } from '../i18n';

function detectLang(explicit?: Language): Language {
  if (explicit) return explicit;
  if (typeof document !== 'undefined' && document.documentElement.lang === 'en') return 'en';
  return 'fa';
}

interface PersianDatePickerProps {
  value: string; // ISO YYYY-MM-DD
  onChange: (iso: string) => void;
  mode: CalendarMode;
  label?: string;
  compact?: boolean;
  lang?: Language;
}

export const PersianDatePicker: React.FC<PersianDatePickerProps> = ({
  value,
  onChange,
  mode,
  label,
  compact = false,
  lang: langProp,
}) => {
  const lang = detectLang(langProp);
  const isEn = lang === 'en';
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => monthCursorFor(value || getTodayIso(), mode));

  useEffect(() => {
    setCursor(monthCursorFor(value || getTodayIso(), mode));
  }, [value, mode]);

  const dual = formatDualDate(value || getTodayIso(), mode, lang);
  const { title, days } = monthDays(cursor, mode, lang);
  const offset = days.length > 0 ? getPersianWeekdayIndex(days[0]) : 0;
  const today = getTodayIso();
  const weekdaysShort = isEn ? EN_WEEKDAYS_SHORT : PERSIAN_WEEKDAYS_SHORT;

  return (
    <div className="relative min-w-0">
      {label && <span className="block text-[11px] font-medium text-slate-500 mb-1 truncate">{label}</span>}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`w-full min-w-0 flex items-center justify-between gap-2 rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700/80 hover:border-brand-primary transition ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
        }`}
      >
        <div className="min-w-0 truncate">
          <span className="font-semibold text-slate-800 dark:text-slate-100">{dual.primary}</span>
          {!compact && (
            <span className="text-[10px] text-slate-400 ms-1.5">({dual.secondary})</span>
          )}
        </div>
        <Calendar className="w-3.5 h-3.5 text-brand-primary shrink-0" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl theme-card p-4 shadow-2xl space-y-3 safe-bottom"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCursor((c) => shiftMonthCursor(c, -1))}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
              <span className="text-sm font-bold">{title}</span>
              <button
                type="button"
                onClick={() => setCursor((c) => shiftMonthCursor(c, 1))}
                className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
              {weekdaysShort.map((w) => (
                <div key={w}>{w}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: offset }).map((_, i) => (
                <div key={`e-${i}`} />
              ))}
              {days.map((iso) => {
                const d = formatDualDate(iso, mode, lang);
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
                    className={`h-9 rounded-xl text-xs font-semibold transition ${
                      selected
                        ? 'bg-brand-primary text-white shadow-xs'
                        : isToday
                        ? 'bg-brand-secondary-soft text-brand-secondary font-bold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {d.primaryDayNum}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onChange(today);
                  setOpen(false);
                }}
                className="flex-1 py-2 rounded-xl theme-subtle text-xs font-semibold"
              >
                {t(lang, 'today')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange(addDaysIso(today, 1));
                  setOpen(false);
                }}
                className="flex-1 py-2 rounded-xl theme-subtle text-xs font-semibold"
              >
                {t(lang, 'tomorrow')}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3 py-2 rounded-xl text-xs text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
  lang?: Language;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export const TimePicker: React.FC<TimePickerProps> = ({
  value,
  onChange,
  label,
  placeholder,
  disabled = false,
  allowClear = false,
  presets,
  compact = false,
  lang: langProp,
}) => {
  const lang = detectLang(langProp);
  const [open, setOpen] = useState(false);
  const [selH, setSelH] = useState(() => (value ? value.split(':')[0] : '09'));
  const [selM, setSelM] = useState(() => (value ? value.split(':')[1] : '00'));

  useEffect(() => {
    if (value && value.includes(':')) {
      const [h, m] = value.split(':');
      setSelH(h.padStart(2, '0'));
      setSelM(m.padStart(2, '0'));
    }
  }, [value]);

  const pick = (h: string, m: string) => {
    setSelH(h);
    setSelM(m);
    onChange(`${h}:${m}`);
  };

  return (
    <div className="relative min-w-0">
      {label && <span className="block text-[11px] font-medium text-slate-500 mb-1 truncate">{label}</span>}
      <div className="flex items-center gap-1 min-w-0">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className={`flex-1 min-w-0 flex items-center justify-between gap-1.5 rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700/80 hover:border-brand-primary transition disabled:opacity-40 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
          }`}
        >
          <span
            className={`truncate tabular-nums ${
              value ? 'font-bold text-slate-800 dark:text-white' : 'text-slate-400 font-normal'
            }`}
          >
            {value ? fmtNum(value, lang) : placeholder ?? t(lang, 'pickTime')}
          </span>
          <Clock className="w-3.5 h-3.5 text-brand-primary shrink-0" />
        </button>
        {allowClear && value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-1.5 shrink-0 rounded-xl text-slate-400 hover:text-rose-500"
            title={t(lang, 'clear')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {open && !disabled && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl theme-card p-4 shadow-2xl space-y-3 safe-bottom"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold tabular-nums text-brand-primary">
                {fmtNum(`${selH}:${selM}`, lang)}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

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
                    className="px-2.5 py-1 rounded-xl bg-brand-soft text-brand-primary text-xs font-bold tabular-nums"
                  >
                    {fmtNum(p, lang)}
                  </button>
                ))}
              </div>
            )}

            <div>
              <p className="text-[10px] font-semibold text-slate-400 mb-1.5">{t(lang, 'hourLabel')}</p>
              <div className="grid grid-cols-6 gap-1">
                {HOURS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => pick(h, selM)}
                    className={`py-1.5 rounded-xl text-xs font-bold tabular-nums transition ${
                      selH === h
                        ? 'bg-brand-primary text-white'
                        : 'theme-subtle hover:opacity-80 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {fmtNum(h, lang)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[10px] font-semibold text-slate-400 mb-1.5">{t(lang, 'minuteLabel')}</p>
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
                        ? 'bg-brand-secondary text-white'
                        : 'theme-subtle hover:opacity-80 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {fmtNum(m, lang)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
