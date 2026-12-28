import React, { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, Plus, RotateCcw, Timer, X } from 'lucide-react';
import type { Language } from '../types';
import { fmtNum } from '../i18n';

interface FocusTimerModalProps {
  title: string;
  initialMinutes: number;
  checkable?: boolean;
  lang: Language;
  onMarkDone?: () => void;
  onClose: () => void;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.6);
    });
  } catch {
    // Ignore audio restrictions
  }
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  title,
  initialMinutes,
  checkable = false,
  lang,
  onMarkDone,
  onClose,
}) => {
  const isEn = lang === 'en';
  const safeInit = Math.max(1, Math.min(180, initialMinutes || 20));
  const [totalSeconds, setTotalSeconds] = useState(safeInit * 60);
  const [remaining, setRemaining] = useState(safeInit * 60);
  const [running, setRunning] = useState(true);
  const [finished, setFinished] = useState(false);
  const chimePlayed = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!running || finished) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setFinished(true);
          if (!chimePlayed.current) {
            chimePlayed.current = true;
            playGentleChime();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, finished]);

  const setPreset = (mins: number) => {
    const secs = mins * 60;
    setTotalSeconds(secs);
    setRemaining(secs);
    setFinished(false);
    chimePlayed.current = false;
    setRunning(true);
  };

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const displayTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const pct = totalSeconds > 0 ? Math.min(100, Math.max(0, ((totalSeconds - remaining) / totalSeconds) * 100)) : 0;
  const radius = 64;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - pct / 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl theme-card p-6 shadow-2xl space-y-5 text-center animate-modal safe-bottom"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Timer className="w-4 h-4 text-brand-primary shrink-0" />
            <span className="text-xs font-bold text-slate-500 truncate">
              {isEn ? 'Focus Timer' : 'تایمر تمرکز و فعالیت'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">{title}</h2>

        {/* Circular Countdown Ring */}
        <div className="relative w-40 h-40 mx-auto flex items-center justify-center">
          <svg className="w-40 h-40 -rotate-90" viewBox="0 0 150 150">
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800"
              strokeWidth="8"
            />
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="var(--brand-primary)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">
              {fmtNum(displayTime, lang)}
            </span>
            <span className="text-[11px] text-slate-400 mt-0.5">
              {finished
                ? isEn
                  ? 'Completed!'
                  : 'تمام شد!'
                : running
                ? isEn
                  ? 'In progress'
                  : 'در حال اجرا'
                : isEn
                ? 'Paused'
                : 'متوقف'}
            </span>
          </div>
        </div>

        {/* Quick Duration Presets */}
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          {[10, 15, 20, 25, 45].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPreset(m)}
              className="px-2.5 py-1 rounded-xl theme-subtle text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:opacity-80"
            >
              {fmtNum(m, lang)}{isEn ? 'm' : 'د'}
            </button>
          ))}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              setRemaining(totalSeconds);
              setFinished(false);
              chimePlayed.current = false;
              setRunning(false);
            }}
            className="p-3 rounded-2xl theme-subtle text-slate-600 dark:text-slate-300"
            title={isEn ? 'Reset' : 'شروع مجدد'}
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-brand-gradient text-white text-xs font-bold shadow-sm hover:opacity-95"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>
              {running ? (isEn ? 'Pause' : 'توقف') : isEn ? 'Resume' : 'ادامه'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTotalSeconds((t) => t + 300);
              setRemaining((r) => r + 300);
              setFinished(false);
            }}
            className="p-3 rounded-2xl theme-subtle text-brand-primary font-bold text-xs flex items-center gap-0.5"
            title={isEn ? '+5 minutes' : '+۵ دقیقه'}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{fmtNum(5, lang)}</span>
          </button>
        </div>

        {checkable && onMarkDone && (
          <button
            type="button"
            onClick={() => {
              onMarkDone();
              onClose();
            }}
            className="w-full py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-700"
          >
            <Check className="w-4 h-4" />
            <span>{isEn ? 'Mark Task Done' : 'تیک زدن انجام این کار'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
