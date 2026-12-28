import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import type { Language, Proposal } from '../types';
import { fmt } from '../engine/time';
import { fmtNum } from '../i18n';

interface ProposalPickerProps {
  heading: string;
  subheading?: string;
  proposals: Proposal[];
  lang?: Language;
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
  lang: langProp,
  onConfirm,
  onBack,
}) => {
  const lang: Language =
    langProp ??
    (typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'fa');
  const isEn = lang === 'en';
  const [selectedId, setSelectedId] = useState<string>(proposals[0]?.id ?? '');
  const [askNextDay, setAskNextDay] = useState<Proposal | null>(null);

  const chosen = proposals.find((p) => p.id === selectedId) ?? proposals[0];

  if (askNextDay) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-brand-secondary-soft border border-brand-secondary/30 p-4 space-y-2.5">
          <p className="text-xs font-bold text-brand-secondary">
            {isEn ? 'Before applying to tomorrow:' : 'سوال قبل از اعمال روی فردا:'}
          </p>
          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
            {isEn ? (
              <>
                With this option, sleep shifts to around{' '}
                <strong>{fmt(askNextDay.resultingSleep ?? 1470)}</strong>. Should we set no caffeine after 15:00 and an earlier 22:45 bedtime for tomorrow?
              </>
            ) : (
              <>
                با این گزینه خوابت به حدود{' '}
                <strong>{fmtNum(fmt(askNextDay.resultingSleep ?? 1470), lang)}</strong> می‌رسد.
                برای فردا کافئین بعد از ۱۵:۰۰ ممنوع و خواب فردا شب ۲۲:۴۵ تنظیم شود؟
              </>
            )}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => onConfirm(askNextDay, true)}
            className="py-2.5 rounded-2xl bg-brand-secondary text-white text-xs font-bold hover:opacity-90 transition"
          >
            {isEn ? 'Yes, adjust tomorrow' : 'بله، فردا هم تنظیم شود'}
          </button>
          <button
            onClick={() => onConfirm(askNextDay, false)}
            className="py-2.5 rounded-2xl theme-subtle text-slate-800 dark:text-slate-100 text-xs font-semibold"
          >
            {isEn ? 'No, today only' : 'نه، فقط امروز'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-brand-secondary shrink-0" />
            <span>{heading}</span>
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
            {isEn ? 'Back' : 'بازگشت'}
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
              className={`w-full text-start rounded-2xl border p-3.5 transition space-y-2 ${
                active
                  ? 'border-brand-primary bg-brand-soft'
                  : 'border-transparent theme-subtle hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold ${
                      active
                        ? 'bg-brand-primary text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {fmtNum(idx + 1, lang)}
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{p.title}</span>
                </div>
                {p.resultingSleep !== undefined && (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                    {isEn ? 'Sleep' : 'خواب'}: {fmtNum(fmt(p.resultingSleep), lang)}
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
                          {fmtNum(d.from ?? '', lang)}
                          {isEn ? <ArrowRight className="w-3 h-3" /> : <ArrowLeft className="w-3 h-3" />}
                          {fmtNum(d.to ?? '', lang)}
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
          className="w-full py-3 rounded-2xl bg-brand-gradient text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition"
        >
          <CheckCircle2 className="w-4 h-4" />
          {isEn ? 'Apply This Option' : 'اعمال این پیشنهاد در برنامه'}
        </button>
      )}
    </div>
  );
};
