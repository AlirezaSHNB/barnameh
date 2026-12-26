import React, { useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  BarChart3,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  FileUp,
  HeartPulse,
  Lock,
  Plus,
  RotateCcw,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  UtensilsCrossed,
} from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import type { DietCategory, MealSlot, SupplementFrequency } from '../types';
import {
  addDaysIso,
  formatDualDate,
  getTodayIso,
  isoToJalali,
  JALALI_MONTHS,
  jalaliToIso,
  toPersianDigits,
} from '../engine/jalali';
import { AI_DIET_PROMPT, parseDietImport, type ImportedDietBundle } from '../engine/dietImport';
import { exportPdf } from '../engine/pdfExport';
import { FREQUENCY_LABELS, frequencyDescription, SLOT_LABELS } from '../engine/supplements';
import { fmtHours } from '../engine/time';
import {
  calculateLeaveBalance,
  calculateWorkCycle,
  getWorkCycleRange,
  isWeekdayIso,
  loggedHours,
} from '../engine/workHours';
import { PersianDatePicker, TimePicker } from './Pickers';
import { PersonalizeSettings } from './PersonalizeSettings';
import { t } from '../i18n';

interface MoreViewProps {
  store: RoutineStore;
  selectedDate: string;
}

type MoreTab = 'shopping' | 'diet' | 'work' | 'reports' | 'health' | 'settings';

const DIET_CAT_LABELS: Record<DietCategory, string> = {
  breakfast: 'صبحانه',
  lunch: 'ناهار',
  dinner: 'شام',
  snack: 'میان‌وعده',
  lateNight: 'وعده آخر شب',
};

