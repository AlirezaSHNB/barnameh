import type {
  AppState,
  BlockAdjustment,
  DayChange,
  DiffLine,
  KnownItemType,
  PlanBlock,
  Proposal,
  TemplateParams,
} from '../types';
import { buildTemplate } from './template';
import { fmt, round5, toMin } from './time';
import { toPersianDigits } from './jalali';

export interface KnownItem {
  type: KnownItemType;
  label: string;
  emoji: string;
  defaultDuration: number;
  mealsCompatible: boolean; // can eat/drink while doing it
}

export const KNOWN_ITEMS: KnownItem[] = [
  { type: 'football', label: 'فوتبال', emoji: '⚽', defaultDuration: 120, mealsCompatible: true },
  { type: 'game', label: 'گیم', emoji: '🎮', defaultDuration: 90, mealsCompatible: false },
  { type: 'movie', label: 'فیلم / سریال', emoji: '🎬', defaultDuration: 120, mealsCompatible: true },
  { type: 'guest', label: 'مهمانی', emoji: '🍽️', defaultDuration: 180, mealsCompatible: true },
  { type: 'outing', label: 'بیرون رفتن', emoji: '🚶', defaultDuration: 150, mealsCompatible: false },
  { type: 'gym', label: 'باشگاه / ورزش', emoji: '🏋️', defaultDuration: 90, mealsCompatible: false },
  { type: 'shopping', label: 'خرید', emoji: '🛒', defaultDuration: 60, mealsCompatible: false },
  { type: 'doctor', label: 'دکتر / کار اداری', emoji: '🩺', defaultDuration: 90, mealsCompatible: false },
];

export function knownItem(type?: KnownItemType): KnownItem | undefined {
  return KNOWN_ITEMS.find((k) => k.type === type);
}

const fa = toPersianDigits;
const overlaps = (start: number, duration: number, s: number, e: number) =>
  start < e && start + Math.max(duration, 1) > s;

export function sortBlocks(blocks: PlanBlock[]): PlanBlock[] {
  return [...blocks].sort((a, b) => a.start - b.start || (a.duration === 0 ? 1 : 0) - (b.duration === 0 ? 1 : 0));
}

export function changeToBlock(c: DayChange): PlanBlock | null {
  if (c.kind !== 'add' || c.start === undefined || c.end === undefined) return null;
  const isFootball = c.itemType === 'football';
  const k = knownItem(c.itemType);
  return {
    id: `chg-${c.id}`,
    role: 'change',
    title: `${k?.emoji ?? '📌'} ${c.title}`,
    subtitle: isFootball
      ? 'فقط کارهای همزمان: خوردن و نوشیدن • بین دو نیمه: ۵ دقیقه کشش و پر کردن آب'
      : c.compatibleWithMeals
      ? 'خوردن و نوشیدن در این بازه مشکلی ندارد'
      : undefined,
    start: c.start,
    duration: c.end - c.start,
    category: isFootball ? 'football' : 'custom',
    flex: 'anchor',
    changeId: c.id,
    matchId: c.matchId,
  };
}

function applyAdjustmentMap(blocks: PlanBlock[], adj: Record<string, BlockAdjustment>): PlanBlock[] {
  const out: PlanBlock[] = [];
  for (const b of blocks) {
    const a = adj[b.id];
    if (!a) {
      out.push(b);
      continue;
    }
    if (a.removed) continue;
    out.push({ ...b, start: a.start ?? b.start, duration: a.duration ?? b.duration, adjusted: true });
  }
  return out;
}

/** Template + all registered changes (in order) => final plan of the day. */
export function materialize(base: PlanBlock[], changes: DayChange[]): PlanBlock[] {
  let blocks = base.map((b) => ({ ...b }));
  for (const c of changes) {
    const cb = changeToBlock(c);
    if (cb) blocks.push(cb);
    blocks = applyAdjustmentMap(blocks, c.adjustments);
  }
  return sortBlocks(blocks);
}

export function diffPlans(before: PlanBlock[], after: PlanBlock[]): DiffLine[] {
  const lines: DiffLine[] = [];
  const afterMap = new Map(after.map((b) => [b.id, b]));
  for (const b of before) {
    if (b.role === 'change' || b.role === 'info') continue;
    const a = afterMap.get(b.id);
    const title = b.title.replace(/^وقت آزاد: /, '');
    if (!a) {
      lines.push({ title, type: 'removed', text: 'امروز حذف می‌شود' });
      continue;
    }
    if (a.start !== b.start) {
      lines.push({ title, type: 'moved', from: fmt(b.start), to: fmt(a.start) });
    }
    if (a.duration !== b.duration && b.duration > 0) {
      lines.push({
        title,
        type: a.duration < b.duration ? 'shortened' : 'extended',
        text: `${fa(b.duration)} ← ${fa(a.duration)} دقیقه`,
      });
    }
  }
  return lines;
}

