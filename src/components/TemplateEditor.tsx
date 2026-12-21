import React, { useState } from 'react';
import { Bookmark, Layers, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { BlockCategory, CustomTemplateBlock } from '../types';
import { buildTemplate } from '../engine/template';
import { fmt, toDayMin } from '../engine/time';
import { fmtNum, t } from '../i18n';
import { TimePicker } from './Pickers';

interface TemplateEditorProps {
  store: RoutineStore;
}

const CAT_LABELS: Record<BlockCategory, { fa: string; en: string }> = {
  core: { fa: 'اصلی', en: 'Core' },
  work: { fa: 'کار/مطالعه', en: 'Work/Study' },
  meal: { fa: 'وعده غذایی', en: 'Meal' },
  health: { fa: 'ورزش/سلامت', en: 'Health' },
  leisure: { fa: 'تفریح/آزاد', en: 'Leisure' },
  commute: { fa: 'رفت‌وآمد', en: 'Commute' },
  sleep: { fa: 'خواب', en: 'Sleep' },
  football: { fa: 'فوتبال', en: 'Football' },
  custom: { fa: 'دلخواه', en: 'Custom' },
};

export const TemplateEditor: React.FC<TemplateEditorProps> = ({ store }) => {
  const { state } = store;
  const lang = state.settings.language ?? 'fa';
  const [dayMode, setDayMode] = useState<'workday' | 'offday'>('workday');

  // New block draft
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [duration, setDuration] = useState(60);
  const [category, setCategory] = useState<BlockCategory>('core');
  const [checkable, setCheckable] = useState(false);
  const [watchable, setWatchable] = useState(false);

  // Preset save name
  const [presetName, setPresetName] = useState('');

  const custom = state.settings.customTemplates;
  const activeList: CustomTemplateBlock[] = custom?.[dayMode] ?? [];
  const presets = state.settings.savedTemplatePresets ?? [];

  // Seed editor from current built-in template so user can tweak instead of starting blank
  const seedFromDefault = () => {
    const wdBuilt = buildTemplate('2026-12-20', {
      ...state,
      settings: { ...state.settings, customTemplates: undefined },
    }).blocks;
    const offBuilt = buildTemplate('2026-12-24', {
      ...state,
      settings: { ...state.settings, customTemplates: undefined },
    }).blocks;

    const toCustom = (blocks: typeof wdBuilt, prefix: string): CustomTemplateBlock[] =>
      blocks.map((b, i) => ({
        id: `${prefix}-${i}`,
        title: b.title,
        subtitle: b.subtitle,
        time: fmt(b.start),
        duration: b.duration,
        category: b.category,
        checkable: Boolean(b.fixedCore || b.strict),
        watchable: Boolean(b.watchable),
        timeLabel: b.timeLabel,
      }));

    store.updateSettings({
      customTemplates: {
        workday: toCustom(wdBuilt, 'wd'),
        offday: toCustom(offBuilt, 'off'),
      },
    });
  };

  const updateList = (next: CustomTemplateBlock[]) => {
    const sorted = [...next].sort((a, b) => toDayMin(a.time) - toDayMin(b.time));
    store.updateSettings({
      customTemplates: {
        ...(state.settings.customTemplates ?? {}),
        [dayMode]: sorted,
      },
    });
  };

  const handleAddBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const block: CustomTemplateBlock = {
      id: `tb-${Date.now()}`,
      title: title.trim(),
      time,
      duration: Math.max(0, Number(duration) || 0),
      category,
      checkable,
      watchable,
    };
    updateList([...activeList, block]);
    setTitle('');
  };

  const handleSavePreset = () => {
    if (!presetName.trim() || !custom) return;
    store.updateSettings({
      savedTemplatePresets: [
        ...presets,
        { id: `preset-${Date.now()}`, name: presetName.trim(), templates: custom },
      ],
    });
    setPresetName('');
  };

  return (
    <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
            <Layers className="w-4 h-4 text-brand-primary" />
            {t(lang, 'templatesTitle')}
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {lang === 'en'
              ? 'Visually edit your workday & off-day blocks or save multiple presets.'
              : 'قالب روز کاری و تعطیل را مستقیماً ویرایش کن و چند قالب مختلف ذخیره کن.'}
          </p>
        </div>

        {custom && (
          <button
            type="button"
            onClick={() => store.updateSettings({ customTemplates: undefined })}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t(lang, 'resetTemplate')}
          </button>
        )}
      </div>

      {!custom ? (
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-4 text-center space-y-3 text-xs">
          <p className="text-slate-500">
            {lang === 'en'
              ? 'You are currently using the built-in general template. Load it into the editor to customize visually.'
              : 'در حال حاضر از قالب عمومی پیش‌فرض استفاده می‌کنی. برای ویرایش گرافیکی، آن را وارد ویرایشگر کن.'}
          </p>
          <button
            type="button"
            onClick={seedFromDefault}
            className="px-4 py-2 rounded-xl bg-brand-primary text-white font-bold"
          >
            {lang === 'en' ? 'Customize Current Template' : 'شروع ویرایش قالب فعلی'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Workday / Off-day Switch */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 text-xs">
            <button
              type="button"
              onClick={() => setDayMode('workday')}
              className={`py-2 rounded-xl font-bold transition ${
                dayMode === 'workday'
                  ? 'bg-white dark:bg-[#121C2E] text-brand-primary shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {t(lang, 'workdayTemplate')} ({fmtNum(custom.workday?.length ?? 0, lang)})
            </button>
            <button
              type="button"
              onClick={() => setDayMode('offday')}
              className={`py-2 rounded-xl font-bold transition ${
                dayMode === 'offday'
                  ? 'bg-white dark:bg-[#121C2E] text-brand-secondary shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              {t(lang, 'offdayTemplate')} ({fmtNum(custom.offday?.length ?? 0, lang)})
            </button>
          </div>

          {/* Existing Blocks List */}
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {activeList.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex items-center gap-2.5 flex-wrap">
                  <span className="font-bold tabular-nums text-brand-primary">
                    {fmtNum(b.time, lang)}
                  </span>
                  <span className="font-semibold text-slate-800 dark:text-white">{b.title}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-500">
                    {CAT_LABELS[b.category][lang]} · {fmtNum(b.duration, lang)}m
                  </span>
                  {b.checkable && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                      ✓
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => updateList(activeList.filter((x) => x.id !== b.id))}
                  className="text-slate-400 hover:text-rose-500 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add New Block Form */}
          <form
            onSubmit={handleAddBlock}
            className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3.5 space-y-3 text-xs"
          >
            <p className="font-bold text-slate-700 dark:text-slate-200">{t(lang, 'addBlock')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder={lang === 'en' ? 'Block title...' : 'عنوان کار...'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="sm:col-span-2 rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-3 py-2"
              />
              <TimePicker compact value={time} onChange={setTime} />
              <input
                type="number"
                min={0}
                step={5}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                placeholder="دقیقه"
                className="rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-3 py-2"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BlockCategory)}
                  className="rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                >
                  {(Object.keys(CAT_LABELS) as BlockCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {CAT_LABELS[c][lang]}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={checkable} onChange={(e) => setCheckable(e.target.checked)} />
                  <span>{t(lang, 'checkable')}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={watchable} onChange={(e) => setWatchable(e.target.checked)} />
                  <span>{t(lang, 'watchable')}</span>
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-brand-primary text-white font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                {t(lang, 'addBlock')}
              </button>
            </div>
          </form>

          {/* Save as Named Preset */}
          <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <input
              type="text"
              placeholder={lang === 'en' ? 'Preset name (e.g. Exam Week)...' : 'نام قالب (مثلاً برنامه امتحانات، رمضان)...'}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              className="flex-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand-secondary text-white font-bold shrink-0"
            >
              <Bookmark className="w-3.5 h-3.5" />
              {t(lang, 'savePreset')}
            </button>
          </div>
        </div>
      )}

      {/* Saved Presets List */}
      {presets.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <p className="font-bold text-slate-700 dark:text-slate-200">{t(lang, 'savedPresets')}:</p>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800"
              >
                <span className="font-bold">{p.name}</span>
                <button
                  type="button"
                  onClick={() => store.updateSettings({ customTemplates: p.templates })}
                  className="text-brand-primary font-semibold hover:underline"
                >
                  {t(lang, 'apply')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    store.updateSettings({
                      savedTemplatePresets: presets.filter((x) => x.id !== p.id),
                    })
                  }
                  className="text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
