import type { KnownItemType } from '../types';
import { addDaysIso } from './jalali';
import { fmt, toDayMin } from './time';

export interface ParsedQuickCommand {
  dateIso: string;
  start: string; // HH:MM
  end: string; // HH:MM
  title: string;
  itemType: KnownItemType;
  mealsCompatible: boolean;
}

const PERSIAN_DIGIT_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

function toLatinDigits(s: string): string {
  return s.replace(/[۰-۹٠-٩]/g, (c) => PERSIAN_DIGIT_MAP[c] ?? c);
}

/**
 * Parses a natural-language single-line command (FA or EN) into a structured
 * ChangeModal add-item payload. Works 100% offline.
 *
 * Examples:
 * - "فردا ۲۱:۱۵ فوتبال"
 * - "امشب 20:30 فیلم 2h"
 * - "tomorrow 19:00 gym 90m"
 * - "21:30 مهمانی"
 */
export function parseQuickCommand(raw: string, baseDateIso: string): ParsedQuickCommand | null {
  const normalized = toLatinDigits(raw).trim();
  if (!normalized) return null;

  let text = normalized;
  let dateIso = baseDateIso;

  // 1. Date keywords (today / tomorrow / day after tomorrow)
  if (/پس‌فردا|پس فردا|day after tomorrow/i.test(text)) {
    dateIso = addDaysIso(baseDateIso, 2);
    text = text.replace(/پس‌فردا|پس فردا|day after tomorrow/gi, '');
  } else if (/فردا|tomorrow/i.test(text)) {
    dateIso = addDaysIso(baseDateIso, 1);
    text = text.replace(/فردا|tomorrow/gi, '');
  } else if (/امروز|امشب|today|tonight/i.test(text)) {
    text = text.replace(/امروز|امشب|today|tonight/gi, '');
  }

  // 2. Time extraction (HH:MM or ساعت HH)
  let start = '21:00';
  const hhmm = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (hhmm) {
    start = `${hhmm[1].padStart(2, '0')}:${hhmm[2]}`;
    text = text.replace(hhmm[0], '');
  } else {
    const hourOnly = text.match(/(?:ساعت|at)\s*([01]?\d|2[0-3])\b/i);
    if (hourOnly) {
      start = `${hourOnly[1].padStart(2, '0')}:00`;
      text = text.replace(hourOnly[0], '');
    } else {
      return null; // Require at least a time to avoid false triggers
    }
  }

  // 3. Optional duration (e.g. 90m, 2h, ۲ ساعت, ۴۵ دقیقه)
  let durationMins: number | null = null;
  const durH = text.match(/\b(\d(?:\.\d)?)\s*(?:h|hr|hrs|hour|hours|ساعت)\b/i);
  const durM = text.match(/\b(\d{2,3})\s*(?:m|min|mins|دقیقه)\b/i);
  if (durH) {
    durationMins = Math.round(parseFloat(durH[1]) * 60);
    text = text.replace(durH[0], '');
  } else if (durM) {
    durationMins = parseInt(durM[1], 10);
    text = text.replace(durM[0], '');
  }

  const title = text.replace(/\s+/g, ' ').trim();
  if (!title) return null;

  // 4. Smart category + defaults
  let itemType: KnownItemType = 'custom';
  let mealsCompatible = false;
  let defaultDuration = 90;

  if (/فوتبال|football|match|بارسا|barca|بازی/i.test(title)) {
    itemType = 'football';
    mealsCompatible = true;
    defaultDuration = 120;
  } else if (/فیلم|سریال|movie|cinema/i.test(title)) {
    itemType = 'movie';
    mealsCompatible = true;
    defaultDuration = 120;
  } else if (/گیم|بازی ویدیو|game|gaming/i.test(title)) {
    itemType = 'game';
    mealsCompatible = true;
    defaultDuration = 90;
  } else if (/مهمانی|دورهمی|بیرون|کافه|رستوران|party|dinner|cafe|hangout/i.test(title)) {
    itemType = 'outing';
    mealsCompatible = true;
    defaultDuration = 120;
  } else if (/جلسه|کار|meeting|call/i.test(title)) {
    itemType = 'custom';
    mealsCompatible = false;
    defaultDuration = 60;
  }

  const finalDur = Math.max(15, Math.min(8 * 60, durationMins ?? defaultDuration));
  const end = fmt(toDayMin(start) + finalDur);

  return {
    dateIso,
    start,
    end,
    title,
    itemType,
    mealsCompatible,
  };
}
