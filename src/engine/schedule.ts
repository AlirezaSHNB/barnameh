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

export function buildDaySchedule(iso: string, state: AppState): DaySchedule {
  const log = state.dayLogs[iso];
  const changes = log?.changes ?? [];
  const { dayType, blocks: base } = buildTemplate(iso, state, log?.params ?? {});
  const blocks = materialize(base, changes);
  const fixtures = matchesOn(iso, state.footballMatches);
  const pendingFixtures = fixtures.filter((m) => !changes.some((c) => c.matchId === m.id));

  const warnings: string[] = [];
  if (log?.noCaffeineAfter15) warnings.push('دیشب دیر خوابیدی؛ امروز بعد از ۱۵:۰۰ کافئین نخور.');
  if (log?.sleepEarlyRecommended) warnings.push('امشب زودتر (حدود ۲۲:۴۵) بخواب تا کم‌خوابی جبران شود.');
  if (dayType === 'workday') {
    const meal = state.mealPlans[iso];
    const activePlan = getEffectiveDietPlan(iso, state);
    const s2 = activePlan?.items.snack.find((s) => s.id === meal?.eveningSnackId);
    if (s2?.perishable) warnings.push(`«${s2.title}» یخچالی است و شرکت یخچال ندارد؛ برای عصر یک گزینه ماندگار بردار.`);
  }

  const info: PlanBlock[] = pendingFixtures.map((m) => ({
    id: `fixture-${m.id}`,
    role: 'info',
    title: `⚽ ${m.home} - ${m.away}`,
    subtitle: m.timeConfirmed ? 'هنوز در برنامه اعمال نشده' : 'ساعت دقیق هنوز اعلام نشده',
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
