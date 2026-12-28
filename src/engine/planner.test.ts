import { describe, expect, it } from 'vitest';
import { gregorianToJalali, jalaliToIso } from './jalali';
import { calculateLeaveBalance, calculateWorkCycle, isWorkdayIso } from './workHours';
import { buildTemplate } from './template';
import { materialize, proposeForAdd, proposeForExit, proposeForRemove } from './planner';
import { dosesForDate } from './supplements';
import { parseDietImport } from './dietImport';
import { parseProfileImport } from './profileImport';
import { buildPlannedNotifications } from './notifications';
import { decodeSyncCode, encodeSyncCode, mergeStates } from './sync';
import { parseQuickCommand } from './quickCommand';
import { buildDaySchedule, buildRelaxedGroups, phaseForMinute, shouldShowClockInRelaxed } from './schedule';
import { INITIAL_STATE } from '../data/initialData';

describe('Template & rounded times', () => {
  it('uses rounded 5-minute times on workdays', () => {
    const { blocks } = buildTemplate('2026-12-20', INITIAL_STATE);
    for (const b of blocks) {
      expect(b.start % 5).toBe(0);
    }
  });

  it('uses relaxed open ranges for wake/sleep on Thursday and Friday', () => {
    const thu = buildTemplate('2026-12-24', INITIAL_STATE); // Thursday
    expect(thu.dayType).toBe('thursday');
    expect(thu.blocks.find((b) => b.role === 'wake')?.timeLabel).toContain('تا');
    expect(thu.blocks.find((b) => b.role === 'sleep')?.timeLabel).toContain('تا');
  });
});