function adjustmentsFrom(before: PlanBlock[], placed: Map<string, BlockAdjustment>): Record<string, BlockAdjustment> {
  const out: Record<string, BlockAdjustment> = {};
  for (const b of before) {
    const p = placed.get(b.id);
    if (!p) continue;
    if (p.removed) {
      out[b.id] = { removed: true };
      continue;
    }
    const changedStart = p.start !== undefined && p.start !== b.start;
    const changedDur = p.duration !== undefined && p.duration !== b.duration;
    if (changedStart || changedDur) out[b.id] = { start: p.start ?? b.start, duration: p.duration ?? b.duration };
  }
  return out;
}

type Mode = 'pushAll' | 'keepSleep' | 'before';

/**
 * Re-arranges the movable parts of a day so a new item [s,e] fits.
 * The new item itself is never changed; only other blocks move/shrink/drop.
 */
function arrange(
  current: PlanBlock[],
  s: number,
  e: number,
  compat: (b: PlanBlock) => boolean,
  mode: Mode
): Record<string, BlockAdjustment> | null {
  const placed = new Map<string, BlockAdjustment>();
  const movable = current
    .filter((b) => b.flex !== 'anchor' && b.role !== 'change' && b.start + b.duration > s - 1)
    .sort((a, b) => a.start - b.start);
  const sr = current.find((b) => b.role === 'sleepRoutine');
  const sleep = current.find((b) => b.role === 'sleep');
  const srOrig = sr?.start ?? sleep?.start ?? 1410;
  const afterE = round5(e + 5);

  if (mode === 'before') {
    // Essentials that collide with/after the item move before it; meals go inside it.
    const essentials = movable.filter(
      (b) =>
        !compat(b) &&
        b.flex === 'movable' &&
        b.role !== 'sleep' &&
        (b.role !== 'sleepRoutine' || overlaps(b.start, b.duration, s, e)) &&
        (overlaps(b.start, b.duration, s, e) || b.start >= s) &&
        b.start < e + 240
    );
    const snacksIn = current.filter((b) => b.role === 'lateSnack' && b.start < s && b.start >= s - 90 && s >= 21 * 60);
    if (essentials.length === 0 && snacksIn.length === 0) return null;

    const stay = current.filter(
      (b) => b.flex !== 'anchor' && b.role !== 'change' && !compat(b) && b.start + b.duration <= s && !essentials.includes(b) && b.role !== 'free'
    );
    const anchorsBefore = current.filter((b) => b.flex === 'anchor' && b.role !== 'change' && b.start + b.duration <= s);
    const floor = Math.max(
      s - 300,
      ...stay.map((b) => b.start + b.duration),
      ...anchorsBefore.map((b) => b.start + b.duration)
    );
    const total = essentials.reduce((t, b) => t + b.duration + 5, 0);
    let cursor = round5(s - total);
    if (cursor < floor) return null;
    for (const b of essentials) {
      placed.set(b.id, { start: cursor });
      cursor += b.duration + 5;
    }
    let inside = s + 15;
    for (const b of movable.filter((x) => compat(x) && x.start >= e)) {
      placed.set(b.id, { start: inside });
      inside += 30;
    }
    for (const b of snacksIn) placed.set(b.id, { start: s + 15 });
    const free = current.find((b) => b.role === 'free');
    if (free && (overlaps(free.start, free.duration, s, e) || free.start >= s)) {
      const firstMoved = essentials.length ? (placed.get(essentials[0].id)?.start ?? s) : s;
      const dur = firstMoved - free.start;
      if (dur >= 15) placed.set(free.id, { duration: dur });
      else placed.set(free.id, { removed: true });
    }
    if (sleep) placed.set(sleep.id, { start: Math.max(sleep.start, round5(e + 15)) });
    return adjustmentsFrom(current, placed);
  }

  // pushAll / keepSleep: incompatible blocks hit by the item go after it, in order.
  let cursor = -Infinity;
  let walkEnd: number | undefined;
  for (const b of movable) {
    if (b.role === 'sleep' || b.role === 'sleepRoutine') continue;
    if (b.role === 'milk' && walkEnd !== undefined) {
      placed.set(b.id, { start: walkEnd });
      cursor = Math.max(cursor, walkEnd + b.duration);
      continue;
    }
    if (b.watchable && (compat(b) || !overlaps(Math.max(b.start, cursor), b.duration, s, e))) {
      continue; // meals float; they may overlap the item (if compatible) or free time
    }
    let st = Math.max(b.start, cursor);
    let dur = b.duration;
    if (overlaps(st, dur, s, e) && !compat(b)) st = Math.max(st, afterE);
    if (b.role === 'free' && mode === 'keepSleep') {
      dur = Math.min(dur, srOrig - st);
      if (dur < 15) {
        placed.set(b.id, { removed: true });
        continue;
      }
      placed.set(b.id, { start: st, duration: dur });
      continue;
    }
    placed.set(b.id, { start: st, duration: dur });
    if (b.role === 'walk') walkEnd = st + dur;
    cursor = st + dur;
  }
  let srStart = sr ? Math.max(sr.start, cursor) : cursor;
  if (sr && overlaps(srStart, sr.duration, s, e)) srStart = afterE;
  if (sr) placed.set(sr.id, { start: srStart });
  if (sleep) {
    let sl = Math.max(sleep.start, srStart + (sr ? sr.duration : 0));
    if (sl >= s && sl < e) sl = round5(e + 10);
    placed.set(sleep.id, { start: sl });
    // late snack must stay before sleep
    const snack = current.find((b) => b.role === 'lateSnack');
    if (snack && snack.start >= sl - 10) placed.set(snack.id, { start: srStart - 15 });
  }
  return adjustmentsFrom(current, placed);
}