export const MoreView: React.FC<MoreViewProps> = ({ store, selectedDate }) => {
  const { state } = store;
  const [subTab, setSubTab] = useState<MoreTab>('shopping');

  // Shopping state
  const [shopTab, setShopTab] = useState<'food' | 'non-food'>('food');
  const [newFoodTitle, setNewFoodTitle] = useState('');
  const [newFoodAmount, setNewFoodAmount] = useState('');
  const [newNonFoodText, setNewNonFoodText] = useState('');

  // Health state
  const [newWeight, setNewWeight] = useState('');
  const [newWaist, setNewWaist] = useState('');
  const [newAdherence, setNewAdherence] = useState('85');
  const [newWeightNote, setNewWeightNote] = useState('');
  const [newSupName, setNewSupName] = useState('');
  const [newSupFreq, setNewSupFreq] = useState<SupplementFrequency>('daily_lunch');
  const [newSupSlot, setNewSupSlot] = useState<MealSlot>('lunch');
  const [newSupStock, setNewSupStock] = useState(30);

  // Work cycle selector (switchable across months!)
  const cycleStartDay = state.settings.workCycleStartDay ?? 1;
  const [workRefIso, setWorkRefIso] = useState(selectedDate);
  const [rangeStart, setRangeStart] = useState(selectedDate);
  const [rangeEnd, setRangeEnd] = useState(() => getWorkCycleRange(selectedDate, cycleStartDay).endIso);
  const [rangeIn, setRangeIn] = useState('');
  const [rangeOut, setRangeOut] = useState('17:00');
  const [newHolDate, setNewHolDate] = useState(selectedDate);
  const [newHolTitle, setNewHolTitle] = useState('تعطیلی آلودگی هوا');

  // Diet editor & New Diet Import state
  const [dietCat, setDietCat] = useState<DietCategory>('breakfast');
  const [dietTitle, setDietTitle] = useState('');
  const [dietDetails, setDietDetails] = useState('');
  const [showImportDiet, setShowImportDiet] = useState(false);
  const [confirmDeleteDiet, setConfirmDeleteDiet] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [importPreview, setImportPreview] = useState<ImportedDietBundle | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Backup feedback
  const [backupMsg, setBackupMsg] = useState('');

  // Group monthly food shopping by category
  const foodByCategory = useMemo(() => {
    const map = new Map<string, typeof state.foodShopping>();
    for (const item of state.foodShopping) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [state.foodShopping]);

  const toBuyFoodCount = state.foodShopping.filter((f) => !f.have).length;

  // Selected work cycle
  const workCycle = calculateWorkCycle(workRefIso, state);
  const cycleKey = `${workCycle.range.cycleYear}-${String(workCycle.range.cycleMonth).padStart(2, '0')}`;
  const closedRecord = state.closedCycles[cycleKey];
  const leaveBal = calculateLeaveBalance(state, workRefIso);

  const shiftWorkCycle = (delta: number) => {
    const r = getWorkCycleRange(workRefIso, cycleStartDay);
    let m = r.cycleMonth + delta;
    let y = r.cycleYear;
    if (m > 12) {
      m = 1;
      y++;
    } else if (m < 1) {
      m = 12;
      y--;
    }
    setWorkRefIso(jalaliToIso(y, m, 15));
  };

  const cycleWorkdays = useMemo(() => {
    const list: string[] = [];
    for (let d = workCycle.range.startIso; d <= workCycle.range.endIso; d = addDaysIso(d, 1)) {
      if (isWeekdayIso(d)) list.push(d);
    }
    return list;
  }, [workCycle.range.startIso, workCycle.range.endIso]);

  // Yearly report rows for Reports tab
  const reportYear = isoToJalali(selectedDate).jy;
  const yearlyReportRows = useMemo(() => {
    return JALALI_MONTHS.map((name, idx) => {
      const m = idx + 1;
      const ref = jalaliToIso(reportYear, m, 15);
      const w = calculateWorkCycle(ref, state);
      const key = `${reportYear}-${String(m).padStart(2, '0')}`;
      return {
        key,
        name: `${name} ${toPersianDigits(reportYear)}`,
        required: w.requiredHours,
        worked: w.workedHours,
        leave: w.leaveHours,
        credited: w.creditedHours,
        closed: state.closedCycles[key],
      };
    });
  }, [reportYear, state]);

  // Streaks & weight chart
  const streakStats = useMemo(() => {
    const logs = Object.values(state.dayLogs);
    return {
      exDays: logs.filter((l) => l.exerciseDone).length,
      bookDays: logs.filter((l) => l.bookDone).length,
      podcastDays: logs.filter((l) => l.podcastDone).length,
      waterDays: logs.filter((l) => l.waterLiters >= 2).length,
      changesCount: logs.reduce((s, l) => s + l.changes.length, 0),
    };
  }, [state.dayLogs]);

  const chartPoints = useMemo(() => {
    const ms = state.measurements;
    if (ms.length === 0) return { path: '', dots: [] as { x: number; y: number; weight: number }[] };
    const weights = ms.map((m) => m.weight);
    const minW = Math.min(...weights) - 1;
    const maxW = Math.max(...weights) + 1;
    const W = 280;
    const H = 90;
    const dots = ms.map((m, idx) => {
      const x = ms.length === 1 ? W / 2 : 16 + (idx / (ms.length - 1)) * (W - 32);
      const y = H - 14 - ((m.weight - minW) / Math.max(0.1, maxW - minW)) * (H - 28);
      return { x, y, weight: m.weight };
    });
    const path = dots.map((d, i) => `${i === 0 ? 'M' : 'L'} ${d.x} ${d.y}`).join(' ');
    return { path, dots };
  }, [state.measurements]);

  const handleParseDiet = () => {
    setImportError('');
    try {
      setImportPreview(parseDietImport(importText, selectedDate));
    } catch (err) {
      setImportPreview(null);
      setImportError(err instanceof Error ? err.message : 'خطا در خواندن فایل');
    }
  };

  const handleDietFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result ?? '');
      setImportText(txt);
      try {
        setImportPreview(parseDietImport(txt, selectedDate));
        setImportError('');
      } catch (err) {
        setImportPreview(null);
        setImportError(err instanceof Error ? err.message : 'فرمت فایل معتبر نبود.');
      }
    };
    reader.readAsText(file);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barnameh-backup-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg('فایل بکاپ دانلود شد.');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        store.importState(JSON.parse(String(reader.result)));
        setBackupMsg('بکاپ با موفقیت بازیابی شد!');
      } catch {
        setBackupMsg('فایل JSON معتبر نبود.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4 pb-28 lg:pb-10">
      {/* Sub-navigation Pills (filtered by enabledModules) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          ...(state.settings.enabledModules.shopping ? [{ id: 'shopping', label: t(state.settings.language, 'tabShopping'), icon: ShoppingBag }] : []),
          ...(state.settings.enabledModules.diet ? [{ id: 'diet', label: t(state.settings.language, 'tabDiet'), icon: UtensilsCrossed }] : []),
          ...(state.settings.enabledModules.work ? [{ id: 'work', label: t(state.settings.language, 'tabWork'), icon: Briefcase }] : []),
          ...(state.settings.enabledModules.reports ? [{ id: 'reports', label: t(state.settings.language, 'tabReports'), icon: BarChart3 }] : []),
          ...(state.settings.enabledModules.health || state.settings.enabledModules.supplements
            ? [{ id: 'health', label: t(state.settings.language, 'tabHealth'), icon: HeartPulse }]
            : []),
          { id: 'settings', label: t(state.settings.language, 'tabSettings'), icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as MoreTab)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold shrink-0 transition ${
                subTab === t.id
                  ? 'bg-[#004D98] text-white shadow-xs'
                  : 'bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. SHOPPING */}
      {subTab === 'shopping' && (
        <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800/80 p-4 sm:p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900">
            <button
              onClick={() => setShopTab('food')}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                shopTab === 'food'
                  ? 'bg-white dark:bg-[#121C2E] text-[#004D98] dark:text-blue-300 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              خوراکی ماهانه رژیم ({toPersianDigits(toBuyFoodCount)} مانده)
            </button>
            <button
              onClick={() => setShopTab('non-food')}
              className={`py-2 rounded-xl text-xs font-bold transition ${
                shopTab === 'non-food'
                  ? 'bg-white dark:bg-[#121C2E] text-[#A50044] dark:text-rose-300 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              خرید غیرخوراکی (شخصی)
            </button>
          </div>

          {shopTab === 'food' && (
            <div className="space-y-4">
              {!state.dietPlan && state.foodShopping.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-6 text-center space-y-3">
                  <p className="text-xs text-slate-500">
                    در حال حاضر برنامه غذایی فعالی ثبت نشده؛ برای ساخت لیست خرید ماهانه، برنامه غذایی جدید اضافه کن.
                  </p>
                  <button
                    onClick={() => {
                      setSubTab('diet');
                      setShowImportDiet(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#004D98] text-white text-xs font-bold"
                  >
                    افزودن برنامه غذایی جدید
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3 text-xs">
                    <p className="text-slate-600 dark:text-slate-300">
                      {state.dietPlan ? (
                        <>بر اساس «<strong>{state.dietPlan.title}</strong>» — هر موردی را که داریم تیک بزن.</>
                      ) : (
                        'لیست خرید خوراکی'
                      )}
                    </p>
                    <button
                      onClick={store.resetFoodShoppingHave}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <RotateCcw className="w-3 h-3" />
                      ریست تیک‌ها
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newFoodTitle}
                      onChange={(e) => setNewFoodTitle(e.target.value)}
                      placeholder="افزودن ماده غذایی..."
                      className="flex-1 min-w-[140px] rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={newFoodAmount}
                      onChange={(e) => setNewFoodAmount(e.target.value)}
                      placeholder="مقدار"
                      className="w-28 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
                    />
                    <button
                      onClick={() => {
                        if (!newFoodTitle.trim()) return;
                        store.addFoodShoppingItem({
                          item: newFoodTitle.trim(),
                          amount: newFoodAmount.trim() || 'به اندازه',
                          category: 'دستی',
                          have: false,
                        });
                        setNewFoodTitle('');
                        setNewFoodAmount('');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#004D98] text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      افزودن
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {foodByCategory.map(([cat, list]) => (
                      <div key={cat} className="rounded-2xl border border-slate-200/60 dark:border-slate-800 p-3 space-y-2">
                        <p className="text-xs font-bold text-[#004D98] dark:text-blue-300">{cat}</p>
                        <div className="space-y-1">
                          {list.map((f) => (
                            <div key={f.id} className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900/50 text-xs">
                              <button onClick={() => store.toggleFoodHave(f.id)} className="flex items-center gap-2 text-right flex-1">
                                <span className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 ${f.have ? 'bg-emerald-600 text-white' : 'border border-slate-300 dark:border-slate-600'}`}>
                                  {f.have && <Check className="w-3 h-3" />}
                                </span>
                                <span className={f.have ? 'line-through text-slate-400' : 'font-medium'}>{f.item}</span>
                                <span className="text-[11px] text-slate-400">({f.amount})</span>
                              </button>
                              <button onClick={() => store.deleteFoodShoppingItem(f.id)} className="text-slate-400 hover:text-rose-500">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {shopTab === 'non-food' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newNonFoodText}
                  onChange={(e) => setNewNonFoodText(e.target.value)}
                  placeholder="افزودن خرید غیرخوراکی..."
                  className="flex-1 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
                />
                <button
                  onClick={() => {
                    if (!newNonFoodText.trim()) return;
                    store.addNonFoodItem(newNonFoodText.trim());
                    setNewNonFoodText('');
                  }}
                  className="px-3.5 py-2 rounded-2xl bg-[#A50044] text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  افزودن
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {state.nonFoodShopping.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-2xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2.5 text-xs">
                    <button onClick={() => store.toggleNonFoodItem(item.id)} className="flex items-center gap-2 text-right flex-1">
                      <span className={`w-4 h-4 rounded-md flex items-center justify-center ${item.checked ? 'bg-[#A50044] text-white' : 'border border-slate-300 dark:border-slate-600'}`}>
                        {item.checked && <Check className="w-3 h-3" />}
                      </span>
                      <span className={item.checked ? 'line-through text-slate-400' : ''}>{item.title}</span>
                    </button>
                    <button onClick={() => store.deleteNonFoodItem(item.id)} className="text-slate-400 hover:text-rose-500">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. DIET PLAN + DELETE ALL + TOMORROW ACTIVATION + ARCHIVE */}
      {subTab === 'diet' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {state.dietPlan ? state.dietPlan.title : 'بدون برنامه غذایی فعال'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {state.dietPlan
                    ? `${state.dietPlan.dietitian ? `کارشناس: ${state.dietPlan.dietitian} • ` : ''}فعال تا زمانی که برنامه جدیدی ثبت شود`
                    : 'می‌توانی برنامه غذایی جدید اضافه کنی یا از آرشیو یکی را فعال کنی.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setShowImportDiet((v) => !v);
                    setImportPreview(null);
                    setImportError('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-l from-[#A50044] to-[#004D98] text-white text-xs font-bold shadow-xs"
                >
                  <Sparkles className="w-4 h-4" />
                  برنامه غذایی جدید
                </button>
                {state.dietPlan && !confirmDeleteDiet && (
                  <button
                    onClick={() => setConfirmDeleteDiet(true)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف کامل
                  </button>
                )}
              </div>
            </div>

            {confirmDeleteDiet && (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-rose-800 dark:text-rose-200 font-medium">
                  مطمئنی؟ برنامه غذایی فعلی، لیست خرید خوراکی و مکمل‌های آن کامل حذف می‌شوند.
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      store.deleteActiveDietPlan();
                      setConfirmDeleteDiet(false);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold"
                  >
                    بله، کامل حذف شود
                  </button>
                  <button
                    onClick={() => setConfirmDeleteDiet(false)}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 font-semibold"
                  >
                    انصراف
                  </button>
                </div>
              </div>
            )}

            {/* Pending Diet Plan Banner (starts tomorrow!) */}
            {state.pendingDietPlan && (
              <div className="rounded-2xl bg-[#004D98]/10 border border-[#004D98]/30 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-[#004D98] dark:text-blue-200">
                    برنامه جدید در صف فعال‌سازی: «{state.pendingDietPlan.title}»
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    از فردا ({formatDualDate(state.pendingDietPlan.effectiveFrom ?? addDaysIso(getTodayIso(), 1), state.settings.calendarMode).primary}) خودکار فعال و جایگزین می‌شود.
                  </p>
                </div>
                <button
                  onClick={store.activatePendingDietNow}
                  className="px-3 py-1.5 rounded-xl bg-[#004D98] text-white font-semibold"
                >
                  همین الان فعال کن
                </button>
              </div>
            )}
          </div>

          {/* Import New Diet Box */}
          {showImportDiet && (
            <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-[#004D98]/30 p-5 shadow-sm space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold">
                    قدم ۱: فایل PDF رژیم را با این پرامپت قالب‌دار به هوش مصنوعی بده:
                  </p>
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(AI_DIET_PROMPT);
                      setCopiedPrompt(true);
                      setTimeout(() => setCopiedPrompt(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#004D98]/10 text-[#004D98] dark:text-blue-300 text-xs font-semibold shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedPrompt ? 'کپی شد!' : 'کپی پرامپت'}
                  </button>
                </div>
                <pre dir="ltr" className="max-h-28 overflow-y-auto rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  {AI_DIET_PROMPT}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold">قدم ۲: خروجی JSON را پیست کن یا فایلش را آپلود کن:</p>
                  <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">
                    <FileUp className="w-3.5 h-3.5" />
                    آپلود فایل
                    <input type="file" accept=".json,.txt,application/json,text/plain" onChange={handleDietFileUpload} className="hidden" />
                  </label>
                </div>
                <textarea
                  rows={4}
                  dir="ltr"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder='{ "title": "رژیم ماه جدید", "meals": { ... }, "supplements": [...], "monthlyShopping": [...] }'
                  className="w-full rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 text-xs font-mono"
                />
                {importError && <p className="text-xs text-rose-600">{importError}</p>}
                <button onClick={handleParseDiet} className="px-4 py-2 rounded-xl bg-[#004D98] text-white text-xs font-bold">
                  پیش‌نمایش و ساخت لیست خرید ماهانه
                </button>
              </div>

              {importPreview && (
                <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-4 space-y-3 text-xs">
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">
                    {importPreview.plan.title} — {state.dietPlan ? 'از فردا فعال می‌شود و برنامه فعلی در آرشیو ذخیره می‌شود' : 'بلافاصله فعال می‌شود'}
                  </p>
                  <p>
                    مکمل‌ها: <strong>{toPersianDigits(importPreview.supplements.length)} مورد</strong> •
                    خرید خوراکی ماهانه: <strong>{toPersianDigits(importPreview.foodShopping.length)} قلم</strong>
                  </p>
                  <button
                    onClick={() => {
                      store.importDietBundle(importPreview.plan, importPreview.supplements, importPreview.foodShopping);
                      setShowImportDiet(false);
                      setImportText('');
                      setImportPreview(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                  >
                    تأیید و ثبت برنامه جدید
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Active Diet Items */}
          {state.dietPlan && (
            <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-4 sm:p-5 space-y-4">
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {(Object.keys(DIET_CAT_LABELS) as DietCategory[]).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setDietCat(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 ${
                      dietCat === cat ? 'bg-[#A50044] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {DIET_CAT_LABELS[cat]} ({toPersianDigits(state.dietPlan!.items[cat].length)})
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" placeholder="عنوان وعده جدید..." value={dietTitle} onChange={(e) => setDietTitle(e.target.value)} className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs" />
                <input type="text" placeholder="جزئیات..." value={dietDetails} onChange={(e) => setDietDetails(e.target.value)} className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs" />
                <button
                  onClick={() => {
                    if (!dietTitle.trim()) return;
                    store.addDietItem(dietCat, { title: dietTitle.trim(), details: dietDetails.trim(), ingredients: [] });
                    setDietTitle('');
                    setDietDetails('');
                  }}
                  className="rounded-xl bg-[#004D98] text-white text-xs font-semibold py-2"
                >
                  افزودن به این دسته
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto">
                {state.dietPlan.items[dietCat].map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900/40 p-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-white">{item.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.details}</p>
                    </div>
                    <button onClick={() => store.deleteDietItem(dietCat, item.id)} className="text-slate-400 hover:text-rose-500 shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Archived Diet Plans */}
          {state.archivedDietPlans.length > 0 && (
            <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-4 space-y-2.5">
              <h4 className="text-xs font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                <Archive className="w-4 h-4 text-[#004D98]" />
                آرشیو برنامه‌های غذایی ذخیره‌شده ({toPersianDigits(state.archivedDietPlans.length)})
              </h4>
              <div className="space-y-1.5">
                {state.archivedDietPlans.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2.5 text-xs">
                    <div>
                      <p className="font-bold">{p.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {p.archivedAt ? `بایگانی‌شده در ${formatDualDate(p.archivedAt, state.settings.calendarMode).primary}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => store.restoreArchivedDiet(p.id)}
                        className="px-2.5 py-1 rounded-xl bg-[#004D98]/10 text-[#004D98] dark:text-blue-300 font-semibold"
                      >
                        فعال‌سازی
                      </button>
                      <button onClick={() => store.deleteArchivedDiet(p.id)} className="p-1 text-slate-400 hover:text-rose-500">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. WORK HOURS & LEAVE (Cycle Switcher + Close Cycle) */}
      {subTab === 'work' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-4">
            {/* Cycle Switcher + Close/Reopen Button */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button onClick={() => shiftWorkCycle(-1)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700">
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="text-center min-w-[130px]">
                  <h3 className="text-sm font-bold">دوره {workCycle.range.label}</h3>
                  <p className="text-[10px] text-slate-400">
                    {cycleStartDay === 1
                      ? 'یکم تا پایان ماه'
                      : `${toPersianDigits(cycleStartDay)} ماه قبل تا ${toPersianDigits(cycleStartDay - 1)} ماه جاری`}
                  </p>
                </div>
                <button onClick={() => shiftWorkCycle(1)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700">
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                {closedRecord ? (
                  <button
                    onClick={() => store.reopenWorkCycle(cycleKey)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    دوره بسته شده (باز کردن مجدد)
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      store.closeWorkCycle({
                        cycleKey,
                        label: workCycle.range.label,
                        startIso: workCycle.range.startIso,
                        endIso: workCycle.range.endIso,
                        requiredHours: workCycle.requiredHours,
                        workedHours: workCycle.workedHours,
                        leaveHours: workCycle.leaveHours,
                        creditedHours: workCycle.creditedHours,
                        balanceHours: workCycle.creditedHours - workCycle.requiredHours,
                        closedAt: getTodayIso(),
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#004D98] text-white text-xs font-bold hover:bg-[#00356B]"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    بستن دوره
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">ساعت لازم دوره</p>
                <p className="text-lg font-bold">{toPersianDigits(workCycle.requiredHours)} س</p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">کارکرد + مرخصی</p>
                <p className="text-lg font-bold text-[#004D98] dark:text-blue-300">
                  {toPersianDigits(fmtHours(workCycle.creditedHours))}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">میانگین روزهای مانده</p>
                <p className="text-lg font-bold text-emerald-600">
                  {toPersianDigits(fmtHours(workCycle.avgPerDay))}
                </p>
              </div>
              <div className="rounded-2xl bg-purple-50 dark:bg-purple-950/30 p-3">
                <p className="text-[11px] text-purple-600 dark:text-purple-300">مانده مرخصی کل</p>
                <p className="text-lg font-bold text-purple-700 dark:text-purple-200">
                  {toPersianDigits(fmtHours(leaveBal.balance))} س
                </p>
              </div>
            </div>

            {/* Date-Range Work Schedule (e.g. Exit 17:00 until 25th of month) */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">
                    تنظیم ساعت ورود/خروج برای یک بازه (مثلاً تا ۲۵ این ماه)
                  </p>
                  <p className="text-[11px] text-slate-400">
                    همه روزهای کاری در این بازه خودکار با این ساعت برنامه‌ریزی می‌شوند.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRangeStart(getTodayIso());
                    setRangeEnd(workCycle.range.endIso);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-brand-primary/10 text-brand-primary font-semibold"
                >
                  تا پایان این دوره ({formatDualDate(workCycle.range.endIso, state.settings.calendarMode).primary})
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
                <PersianDatePicker compact label="از تاریخ" value={rangeStart} onChange={setRangeStart} mode={state.settings.calendarMode} />
                <PersianDatePicker compact label="تا تاریخ" value={rangeEnd} onChange={setRangeEnd} mode={state.settings.calendarMode} />
                <TimePicker compact allowClear label="ورود (اختیاری)" value={rangeIn} onChange={setRangeIn} placeholder="پیش‌فرض" presets={['08:30', '09:00', '09:15']} />
                <TimePicker compact allowClear label="خروج" value={rangeOut} onChange={setRangeOut} placeholder="۱۷:۰۰" presets={['17:00', '17:30', '18:00', '18:15']} />
                <button
                  type="button"
                  onClick={() => {
                    if (!rangeIn && !rangeOut) return;
                    store.addWorkScheduleRange({
                      startIso: rangeStart,
                      endIso: rangeEnd,
                      checkIn: rangeIn || undefined,
                      checkOut: rangeOut || undefined,
                    });
                  }}
                  className="py-2 rounded-xl bg-brand-primary text-white font-bold"
                >
                  اعمال روی بازه
                </button>
              </div>

              {(state.workScheduleRanges ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(state.workScheduleRanges ?? []).map((r) => (
                    <span
                      key={r.id}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 text-[11px]"
                    >
                      <span>
                        {formatDualDate(r.startIso, state.settings.calendarMode).primary} تا{' '}
                        {formatDualDate(r.endIso, state.settings.calendarMode).primary}:
                      </span>
                      <strong className="text-brand-primary">
                        {r.checkIn ? `ورود ${toPersianDigits(r.checkIn)} ` : ''}
                        {r.checkOut ? `خروج ${toPersianDigits(r.checkOut)}` : ''}
                      </strong>
                      <button
                        type="button"
                        onClick={() => store.deleteWorkScheduleRange(r.id)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                    <th className="py-2 font-medium">تاریخ</th>
                    <th className="py-2 font-medium">ورود</th>
                    <th className="py-2 font-medium">خروج</th>
                    <th className="py-2 font-medium">کارکرد روز</th>
                    <th className="py-2 font-medium">مرخصی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {cycleWorkdays.map((iso) => {
                    const hol = state.holidays.find((h) => h.date === iso);
                    const wl = state.workLogs[iso];
                    const hrs = loggedHours(wl);
                    const dual = formatDualDate(iso, state.settings.calendarMode);
                    return (
                      <tr key={iso} className={hol ? 'opacity-50' : ''}>
                        <td className="py-2 whitespace-nowrap">
                          <span className="font-semibold">{dual.primary}</span>
                          <span className="text-[10px] text-slate-400 mr-1.5">({dual.weekday})</span>
                          {hol && <span className="mr-1.5 text-[10px] text-[#A50044]">[{hol.title}]</span>}
                        </td>
                        <td className="py-1.5 pl-2 min-w-[115px]">
                          {!hol && (
                            <TimePicker
                              compact
                              disabled={Boolean(closedRecord)}
                              allowClear
                              value={wl?.checkIn ?? ''}
                              onChange={(v) => store.updateWorkLog(iso, { checkIn: v || undefined })}
                              placeholder="—"
                            />
                          )}
                        </td>
                        <td className="py-1.5 pl-2 min-w-[115px]">
                          {!hol && (
                            <TimePicker
                              compact
                              disabled={Boolean(closedRecord)}
                              allowClear
                              value={wl?.checkOut ?? ''}
                              onChange={(v) => store.updateWorkLog(iso, { checkOut: v || undefined })}
                              placeholder="—"
                            />
                          )}
                        </td>
                        <td className="py-2 font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                          {hrs !== undefined ? toPersianDigits(fmtHours(hrs)) : '—'}
                        </td>
                        <td className="py-2">
                          {!hol && (wl?.leaveHours ? (
                            <span className="px-2 py-0.5 rounded-lg bg-purple-500/12 text-purple-700 dark:text-purple-300 font-semibold">
                              {toPersianDigits(wl.leaveHours)}س
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          ))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-4 space-y-3">
            <h4 className="text-xs font-bold">تعطیلات رسمی و اضافه</h4>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-4">
                <PersianDatePicker compact value={newHolDate} onChange={setNewHolDate} mode={state.settings.calendarMode} />
              </div>
              <input
                type="text"
                value={newHolTitle}
                onChange={(e) => setNewHolTitle(e.target.value)}
                className="sm:col-span-5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs"
              />
              <button
                onClick={() => store.addHoliday({ date: newHolDate, title: newHolTitle || 'تعطیلی اضافه', isOfficial: false })}
                className="sm:col-span-3 py-2 rounded-xl bg-[#A50044] text-white text-xs font-semibold"
              >
                ثبت تعطیلی
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {state.holidays.map((h) => (
                <div key={h.date} className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-1.5 text-xs">
                  <span className="truncate">
                    {h.title} <span className="text-slate-400">({formatDualDate(h.date, state.settings.calendarMode).primary})</span>
                  </span>
                  <button onClick={() => store.deleteHoliday(h.date)} className="text-slate-400 hover:text-rose-500">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. REPORTS & PDF EXPORT (Daily / Weekly / Monthly / Yearly + Work & Leave Report) */}
      {subTab === 'reports' && (
        <div className="space-y-4">
          {/* PDF Export Section */}
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#A50044]" />
              خروجی PDF برنامه‌ها و گزارش‌ها
            </h3>
            <p className="text-xs text-slate-400">
              بر اساس تاریخ انتخاب‌شده ({formatDualDate(selectedDate, state.settings.calendarMode).primary}) نسخه چاپی و PDF تمیز می‌سازد:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { id: 'daily', label: 'برنامه روزانه' },
                { id: 'weekly', label: 'برنامه هفتگی' },
                { id: 'monthly', label: 'برنامه ماهانه' },
                { id: 'yearly', label: 'نمای سالانه' },
                { id: 'work-report', label: 'گزارش کار و مرخصی' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  onClick={() => exportPdf(btn.id as Parameters<typeof exportPdf>[0], selectedDate, state)}
                  className="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 hover:border-[#004D98] transition text-xs font-bold text-slate-800 dark:text-slate-100"
                >
                  <FileText className="w-5 h-5 text-[#004D98]" />
                  <span>{btn.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Live Health & Habit Report */}
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold">گزارش سلامت، عادت‌ها و تغییرات</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">روزهای ورزش</p>
                <p className="text-lg font-bold text-[#A50044]">{toPersianDigits(streakStats.exDays)}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">روزهای آب ۲L+</p>
                <p className="text-lg font-bold text-[#004D98]">{toPersianDigits(streakStats.waterDays)}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">کتاب</p>
                <p className="text-lg font-bold text-emerald-600">{toPersianDigits(streakStats.bookDays)}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">پادکست</p>
                <p className="text-lg font-bold text-sky-600">{toPersianDigits(streakStats.podcastDays)}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-3">
                <p className="text-[11px] text-slate-400">تغییرات ثبت‌شده</p>
                <p className="text-lg font-bold">{toPersianDigits(streakStats.changesCount)}</p>
              </div>
            </div>
          </div>

          {/* Live Work & Leave Yearly Report Table */}
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">گزارش سالانه کار و مرخصی ({toPersianDigits(reportYear)})</h3>
              <span className="text-xs font-semibold text-purple-600 dark:text-purple-300">
                مانده مرخصی کل: {toPersianDigits(fmtHours(leaveBal.balance))} ساعت
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400">
                    <th className="py-2">ماه</th>
                    <th className="py-2">ساعت لازم</th>
                    <th className="py-2">کارکرد ثبت‌شده</th>
                    <th className="py-2">مرخصی</th>
                    <th className="py-2">وضعیت دوره</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {yearlyReportRows.map((r) => (
                    <tr key={r.key}>
                      <td className="py-2 font-semibold">{r.name}</td>
                      <td className="py-2 tabular-nums">{toPersianDigits(r.required)} س</td>
                      <td className="py-2 tabular-nums text-[#004D98] dark:text-blue-300 font-semibold">
                        {toPersianDigits(fmtHours(r.worked))}
                      </td>
                      <td className="py-2 tabular-nums text-purple-600 dark:text-purple-300">
                        {toPersianDigits(fmtHours(r.leave))} س
                      </td>
                      <td className="py-2">
                        {r.closed ? (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold">
                            بسته‌شده ✓
                          </span>
                        ) : (
                          <span className="text-slate-400">باز</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. HEALTH & SUPPLEMENTS */}
      {subTab === 'health' && (
        <div className="space-y-4">
          {/* Personal Body Profile (Age / Height / Latest Weight & BMI) */}
          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#004D98]" />
              مشخصات بدنی و ثبت وزن هفتگی
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <label className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-2.5 space-y-1">
                <span className="text-[10px] text-slate-400">سن (سال)</span>
                <input
                  type="number"
                  placeholder="—"
                  value={state.settings.age ?? ''}
                  onChange={(e) =>
                    store.updateSettings({ age: e.target.value ? Number(e.target.value) : undefined })
                  }
                  className="w-full bg-transparent font-bold text-sm outline-none"
                />
              </label>
              <label className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-2.5 space-y-1">
                <span className="text-[10px] text-slate-400">قد (سانتی‌متر)</span>
                <input
                  type="number"
                  placeholder="—"
                  value={state.settings.heightCm ?? ''}
                  onChange={(e) =>
                    store.updateSettings({
                      heightCm: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="w-full bg-transparent font-bold text-sm outline-none"
                />
              </label>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-2.5">
                <span className="text-[10px] text-slate-400 block">آخرین وزن</span>
                <strong className="text-sm">
                  {state.measurements.length > 0
                    ? `${toPersianDigits(state.measurements[state.measurements.length - 1].weight)} کیلو`
                    : 'ثبت نشده'}
                </strong>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 p-2.5">
                <span className="text-[10px] text-slate-400 block">BMI</span>
                <strong className="text-sm text-[#004D98] dark:text-blue-300">
                  {state.measurements.length > 0
                    ? toPersianDigits(state.measurements[state.measurements.length - 1].bmi)
                    : '—'}
                </strong>
              </div>
            </div>

            {state.measurements.length > 0 && (
              <svg viewBox="0 0 280 95" className="w-full h-28 overflow-visible">
                <path d={chartPoints.path} fill="none" stroke="#004D98" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                {chartPoints.dots.map((d, i) => (
                  <g key={i}>
                    <circle cx={d.x} cy={d.y} r="4" fill="#A50044" />
                    <text x={d.x} y={d.y - 8} textAnchor="middle" className="fill-slate-600 dark:fill-slate-300 text-[9px] font-bold">
                      {toPersianDigits(d.weight)}
                    </text>
                  </g>
                ))}
              </svg>
            )}

            {/* Weekly Weight Check-in Form (Weight + Waist + Diet Adherence % + Optional Note) */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/40 p-3.5 space-y-2.5 text-xs">
              <p className="font-bold text-slate-700 dark:text-slate-200">ثبت وزن هفتگی جدید</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="number" step="0.1" placeholder="وزن (کیلو) *" value={newWeight} onChange={(e) => setNewWeight(e.target.value)} className="rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-3 py-2" />
                <input type="number" placeholder="دور کمر (اختیاری)" value={newWaist} onChange={(e) => setNewWaist(e.target.value)} className="rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-3 py-2" />
                <label className="flex items-center gap-2 rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-3 py-2">
                  <span className="text-[11px] text-slate-500 shrink-0">رعایت رژیم:</span>
                  <input type="number" min={0} max={100} value={newAdherence} onChange={(e) => setNewAdherence(e.target.value)} className="w-12 font-bold text-center bg-transparent outline-none" />
                  <span>٪</span>
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="توضیح کوتاه هفتگی (اختیاری — مثلاً این هفته مهمانی زیاد داشتم)"
                  value={newWeightNote}
                  onChange={(e) => setNewWeightNote(e.target.value)}
                  className="flex-1 rounded-xl bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-3 py-2"
                />
                <button
                  onClick={() => {
                    const w = parseFloat(newWeight);
                    if (!w || w < 25) return;
                    const hm = (state.settings.heightCm ?? 175) / 100;
                    const adh = Math.max(0, Math.min(100, Number(newAdherence) || 0));
                    store.addMeasurement({
                      dateIso: selectedDate,
                      weight: w,
                      bmi: Math.round((w / (hm * hm)) * 10) / 10,
                      waist: newWaist ? parseFloat(newWaist) : undefined,
                      adherencePct: adh,
                      note: newWeightNote.trim() || undefined,
                    });
                    setNewWeight('');
                    setNewWaist('');
                    setNewWeightNote('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#004D98] text-white font-semibold shrink-0"
                >
                  ثبت وزن
                </button>
              </div>
            </div>

            {/* Weekly Weight History List */}
            {state.measurements.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                {[...state.measurements].reverse().map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-900/40 px-3 py-2 text-xs">
                    <div>
                      <span className="font-bold">{toPersianDigits(m.weight)} کیلو</span>
                      <span className="text-slate-400 mr-2">
                        ({formatDualDate(m.dateIso, state.settings.calendarMode).primary})
                      </span>
                      {m.note && <p className="text-[11px] text-slate-500 mt-0.5">{m.note}</p>}
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded-lg bg-[#004D98]/10 text-[#004D98] dark:text-blue-300 font-semibold">
                        BMI {toPersianDigits(m.bmi)}
                      </span>
                      {m.adherencePct !== undefined && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold">
                          رعایت {toPersianDigits(m.adherencePct)}٪
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#121C2E] border border-slate-200/70 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-bold">مکمل‌ها، نوع مصرف و موجودی</h3>
            <div className="space-y-2">
              {state.supplements.map((sup) => {
                const isLow = sup.stockCount <= sup.lowStockThreshold;
                return (
                  <div key={sup.id} className={`rounded-2xl p-3.5 border text-xs space-y-2 ${isLow ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700' : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">{sup.name}</p>
                        <p className="text-[11px] text-slate-500">{frequencyDescription(sup)}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => store.updateSupplement(sup.id, { stockCount: Math.max(0, sup.stockCount - 1) })} className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold">−</button>
                        <span className="w-8 text-center font-bold">{toPersianDigits(sup.stockCount)}</span>
                        <button onClick={() => store.updateSupplement(sup.id, { stockCount: sup.stockCount + 5 })} className="px-2 h-7 rounded-lg bg-[#004D98] text-white font-semibold">+۵</button>
                        <button onClick={() => store.deleteSupplement(sup.id)} className="p-1 text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select value={sup.frequency} onChange={(e) => store.updateSupplement(sup.id, { frequency: e.target.value as SupplementFrequency })} className="rounded-lg bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px]">
                        {(Object.keys(FREQUENCY_LABELS) as SupplementFrequency[]).map((f) => (
                          <option key={f} value={f}>{FREQUENCY_LABELS[f]}</option>
                        ))}
                      </select>
                      {(sup.frequency === 'every_other_day' || sup.frequency === 'weekly' || sup.frequency === 'monthly') && (
                        <select value={sup.slot} onChange={(e) => store.updateSupplement(sup.id, { slot: e.target.value as MealSlot })} className="rounded-lg bg-white dark:bg-[#121C2E] border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px]">
                          {(Object.keys(SLOT_LABELS) as MealSlot[]).map((sl) => (
                            <option key={sl} value={sl}>با {SLOT_LABELS[sl]}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <input type="text" placeholder="نام مکمل جدید..." value={newSupName} onChange={(e) => setNewSupName(e.target.value)} className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs" />
              <select value={newSupFreq} onChange={(e) => setNewSupFreq(e.target.value as SupplementFrequency)} className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-2 text-xs">
                {(Object.keys(FREQUENCY_LABELS) as SupplementFrequency[]).map((f) => (
                  <option key={f} value={f}>{FREQUENCY_LABELS[f]}</option>
                ))}
              </select>
              <select value={newSupSlot} onChange={(e) => setNewSupSlot(e.target.value as MealSlot)} className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-2 text-xs">
                {(Object.keys(SLOT_LABELS) as MealSlot[]).map((sl) => (
                  <option key={sl} value={sl}>با {SLOT_LABELS[sl]}</option>
                ))}
              </select>
              <button
                onClick={() => {
                  if (!newSupName.trim()) return;
                  store.addSupplement({ name: newSupName.trim(), frequency: newSupFreq, slot: newSupSlot, anchorDate: selectedDate, monthDay: newSupFreq === 'monthly' ? isoToJalali(selectedDate).jd : undefined, stockCount: newSupStock, lowStockThreshold: 5 });
                  setNewSupName('');
                  setNewSupStock(30);
                }}
                className="rounded-xl bg-[#004D98] text-white text-xs font-semibold py-2"
              >
                افزودن مکمل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. SETTINGS & PERSONALIZATION */}
      {subTab === 'settings' && (
        <PersonalizeSettings store={store} selectedDate={selectedDate} />
      )}
    </div>
  );
};
