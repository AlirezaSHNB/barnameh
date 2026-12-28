import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppState, Language, MealSlot } from '../types';
import { addDaysIso, getTodayIso, parseIsoDate, toPersianDigits } from './jalali';
import { buildDaySchedule } from './schedule';
import { supplementNamesForSlot } from './supplements';
import { getEffectiveDietPlan } from './template';
import { fmt } from './time';

export interface PlannedNotification {
  id: number;
  title: string;
  body: string;
  at: Date;
}

function dateAtMinutes(iso: string, minutesFromMidnight: number): Date {
  const { gy, gm, gd } = parseIsoDate(iso);
  const extraDays = Math.floor(minutesFromMidnight / 1440);
  const rem = ((minutesFromMidnight % 1440) + 1440) % 1440;
  const h = Math.floor(rem / 60);
  const m = rem % 60;
  return new Date(gy, gm - 1, gd + extraDays, h, m, 0, 0);
}

function fmtT(minutes: number, lang: Language): string {
  const s = fmt(minutes);
  return lang === 'en' ? s : toPersianDigits(s);
}

function findMealBlockStart(
  blocks: { role?: string; title: string; start: number }[],
  slot: MealSlot,
  isOffDay: boolean
): number {
  const match = blocks.find((b) => {
    if (slot === 'breakfast') return b.role === 'breakfast' || /صبحانه|breakfast/i.test(b.title);
    if (slot === 'lunch') return b.role === 'lunch' || /ناهار|lunch/i.test(b.title);
    return b.role === 'dinner' || /شام|dinner/i.test(b.title);
  });
  if (match) return match.start;
  if (slot === 'breakfast') return isOffDay ? 10 * 60 : 8 * 60;
  if (slot === 'lunch') return 13 * 60 + 30;
  return 20 * 60 + 30;
}

