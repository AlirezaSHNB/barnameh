import type { AppState, DayChange, DayType, FootballMatch, PlanBlock } from '../types';
import { buildTemplate, getEffectiveDietPlan } from './template';
import { materialize, sortBlocks } from './planner';
import { toDayMin } from './time';

export interface DaySchedule {
  dayType: DayType;
  base: PlanBlock[];
  blocks: PlanBlock[]; // final plan (used for proposals)
  display: PlanBlock[]; // plan + info rows for fixtures not yet applied
  warnings: string[];
  fixtures: FootballMatch[];
  pendingFixtures: FootballMatch[];
  changes: DayChange[];
}

const CHECKABLE_ROLES = new Set([
  'snack1',
  'snack2',
  'walk',
  'exercise',
  'sleepRoutine',
  'prep',
  'change',
]);

/** Only key daily habits & user-added changes get a checkbox; routine timeline rows stay read-only. */
export function isCheckableBlock(block: PlanBlock): boolean {
  return CHECKABLE_ROLES.has(block.role);
}

export function matchesOn(iso: string, matches: FootballMatch[]) {
  return matches.filter((m) => m.date === iso);
}

export type DayPhase = 'morning' | 'afternoon' | 'evening' | 'night';

export interface PhaseGroup {
  phase: DayPhase;
  emoji: string;
  labelFa: string;
  labelEn: string;
  blocks: PlanBlock[];
}

const RELAXED_HIDDEN_ROLES = new Set(['commute', 'shower', 'wake', 'milk', 'prep']);

export function phaseForMinute(startMin: number): DayPhase {
  const m = ((startMin % 1440) + 1440) % 1440;
  // Late-night blocks past midnight (00:00..04:59) belong to Night
  if (startMin >= 1440 || m < 5 * 60) return 'night';
  if (m < 12 * 60) return 'morning';
  if (m < 17 * 60) return 'afternoon';
  if (m < 21 * 60) return 'evening';
  return 'night';
}

export function phaseMeta(phase: DayPhase): { emoji: string; labelFa: string; labelEn: string } {
  switch (phase) {
    case 'morning':
      return { emoji: '🌅', labelFa: 'صبح', labelEn: 'Morning' };
    case 'afternoon':
      return { emoji: '☀️', labelFa: 'ظهر و بعدازظهر', labelEn: 'Afternoon' };
    case 'evening':
      return { emoji: '🌇', labelFa: 'عصر', labelEn: 'Evening' };
    case 'night':
      return { emoji: '🌙', labelFa: 'شب', labelEn: 'Night' };
  }
}

/**
 * In Relaxed mode, hide micro-transition rows (commute, shower, wake, etc.)
 * unless they are key checkable tasks, user-added changes, football matches, or strict anchors.
 */
export function isRelaxedVisibleBlock(block: PlanBlock): boolean {
  if (
    block.role === 'info' ||
    block.role === 'change' ||
    block.category === 'football' ||
    block.category === 'custom' ||
    block.strict ||
    block.adjusted ||
    isCheckableBlock(block)
  ) {
    return true;
  }
  return !RELAXED_HIDDEN_ROLES.has(block.role);
}

/** Only fixed external events (matches, custom appointments) display a clock time in Relaxed mode. */
export function shouldShowClockInRelaxed(block: PlanBlock): boolean {
  return (
    block.category === 'football' ||
    block.category === 'custom' ||
    block.role === 'change' ||
    block.role === 'info'
  );
}

export function buildRelaxedGroups(display: PlanBlock[]): PhaseGroup[] {
  const order: DayPhase[] = ['morning', 'afternoon', 'evening', 'night'];
  const buckets: Record<DayPhase, PlanBlock[]> = {
    morning: [],
    afternoon: [],
    evening: [],
    night: [],
  };
  for (const b of display) {
    if (!isRelaxedVisibleBlock(b)) continue;
    buckets[phaseForMinute(b.start)].push(b);
  }
  return order
    .filter((p) => buckets[p].length > 0)
    .map((p) => ({
      phase: p,
      ...phaseMeta(p),
      blocks: buckets[p],
    }));
}

export function buildDaySchedule(iso: string, state: AppState): DaySchedule {
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';
  const log = state.dayLogs[iso];
  const changes = log?.changes ?? [];
  const { dayType, blocks: base } = buildTemplate(iso, state, log?.params ?? {});
  const blocks = materialize(base, changes);
  const fixtures = matchesOn(iso, state.footballMatches);
  const pendingFixtures = fixtures.filter((m) => !changes.some((c) => c.matchId === m.id));

  const warnings: string[] = [];
  if (log?.noCaffeineAfter15) {
    warnings.push(
      isEn
        ? 'You slept late last night — skip caffeine after 15:00 today.'
        : 'دیشب دیر خوابیدی؛ امروز بعد از ۱۵:۰۰ کافئین نخور.'
    );
  }
  if (log?.sleepEarlyRecommended) {
    warnings.push(
      isEn
        ? 'Aim for an earlier bedtime tonight (~22:45) to recover sleep.'
        : 'امشب زودتر (حدود ۲۲:۴۵) بخواب تا کم‌خوابی جبران شود.'
    );
  }
  if (dayType === 'workday') {
    const meal = state.mealPlans[iso];
    const activePlan = getEffectiveDietPlan(iso, state);
    const s2 = activePlan?.items.snack.find((s) => s.id === meal?.eveningSnackId);
    if (s2?.perishable) {
      warnings.push(
        isEn
          ? `"${s2.title}" is perishable — pick a non-perishable afternoon snack for work.`
          : `«${s2.title}» یخچالی است و شرکت یخچال ندارد؛ برای عصر یک گزینه ماندگار بردار.`
      );
    }
  }

  const info: PlanBlock[] = pendingFixtures.map((m) => ({
    id: `fixture-${m.id}`,
    role: 'info',
    title: `⚽ ${m.home} - ${m.away}`,
    subtitle: m.timeConfirmed
      ? isEn
        ? 'Not fitted into today yet'
        : 'هنوز در برنامه اعمال نشده'
      : isEn
      ? 'Kickoff time TBD'
      : 'ساعت دقیق هنوز اعلام نشده',
    start: m.timeConfirmed ? toDayMin(m.time) : 21 * 60,
    duration: m.durationMinutes,
    category: 'football',
    flex: 'anchor',
    matchId: m.id,
  }));

  return {
    dayType,
    base,
    blocks,
    display: sortBlocks([...blocks, ...info]),
    warnings,
    fixtures,
    pendingFixtures,
    changes,
  };
}