function resultSleep(blocks: PlanBlock[]): number | undefined {
  return blocks.find((b) => b.role === 'sleep')?.start;
}

function signature(adj: Record<string, BlockAdjustment>) {
  return JSON.stringify(Object.keys(adj).sort().map((k) => [k, adj[k]]));
}

export interface NewItem {
  title: string;
  start: number;
  end: number;
  itemType: KnownItemType;
  compatibleWithMeals: boolean;
}

/** 1–3 proposals for fitting a newly added item into the rest of the day. */
export function proposeForAdd(current: PlanBlock[], item: NewItem): Proposal[] {
  const { start: s, end: e, title } = item;
  const compat = (b: PlanBlock) => item.compatibleWithMeals && Boolean(b.watchable);
  const hits = current.filter(
    (b) => b.role !== 'change' && b.flex !== 'anchor' && !compat(b) && (b.role === 'sleep' ? b.start >= s && b.start < e : overlaps(b.start, b.duration, s, e))
  );
  const anchorHits = current.filter(
    (b) => b.flex === 'anchor' && b.role !== 'change' && (b.category === 'work' || b.category === 'commute') && overlaps(b.start, b.duration, s, e)
  );
  const warning = anchorHits.length
    ? `با ${anchorHits[0].category === 'work' ? 'ساعت کاری' : 'رفت‌وآمد'} تداخل دارد؛ این بخش‌ها ثابت می‌مانند.`
    : undefined;
  const mealsInside = current.filter((b) => compat(b) && overlaps(b.start, b.duration, s, e));
  const mealsNote: DiffLine[] = mealsInside.map((b) => ({ title: b.title, type: 'info', text: `حین «${title}»` }));

  if (hits.length === 0) {
    return [
      {
        id: 'fits',
        title: 'بدون تداخل، مستقیم اضافه شود',
        description: `«${title}» با کارهای دیگر برنامه تداخلی ندارد.`,
        diffs: mealsNote,
        adjustments: {},
        warning,
      },
    ];
  }

  const defs: { mode: Mode; title: string; description: string }[] = [
    { mode: 'keepSleep', title: 'ساعت خواب حفظ شود', description: 'وقت آزاد کوتاه یا حذف می‌شود تا خوابت جابه‌جا نشود.' },
    { mode: 'before', title: `کارهای اصلی قبل از «${title}»`, description: `کارهایی که همزمان نمی‌شود انجام داد، قبل از شروع انجام می‌شوند و غذا حین «${title}».` },
    { mode: 'pushAll', title: 'هیچ کاری حذف نشود', description: `کارهای ناسازگار بعد از «${title}» انجام می‌شوند؛ ممکن است دیرتر بخوابی.` },
  ];

  const seen = new Set<string>();
  const proposals: Proposal[] = [];
  for (const d of defs) {
    const adj = arrange(current, s, e, compat, d.mode);
    if (!adj) continue;
    const sig = signature(adj);
    if (seen.has(sig)) continue;
    seen.add(sig);
    const after = materialize(current, [
      { id: 'tmp', kind: 'add', title, start: s, end: e, itemType: item.itemType, adjustments: adj, optionTitle: '' },
    ]);
    const sl = resultSleep(after);
    proposals.push({
      id: d.mode,
      title: d.title,
      description: d.description,
      diffs: [...diffPlans(current, after), ...mealsNote],
      adjustments: adj,
      resultingSleep: sl,
      askNextDay: sl !== undefined && sl >= 24 * 60 + 15,
      warning,
    });
  }
  return proposals;
}