/** Builds all upcoming local notifications for today & tomorrow from the active schedule. */
export function buildPlannedNotifications(state: AppState, now: Date = new Date()): PlannedNotification[] {
  if (state.settings.notificationsEnabled === false) return [];
  const lang: Language = state.settings.language ?? 'fa';
  const isEn = lang === 'en';
  const today = getTodayIso();
  const dates = [today, addDaysIso(today, 1)];
  const list: PlannedNotification[] = [];
  let nextId = 1001;

  for (const iso of dates) {
    const sched = buildDaySchedule(iso, state);
    const isOffDay = sched.dayType !== 'workday';
    const mealSel = state.mealPlans[iso];
    const dietPlan = getEffectiveDietPlan(iso, state);

    for (const b of sched.blocks) {
      // 1. Snacks (only when diet module is active)
      if ((b.role === 'snack1' || b.role === 'snack2') && state.settings.enabledModules.diet) {
        const snackId = b.role === 'snack1' ? mealSel?.morningSnackId : mealSel?.eveningSnackId;
        const chosen = snackId ? dietPlan?.items.snack.find((x) => x.id === snackId) : undefined;
        const isEvening = b.role === 'snack2';

        list.push({
          id: nextId++,
          title: isEn
            ? isEvening
              ? 'Afternoon Snack Time 🍎'
              : 'Morning Snack Time 🍏'
            : isEvening
            ? 'وقت میان‌وعده عصر 🍎'
            : 'وقت میان‌وعده صبح 🍏',
          body: chosen
            ? isEn
              ? `${chosen.title} — ${isEvening ? 'fuel up before your evening walk.' : 'keep your energy steady.'}`
              : `${chosen.title} — ${isEvening ? 'انرژی قبل از پیاده‌روی عصر فراموش نشود.' : 'برای حفظ انرژی تا ناهار.'}`
            : isEn
            ? isEvening
              ? 'Have a light snack now so you do not walk on an empty stomach.'
              : 'Time for a quick healthy snack to stay focused.'
            : isEvening
            ? 'یک میان‌وعده سبک بخور تا ناشتا پیاده‌روی نکنی.'
            : 'یک میان‌وعده سبک برای حفظ تمرکز و انرژی تا ناهار.',
          at: dateAtMinutes(iso, b.start),
        });
      }
      // 2. Daily Walk / Movement
      else if (b.role === 'walk') {
        const mins = b.duration > 0 ? b.duration : 20;
        list.push({
          id: nextId++,
          title: isEn ? 'Time to Move 🚶' : 'وقت پیاده‌روی و تحرک 🚶',
          body: isEn
            ? `${b.title} (${mins} min) — step outside, clear your mind, and keep your streak alive.`
            : `${b.title} (${toPersianDigits(mins)} دقیقه) — هوای تازه بگیر و زنجیره سلامتت را حفظ کن.`,
          at: dateAtMinutes(iso, b.start),
        });
      }
      // 3. Sleep Wind-Down Routine
      else if (b.role === 'sleepRoutine') {
        list.push({
          id: nextId++,
          title: isEn ? 'Wind Down for Sleep 🌙' : 'زمان آرامش و آماده شدن برای خواب 🌙',
          body:
            b.subtitle?.trim() ||
            (isEn
              ? 'Put screens away, brush up, and prep for tomorrow for a deeper sleep.'
              : 'نور را کم کن، مسواک بزن و وسایل فردا را آماده کن تا خواب عمیق‌تری داشته باشی.'),
          at: dateAtMinutes(iso, b.start),
        });
      }
      // 4. Football Match (15 min before kickoff)
      else if (b.category === 'football' && state.settings.enabledModules.football) {
        const kickoff = fmtT(b.start, lang);
        list.push({
          id: nextId++,
          title: isEn ? 'Kickoff in 15 Minutes ⚽' : '۱۵ دقیقه تا شروع بازی ⚽',
          body: isEn
            ? `${b.title} starts at ${kickoff}. Grab your snack and settle in!`
            : `${b.title} ساعت ${kickoff} شروع می‌شود. میان‌وعده‌ات را آماده کن!`,
          at: dateAtMinutes(iso, b.start - 15),
        });
      }
      // 5. User-added Custom Events (10 min before)
      else if (b.category === 'custom') {
        const startStr = fmtT(b.start, lang);
        list.push({
          id: nextId++,
          title: isEn ? `Coming Up in 10 Min: ${b.title}` : `۱۰ دقیقه دیگر: ${b.title}`,
          body: isEn
            ? `Scheduled at ${startStr} in your plan today.`
            : `ساعت ${startStr} در برنامه امروزت ثبت شده است.`,
          at: dateAtMinutes(iso, b.start - 10),
        });
      }
    }

    // 6. Hydration Reminders (spaced naturally for workday vs off-day)
    const waterSlots: [number, string, string][] = isOffDay
      ? [
          [
            11 * 60 + 30,
            isEn ? 'Morning Hydration 💧' : 'یک لیوان آب صبحگاهی 💧',
            isEn ? 'Start your off-day hydrated with a full glass of water.' : 'روز تعطیلت را با یک لیوان آب خنک و باانرژی پیش ببر.',
          ],
          [
            16 * 60,
            isEn ? 'Afternoon Water Check 💧' : 'یادآور آب عصر 💧',
            isEn ? 'Halfway through the day — take a quick hydration break.' : 'وسط روز است؛ یک لیوان آب بنوش تا بدنت سرحال بماند.',
          ],
          [
            19 * 60 + 30,
            isEn ? 'Evening Water Goal 💧' : 'تکمیل آب امروز 💧',
            isEn ? 'Finish up your daily water target before dinner.' : 'قبل از شام یک لیوان دیگر بنوش تا هدف آب امروز تکمیل شود.',
          ],
        ]
      : [
          [
            11 * 60,
            isEn ? 'Mid-Morning Water 💧' : 'یادآور آب قبل از ناهار 💧',
            isEn ? 'Pause for a full glass of water to stay sharp until lunch.' : 'یک لیوان آب بنوش تا تمرکز و انرژی‌ات تا ناهار بالا بماند.',
          ],
          [
            15 * 60 + 30,
            isEn ? 'Afternoon Refresh 💧' : 'تجدید انرژی با آب 💧',
            isEn ? 'Beat the afternoon slump — drink a glass of water now.' : 'برای رفع خستگی بعدازظهر الان یک لیوان آب بنوش.',
          ],
          [
            19 * 60,
            isEn ? 'Evening Hydration 💧' : 'یادآور آب عصر 💧',
            isEn ? 'Top up your daily water goal before winding down.' : 'یک لیوان آب بنوش تا هدف هیدراته ماندن امروزت کامل شود.',
          ],
        ];

    for (const [min, title, body] of waterSlots) {
      list.push({
        id: nextId++,
        title,
        body,
        at: dateAtMinutes(iso, min),
      });
    }

    // 7. Supplement Reminders — anchored to actual meal times in today's schedule
    if (state.settings.enabledModules.supplements) {
      const slots: { slot: MealSlot; fa: string; en: string }[] = [
        { slot: 'breakfast', fa: 'صبحانه', en: 'Breakfast' },
        { slot: 'lunch', fa: 'ناهار', en: 'Lunch' },
        { slot: 'dinner', fa: 'شام', en: 'Dinner' },
      ];
      for (const st of slots) {
        const names = supplementNamesForSlot(state, iso, st.slot);
        if (names.length > 0) {
          const mealStart = findMealBlockStart(sched.blocks, st.slot, isOffDay);
          list.push({
            id: nextId++,
            title: isEn ? `${st.en} Supplements 💊` : `مکمل‌های همراه ${st.fa} 💊`,
            body: isEn
              ? `Remember to take: ${names.join(', ')}`
              : `یادت نرود مصرف کنی: ${names.join('، ')}`,
            at: dateAtMinutes(iso, mealStart),
          });
        }
      }
    }
  }

  return list.filter((n) => n.at.getTime() > now.getTime() + 30_000);
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export async function syncLocalNotifications(state: AppState): Promise<{ scheduled: number; native: boolean }> {
  if (!Capacitor.isNativePlatform()) {
    return { scheduled: 0, native: false };
  }
  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return { scheduled: 0, native: true };
    }
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
    const planned = buildPlannedNotifications(state);
    if (planned.length === 0) return { scheduled: 0, native: true };

    await LocalNotifications.schedule({
      notifications: planned.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        schedule: { at: p.at, allowWhileIdle: true },
        sound: undefined,
      })),
    });
    return { scheduled: planned.length, native: true };
  } catch {
    return { scheduled: 0, native: true };
  }
}

export async function sendTestNotification(lang: Language = 'fa'): Promise<string> {
  const isEn = lang === 'en';
  const title = isEn ? 'Barnameh Reminder ✅' : 'یادآور Barnameh ✅';
  const body = isEn
    ? 'Local reminders are active and ready to keep your routine on track.'
    : 'یادآورهای محلی فعال هستند و طبق برنامه روزانه‌ات به تو خبر می‌دهند.';

  if (Capacitor.isNativePlatform()) {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return isEn ? 'Notification permission was denied.' : 'اجازه نوتیفیکیشن داده نشد.';
    }
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title,
          body,
          schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
        },
      ],
    });
    return isEn ? 'Test notification will arrive in 3 seconds!' : 'نوتیفیکیشن تست تا ۳ ثانیه دیگر می‌آید!';
  }
  if ('Notification' in window) {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification(title, { body });
      return isEn ? 'Test notification sent in your browser!' : 'نوتیفیکیشن تست در مرورگر ارسال شد!';
    }
  }
  return isEn
    ? 'Exact background notifications work automatically on the Android APK.'
    : 'روی نسخه اندروید (APK) نوتیفیکیشن‌های دقیق پس‌زمینه فعال می‌شوند.';
}
