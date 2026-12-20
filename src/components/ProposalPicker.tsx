import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import type { Proposal } from '../types';
import { toPersianDigits } from '../engine/jalali';
import { fmt } from '../engine/time';

interface ProposalPickerProps {
  heading: string;
  subheading?: string;
  proposals: Proposal[];
  onConfirm: (proposal: Proposal, applyNextDay: boolean) => void;
  onBack?: () => void;
}

const DIFF_STYLE: Record<string, string> = {
  moved: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  shortened: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  extended: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  removed: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  info: 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300',
};

export const ProposalPicker: React.FC<ProposalPickerProps> = ({
  heading,
  subheading,
  proposals,
  onConfirm,
  onBack,
}) => {
  const [selectedId, setSelectedId] = useState<string>(proposals[0]?.id ?? '');
  const [askNextDay, setAskNextDay] = useState<Proposal | null>(null);

  const chosen = proposals.find((p) => p.id === selectedId) ?? proposals[0];

  if (askNextDay) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#A50044]/10 border border-[#A50044]/30 p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#A50044] dark:text-rose-200">
            سوال قبل از اعمال روی فردا:
          </p>
          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
            با این گزینه خوابت به حدود{' '}
            <strong>{toPersianDigits(fmt(askNextDay.resultingSleep ?? 1470))}</strong> می‌رسد.
            برای فردا کافئین بعد از ۱۵:۰۰ ممنوع و خواب فردا شب ۲۲:۴۵ تنظیم شود؟
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => onConfirm(askNextDay, true)}
            className="py-2.5 rounded-2xl bg-[#A50044] text-white text-xs font-bold hover:bg-[#7E0034] transition"
          >
            بله، فردا هم تنظیم شود
          </button>
          <button
            onClick={() => onConfirm(askNextDay, false)}
            className="py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold"
          >
            نه، فقط امروز
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#A50044]" />
            {heading}
          </h3>
          {subheading && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subheading}</p>
          )}
        </div>
        {onBack && (
          <button
            onClick={onBack}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 shrink-0"
          >
            بازگشت
          </button>
        )}
      </div>

      {chosen?.warning && (
        <div className="flex items-start gap-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{chosen.warning}</span>
        </div>
      )}

      <div className="space-y-2.5">
        {proposals.map((p, idx) => {
          const active = p.id === chosen?.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedId(p.id)}
              className={`w-full text-right rounded-2xl border p-3.5 transition space-y-2 ${
                active
                  ? 'border-[#004D98] bg-[#004D98]/6 dark:bg-[#004D98]/20 ring-1 ring-[#004D98]/30'
                  : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                      active
                        ? 'bg-[#004D98] text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {toPersianDigits(idx + 1)}
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{p.title}</span>
                </div>
                {p.resultingSleep !== undefined && (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    خواب: {toPersianDigits(fmt(p.resultingSleep))}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {p.description}
              </p>

              {p.diffs.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {p.diffs.map((d, di) => (
                    <span
                      key={di}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium ${DIFF_STYLE[d.type]}`}
                    >
                      <span>{d.title}:</span>
                      {d.type === 'moved' ? (
                        <span className="inline-flex items-center gap-0.5 tabular-nums">
                          {toPersianDigits(d.from ?? '')}
                          <ArrowLeft className="w-3 h-3" />
                          {toPersianDigits(d.to ?? '')}
                        </span>
                      ) : (
                        <span>{d.text}</span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {chosen && (
        <button
          type="button"
          onClick={() => {
            if (chosen.askNextDay) setAskNextDay(chosen);
            else onConfirm(chosen, false);
          }}
          className="w-full py-3 rounded-2xl bg-gradient-to-l from-[#A50044] to-[#004D98] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition"
        >
          <CheckCircle2 className="w-4 h-4" />
          اعمال این پیشنهاد در برنامه
        </button>
      )}
    </div>
  );
};
