import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppState } from '../types';
import { addDaysIso, getTodayIso, parseIsoDate } from './jalali';
import { buildDaySchedule } from './schedule';
import { supplementNamesForSlot } from './supplements';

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

/** Builds all upcoming local notifications for today & tomorrow from the active schedule. */
export function buildPlannedNotifications(state: AppState, now: Date = new Date()): PlannedNotification[] {
  if (state.settings.notificationsEnabled === false) return [];
  const today = getTodayIso();
  const dates = [today, addDaysIso(today, 1)];
  const list: PlannedNotification[] = [];
  let nextId = 1001;

  for (const iso of dates) {
    const sched = buildDaySchedule(iso, state);

    for (const b of sched.blocks) {
      if (b.role === 'snack1' || b.role === 'snack2') {
        list.push({
          id: nextId++,
          title: 'زمان میان‌وعده',
          body: b.title,
          at: dateAtMinutes(iso, b.start),
        });
      } else if (b.role === 'walk') {
        list.push({
          id: nextId++,
          title: 'وقت پیاده‌روی',
          body: b.title,
          at: dateAtMinutes(iso, b.start),
        });
      } else if (b.role === 'sleepRoutine') {
        list.push({
          id: nextId++,
          title: 'شروع روتین خواب',
          body: 'مسواک، نخ دندان و آماده کردن فردا',
          at: dateAtMinutes(iso, b.start),
        });
      } else if (b.category === 'football' && state.settings.enabledModules.football) {
        list.push({
          id: nextId++,
          title: '۱۵ دقیقه تا شروع بازی ⚽',
          body: b.title,
          at: dateAtMinutes(iso, b.start - 15),
        });
      }
    }

    // Water reminders (11:00, 15:30, 19:00)
    for (const [min, msg] of [
      [11 * 60, 'یادآور آب: بطری اول تا ناهار تمام شود 💧'],
      [15 * 60 + 30, 'یادآور آب: یک لیوان آب بنوش 💧'],
      [19 * 60, 'یادآور آب عصر 💧'],
    ] as const) {
      list.push({
        id: nextId++,
        title: 'هیدراته بمان',
        body: msg,
        at: dateAtMinutes(iso, min),
      });
    }

    // Supplements reminders per meal slot
    if (state.settings.enabledModules.supplements) {
      const slotTimes = [
        { slot: 'breakfast' as const, min: 7 * 60 + 50, label: 'صبحانه' },
        { slot: 'lunch' as const, min: 13 * 60 + 30, label: 'ناهار' },
        { slot: 'dinner' as const, min: 20 * 60 + 30, label: 'شام' },
      ];
      for (const st of slotTimes) {
        const names = supplementNamesForSlot(state, iso, st.slot);
        if (names.length > 0) {
          list.push({
            id: nextId++,
            title: `مکمل‌های ${st.label} 💊`,
            body: names.join('، '),
            at: dateAtMinutes(iso, st.min),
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

export async function sendTestNotification(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return 'اجازه نوتیفیکیشن داده نشد.';
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title: 'برنامه (Barnameh) ✅',
          body: 'یادآورهای محلی با موفقیت روی گوشی فعال هستند.',
          schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
        },
      ],
    });
    return 'نوتیفیکیشن تست تا ۳ ثانیه دیگر می‌آید!';
  }
  if ('Notification' in window) {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('برنامه (Barnameh) ✅', {
        body: 'یادآور تست در مرورگر با موفقیت ارسال شد.',
      });
      return 'نوتیفیکیشن تست در مرورگر ارسال شد!';
    }
  }
  return 'روی نسخه اندروید (APK) نوتیفیکیشن‌های دقیق پس‌زمینه فعال می‌شوند.';
}