/** Proposals for removing a block from the day. */
export function proposeForRemove(current: PlanBlock[], targetId: string): Proposal[] {
  const target = current.find((b) => b.id === targetId);
  if (!target) return [];
  const warning = target.fixedCore ? 'این کار جزو بخش ثابت هر روز است؛ اگر می‌شود فقط جابه‌جایش کن.' : undefined;
  const base: Record<string, BlockAdjustment> = { [targetId]: { removed: true } };
  const proposals: Proposal[] = [
    {
      id: 'just-remove',
      title: 'فقط حذف شود',
      description: 'زمانش خالی می‌ماند و بقیه برنامه دست نمی‌خورد.',
      diffs: [{ title: target.title, type: 'removed', text: 'امروز حذف می‌شود' }],
      adjustments: base,
      warning,
    },
  ];
  const after = current.filter(
    (b) => b.start >= target.start + target.duration && b.flex !== 'anchor' && b.role !== 'change' && b.role !== 'sleep' && b.role !== 'sleepRoutine'
  );
  const shift = target.duration + 5;
  if (after.length && shift >= 10) {
    const adj: Record<string, BlockAdjustment> = { ...base };
    for (const b of after) {
      if (b.role === 'free') adj[b.id] = { start: b.start - shift, duration: b.duration + shift };
      else if (b.role !== 'lateSnack') adj[b.id] = { start: b.start - shift };
    }
    const res = materialize(current, [{ id: 'tmp', kind: 'remove', title: '', adjustments: adj, optionTitle: '' }]);
    proposals.push({
      id: 'pull-forward',
      title: 'کارهای بعدی جلو بیایند',
      description: 'بقیه کارها زودتر انجام می‌شوند و وقت آزاد آخر شب بیشتر می‌شود.',
      diffs: diffPlans(current, res),
      adjustments: adj,
      warning,
    });
  }
  return proposals;
}

/** Proposals when the exit time from work changes (later or earlier than planned). */
export function proposeForExit(
  iso: string,
  state: AppState,
  currentParams: TemplateParams,
  newExit: string,
  suggestedExit: string,
  changes: DayChange[]
): Proposal[] {
  const delay = toMin(newExit) - toMin(suggestedExit);
  const before = materialize(buildTemplate(iso, state, currentParams).blocks, changes);
  const variants: { id: string; title: string; description: string; params: TemplateParams }[] =
    delay > 0
      ? [
          { id: 'keep-sleep', title: 'خواب سر ساعت بماند', description: 'عصر جابه‌جا می‌شود و وقت آزاد کوتاه‌تر می‌شود.', params: { exitTime: newExit } },
          { id: 'niloufar-walk', title: 'مکالمه حین پیاده‌روی عصر', description: 'بعد از شام وقت آزاد بیشتری می‌ماند؛ خواب سر ساعت.', params: { exitTime: newExit, niloufarDuringWalk: true } },
          ...(delay <= 90
            ? [{ id: 'late-sleep', title: 'وقت آزاد کامل، کمی دیرتر بخواب', description: 'وقت آزاد کامل می‌ماند، خواب به اندازه تأخیر عقب می‌رود.', params: { exitTime: newExit, lateSleep: true } }]
            : []),
        ]
      : [
          { id: 'more-free', title: 'عصر جلوتر و وقت آزاد بیشتر', description: 'همه کارها زودتر انجام می‌شوند؛ وقت اضافه برای کتاب یا یادگیری.', params: { exitTime: newExit } },
          { id: 'long-walk', title: 'پیاده‌روی طولانی‌تر (۳۰ دقیقه)', description: 'وقت اضافه صرف پیاده‌روی بیشتر می‌شود.', params: { exitTime: newExit, walkDuration: 30 } },
        ];

  return variants.map((v) => {
    const params = { ...currentParams, ...v.params };
    const after = materialize(buildTemplate(iso, state, params).blocks, changes);
    const sl = resultSleep(after);
    return {
      id: v.id,
      title: v.title,
      description: v.description,
      diffs: diffPlans(before, after),
      adjustments: {},
      params: v.params,
      resultingSleep: sl,
      askNextDay: sl !== undefined && sl >= 24 * 60 + 15,
    };
  });
}

/** For hourly leave at the start of the day: morning shifts later. */
export function proposeForLateStart(
  iso: string,
  state: AppState,
  currentParams: TemplateParams,
  hours: number,
  changes: DayChange[]
): Proposal[] {
  const before = materialize(buildTemplate(iso, state, currentParams).blocks, changes);
  const params = { ...currentParams, checkInShift: hours * 60 };
  const after = materialize(buildTemplate(iso, state, params).blocks, changes);
  return [
    {
      id: 'late-start',
      title: `${fa(hours)} ساعت دیرتر شروع کن`,
      description: 'بیداری، صبحانه و مسیر رفت به همان اندازه عقب می‌روند.',
      diffs: diffPlans(before, after),
      adjustments: {},
      params: { checkInShift: hours * 60 },
    },
  ];
}

export function newChangeId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