describe('Planner rules (football & changes)', () => {
  it('never allows shower or game to overlap football; only watchable tasks (meals) may overlap', () => {
    const { blocks } = buildTemplate('2026-12-20', INITIAL_STATE);
    const start = 20 * 60 + 15; // 20:15
    const end = 22 * 60 + 15; // 22:15
    const proposals = proposeForAdd(blocks, {
      title: 'بارسلونا - رئال',
      start,
      end,
      itemType: 'football',
      compatibleWithMeals: true,
    });
    expect(proposals.length).toBeGreaterThanOrEqual(2);
    for (const p of proposals) {
      const after = materialize(blocks, [
        {
          id: 'c1',
          kind: 'add',
          title: 'بارسلونا - رئال',
          itemType: 'football',
          start,
          end,
          compatibleWithMeals: true,
          adjustments: p.adjustments,
          optionTitle: p.title,
        },
      ]);
      // Football block itself is untouched
      const fb = after.find((b) => b.role === 'change');
      expect(fb?.start).toBe(start);
      expect(fb?.duration).toBe(120);

      // Shower & free (game) must NOT overlap [start, end)
      for (const b of after) {
        if (b.role === 'shower' || b.role === 'free' || b.role === 'exercise') {
          const overlaps = b.start < end && b.start + b.duration > start;
          expect(overlaps).toBe(false);
        }
      }
    }
  });

  it('proposes options for removing a block', () => {
    const { blocks } = buildTemplate('2026-12-20', INITIAL_STATE);
    const proposals = proposeForRemove(blocks, 'walk');
    expect(proposals.length).toBeGreaterThanOrEqual(1);
    expect(proposals[0].warning).toBeTruthy(); // walk is fixedCore
  });

  it('proposes evening adjustments when exiting work later than suggested', () => {
    const proposals = proposeForExit('2026-12-20', INITIAL_STATE, {}, '19:30', '18:15', []);
    expect(proposals.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Work hours & 20h/month rolling leave balance', () => {
  it('counts 8h full-day leave toward monthly work hours and accrues 20h/month', () => {
    const day = '2026-12-26'; // Dey 5, Saturday workday
    expect(isWorkdayIso(day, INITIAL_STATE.holidays)).toBe(true);

    const stateWithLeave = {
      ...INITIAL_STATE,
      workLogs: {
        [day]: { date: day, leaveHours: 8, leavePosition: 'full' as const },
      },
    };
    const cycle = calculateWorkCycle(day, stateWithLeave, day);
    expect(cycle.leaveHours).toBe(8);
    expect(cycle.creditedHours).toBeGreaterThanOrEqual(8);

    const bal = calculateLeaveBalance(stateWithLeave, day);
    expect(bal.accrued).toBe(20);
    expect(bal.used).toBe(8);
    expect(bal.balance).toBe(12);
  });

  it('rolls over unused leave hours into the next work cycle', () => {
    const nextCycleDay = jalaliToIso(1405, 11, 5); // Bahman
    const bal = calculateLeaveBalance(INITIAL_STATE, nextCycleDay);
    expect(bal.cycles).toBe(2);
    expect(bal.accrued).toBe(40);
  });
});

describe('Supplements frequency engine', () => {
  it('schedules every_other_day and twice_daily accurately', () => {
    const omega = {
      id: 'sup-omega',
      name: 'امگا ۳',
      frequency: 'every_other_day' as const,
      slot: 'lunch' as const,
      anchorDate: '2026-12-19',
      stockCount: 15,
      lowStockThreshold: 4,
    };
    expect(dosesForDate(omega, '2026-12-19')).toEqual(['lunch']);
    expect(dosesForDate(omega, '2026-12-20')).toEqual([]);
    expect(dosesForDate(omega, '2026-12-21')).toEqual(['lunch']);

    const twice = {
      id: 'sup-twice',
      name: 'مکمل دو بار در روز',
      frequency: 'twice_daily' as const,
      slot: 'breakfast' as const,
      anchorDate: '2026-12-19',
      stockCount: 30,
      lowStockThreshold: 5,
    };
    expect(dosesForDate(twice, '2026-12-20')).toEqual(['breakfast', 'dinner']);
  });
});

describe('Diet plan import & monthly shopping generation', () => {
  it('parses AI JSON output into plan, supplements, and monthly shopping list', () => {
    const sample = JSON.stringify({
      title: 'رژیم ماه سوم',
      dietitian: 'پرناز نجفیان',
      meals: {
        breakfast: [{ title: 'تست تخم‌مرغ', details: '۲ عدد', ingredients: ['تخم‌مرغ', 'نان'] }],
        lunch: [{ title: 'مرغ گریل', details: '۱۰۰ گرم', ingredients: ['سینه مرغ'] }],
        dinner: [{ title: 'سوپ سبزیجات', details: '۱ کاسه', ingredients: ['هویج'] }],
        snack: [{ title: 'سیب', details: '۱ عدد', ingredients: ['سیب'] }],
        lateNight: [{ title: 'شیر', details: 'نصف لیوان', ingredients: ['شیر کم‌چرب'] }],
      },
      supplements: [
        { name: 'امگا ۳', frequency: 'every_other_day', slot: 'lunch', monthlyCount: 15 },
      ],
      monthlyShopping: [
        { item: 'سینه مرغ', amount: '۲ کیلو', category: 'پروتئین' },
      ],
    });
    const res = parseDietImport(sample, '2026-12-20');
    expect(res.plan.title).toBe('رژیم ماه سوم');
    expect(res.supplements[0].frequency).toBe('every_other_day');
    expect(res.foodShopping).toHaveLength(1);
    expect(res.supplementShopping[0]).toContain('امگا ۳');
    expect(gregorianToJalali(2026, 12, 20)).toEqual({ jy: 1405, jm: 9, jd: 29 });
  });

  it('parses AI profile personalization JSON with modules, theme, habits, and templates', () => {
    const profileJson = JSON.stringify({
      profileName: 'سارا',
      tagline: 'درس و آرامش',
      colorTheme: 'violet',
      enabledModules: { work: false, football: false, diet: true },
      quickHabits: [{ id: 'med', label: 'مدیتیشن', emoji: '🧘' }],
      activityTypes: [{ label: 'کلاس زبان', emoji: '🗣️', defaultDuration: 90, mealsCompatible: false }],
      workdayBlocks: [{ title: 'مطالعه صبح', time: '09:00', duration: 120, category: 'work', checkable: true }],
    });
    const parsed = parseProfileImport(profileJson);
    expect(parsed.profileName).toBe('سارا');
    expect(parsed.colorTheme).toBe('violet');
    expect(parsed.enabledModules.work).toBe(false);
    expect(parsed.enabledModules.football).toBe(false);
    expect(parsed.customTemplates?.workday).toHaveLength(1);
  });

  it('applies weekly default enter/exit times and per-day overrides to next week', () => {
    const sat = '2026-12-26'; // Saturday
    const sun = '2026-12-27'; // Sunday
    const state = {
      ...INITIAL_STATE,
      weeklyWorkPlans: {
        [sat]: {
          weekStartIso: sat,
          defaultCheckIn: '08:30',
          defaultCheckOut: '17:30',
          dayOverrides: { 1: { checkOut: '19:00' } }, // Sunday override
        },
      },
    };
    const satWork = buildTemplate(sat, state).blocks.find((b) => b.role === 'work');
    expect(satWork?.start).toBe(8 * 60 + 30);
    expect(satWork?.duration).toBe(9 * 60); // 08:30 -> 17:30

    const sunWork = buildTemplate(sun, state).blocks.find((b) => b.role === 'work');
    expect(sunWork?.start).toBe(8 * 60 + 30);
    expect(sunWork?.duration).toBe(10 * 60 + 30); // 08:30 -> 19:00
  });

  it('applies date-range exit time (e.g. 17:00 until 25th of month)', () => {
    const state = {
      ...INITIAL_STATE,
      workScheduleRanges: [
        {
          id: 'r1',
          startIso: '2026-12-26',
          endIso: '2027-01-15',
          checkOut: '17:00',
        },
      ],
    };
    const wd = buildTemplate('2026-12-28', state).blocks.find((b) => b.role === 'work');
    expect(wd?.start).toBe(9 * 60);
    expect(wd?.duration).toBe(8 * 60); // 09:00 -> 17:00
  });

  it('supports configurable work cycle start day (1st-to-end vs 26th-to-25th)', () => {
    const c1 = calculateWorkCycle('2026-12-26', {
      ...INITIAL_STATE,
      settings: { ...INITIAL_STATE.settings, workCycleStartDay: 1 },
    });
    expect(c1.range.startIso).toBe(jalaliToIso(1405, 10, 1));
    expect(c1.range.endIso).toBe(jalaliToIso(1405, 10, 30));

    const c26 = calculateWorkCycle('2026-12-26', {
      ...INITIAL_STATE,
      settings: { ...INITIAL_STATE.settings, workCycleStartDay: 26 },
    });
    expect(c26.range.startIso).toBe(jalaliToIso(1405, 9, 26));
    expect(c26.range.endIso).toBe(jalaliToIso(1405, 10, 25));
  });

  it('builds accurate bilingual notifications for FA and EN', () => {
    const earlyMorning = new Date(2026, 11, 28, 6, 0, 0);
    const faNotifs = buildPlannedNotifications(
      { ...INITIAL_STATE, settings: { ...INITIAL_STATE.settings, language: 'fa' } },
      earlyMorning
    );
    const enNotifs = buildPlannedNotifications(
      { ...INITIAL_STATE, settings: { ...INITIAL_STATE.settings, language: 'en' } },
      earlyMorning
    );
    expect(faNotifs.length).toBeGreaterThan(0);
    expect(enNotifs.length).toBeGreaterThan(0);
    expect(enNotifs.some((n) => /Water|Hydration/i.test(n.title))).toBe(true);
    expect(faNotifs.some((n) => /آب/.test(n.title))).toBe(true);
  });

  it('encodes/decodes sync codes with Persian text and smart-merges two devices', () => {
    const deviceA = {
      ...INITIAL_STATE,
      settings: { ...INITIAL_STATE.settings, profileName: 'علیرضا' },
      dayLogs: {
        '2026-12-28': {
          date: '2026-12-28',
          completedTaskIds: ['t1'],
          waterLiters: 1.5,
          metroWalkFast: true,
          exerciseDone: true,
          bookDone: false,
          podcastDone: false,
          takenDoses: ['sup1:breakfast'],
          changes: [],
        },
      },
      measurements: [{ id: 'm1', dateIso: '2026-12-20', weight: 87, bmi: 27.5 }],
    };
    const deviceB = {
      ...INITIAL_STATE,
      dayLogs: {
        '2026-12-28': {
          date: '2026-12-28',
          completedTaskIds: ['t2'],
          waterLiters: 2.25,
          metroWalkFast: true,
          exerciseDone: false,
          bookDone: true,
          podcastDone: false,
          takenDoses: ['sup2:lunch'],
          changes: [],
        },
        '2026-12-29': {
          date: '2026-12-29',
          completedTaskIds: ['t3'],
          waterLiters: 1.0,
          metroWalkFast: null,
          exerciseDone: false,
          bookDone: false,
          podcastDone: true,
          takenDoses: [],
          changes: [],
        },
      },
      measurements: [{ id: 'm2', dateIso: '2026-12-28', weight: 86.2, bmi: 27.2 }],
    };

    const code = encodeSyncCode(deviceB);
    expect(code.startsWith('BARNAMEH1:')).toBe(true);
    const decoded = decodeSyncCode(code);
    const merged = mergeStates(deviceA, decoded);

    expect(merged.dayLogs['2026-12-28'].completedTaskIds).toEqual(['t1', 't2']);
    expect(merged.dayLogs['2026-12-28'].waterLiters).toBe(2.25);
    expect(merged.dayLogs['2026-12-28'].exerciseDone).toBe(true);
    expect(merged.dayLogs['2026-12-28'].bookDone).toBe(true);
    expect(merged.dayLogs['2026-12-29'].podcastDone).toBe(true);
    expect(merged.measurements).toHaveLength(2);
  });

  it('parses natural-language quick commands in both FA and EN offline', () => {
    const fa = parseQuickCommand('فردا ۲۱:۱۵ فوتبال بارسا', '2026-12-28');
    expect(fa).not.toBeNull();
    expect(fa?.dateIso).toBe('2026-12-29');
    expect(fa?.start).toBe('21:15');
    expect(fa?.end).toBe('23:15');
    expect(fa?.itemType).toBe('football');
    expect(fa?.mealsCompatible).toBe(true);

    const en = parseQuickCommand('tomorrow 19:00 gym 90m', '2026-12-28');
    expect(en).not.toBeNull();
    expect(en?.dateIso).toBe('2026-12-29');
    expect(en?.start).toBe('19:00');
    expect(en?.end).toBe('20:30');
    expect(en?.title).toBe('gym');
    expect(en?.mealsCompatible).toBe(false);
  });

  it('groups Relaxed mode into calm day phases, hides micro-filler, and keeps fixed events timed', () => {
    expect(phaseForMinute(7 * 60 + 30)).toBe('morning');
    expect(phaseForMinute(13 * 60 + 30)).toBe('afternoon');
    expect(phaseForMinute(19 * 60)).toBe('evening');
    expect(phaseForMinute(22 * 60 + 30)).toBe('night');
    expect(phaseForMinute(25 * 60)).toBe('night'); // 01:00 next morning stays in Night

    const sched = buildDaySchedule('2026-12-28', INITIAL_STATE);
    const groups = buildRelaxedGroups(sched.display);
    expect(groups.length).toBeGreaterThanOrEqual(3);
    const allBlocks = groups.flatMap((g) => g.blocks);
    // Micro-filler roles like commute/shower/wake are hidden in Relaxed mode
    expect(allBlocks.some((b) => b.role === 'commute' || b.role === 'shower')).toBe(false);
    // Core meaningful items remain visible without forcing clock badges
    const mealOrWalk = allBlocks.find((b) => b.role === 'walk' || b.role === 'breakfast');
    expect(mealOrWalk).toBeDefined();
    if (mealOrWalk) expect(shouldShowClockInRelaxed(mealOrWalk)).toBe(false);
  });
});
