import type { AppState, DayLog } from '../types';
import { INITIAL_STATE } from '../data/initialData';

const SYNC_PREFIX = 'BARNAMEH1:';
const DRIVE_FILE_NAME = 'barnameh-sync.json';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const CLIENT_ID_STORAGE_KEY = 'barnameh_google_client_id';

/** UTF-8 safe base64url encoding/decoding */
function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Encodes AppState into a portable zero-server Sync Code string. */
export function encodeSyncCode(state: AppState): string {
  return `${SYNC_PREFIX}${utf8ToBase64Url(JSON.stringify(state))}`;
}

/** Encodes a compact subset (settings + recent 14 days + weights) that always fits a crisp QR code. */
export function encodeCompactQrCode(state: AppState): string {
  const recentLogKeys = Object.keys(state.dayLogs).sort().slice(-14);
  const dayLogs: AppState['dayLogs'] = {};
  for (const k of recentLogKeys) dayLogs[k] = state.dayLogs[k];

  const recentWorkKeys = Object.keys(state.workLogs).sort().slice(-14);
  const workLogs: AppState['workLogs'] = {};
  for (const k of recentWorkKeys) workLogs[k] = state.workLogs[k];

  const compact: Partial<AppState> = {
    version: 2,
    settings: {
      ...state.settings,
      customTemplates: undefined,
    },
    dayLogs,
    workLogs,
    measurements: state.measurements.slice(-10),
    workScheduleRanges: (state.workScheduleRanges ?? []).slice(-5),
  };
  return `${SYNC_PREFIX}${utf8ToBase64Url(JSON.stringify(compact))}`;
}

/** Decodes a Sync Code or raw JSON string into a partial AppState. */
export function decodeSyncCode(raw: string): Partial<AppState> {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Sync code is empty.');
  let jsonStr = trimmed;
  if (trimmed.startsWith(SYNC_PREFIX)) {
    jsonStr = base64UrlToUtf8(trimmed.slice(SYNC_PREFIX.length));
  }
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid sync payload.');
  }
  return parsed as Partial<AppState>;
}

function unionStrings(a: string[] = [], b: string[] = []): string[] {
  return Array.from(new Set([...a, ...b]));
}

function mergeById<T extends { id: string }>(local: T[] = [], remote: T[] = []): T[] {
  const map = new Map<string, T>();
  for (const item of local) map.set(item.id, item);
  for (const item of remote) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

function mergeDayLog(a: DayLog | undefined, b: DayLog | undefined): DayLog {
  if (!a) return b!;
  if (!b) return a;
  return {
    ...a,
    ...b,
    completedTaskIds: unionStrings(a.completedTaskIds, b.completedTaskIds),
    takenDoses: unionStrings(a.takenDoses, b.takenDoses),
    doneHabits: unionStrings(a.doneHabits, b.doneHabits),
    waterLiters: Math.max(a.waterLiters ?? 0, b.waterLiters ?? 0),
    exerciseDone: Boolean(a.exerciseDone || b.exerciseDone),
    bookDone: Boolean(a.bookDone || b.bookDone),
    podcastDone: Boolean(a.podcastDone || b.podcastDone),
    changes: mergeById(a.changes, b.changes),
    params: { ...(a.params ?? {}), ...(b.params ?? {}) },
    mood: b.mood ?? a.mood,
    dailyNote: b.dailyNote ?? a.dailyNote,
  };
}

/**
 * Smart-merges two device states without losing logged days, meals, work hours,
 * weights, or football fixtures from either device.
 */
export function mergeStates(local: AppState, remoteRaw: Partial<AppState>): AppState {
  const remote: AppState = {
    ...INITIAL_STATE,
    ...remoteRaw,
    settings: {
      ...INITIAL_STATE.settings,
      ...(remoteRaw.settings ?? {}),
      enabledModules: {
        ...INITIAL_STATE.settings.enabledModules,
        ...(remoteRaw.settings?.enabledModules ?? {}),
      },
    },
  };

  // Merge dayLogs per ISO date
  const allLogDates = new Set([...Object.keys(local.dayLogs), ...Object.keys(remote.dayLogs)]);
  const dayLogs: AppState['dayLogs'] = {};
  for (const iso of allLogDates) {
    dayLogs[iso] = mergeDayLog(local.dayLogs[iso], remote.dayLogs[iso]);
  }

  // Merge workLogs, mealPlans, weeklyWorkPlans, closedCycles
  const workLogs = { ...local.workLogs, ...remote.workLogs };
  const mealPlans = { ...local.mealPlans, ...remote.mealPlans };
  const weeklyWorkPlans = { ...local.weeklyWorkPlans, ...remote.weeklyWorkPlans };
  const closedCycles = { ...local.closedCycles, ...remote.closedCycles };

  // Choose the newer active diet plan if both exist
  let dietPlan = local.dietPlan;
  if (!dietPlan && remote.dietPlan) {
    dietPlan = remote.dietPlan;
  } else if (dietPlan && remote.dietPlan) {
    dietPlan =
      (remote.dietPlan.updatedAt ?? '') >= (dietPlan.updatedAt ?? '')
        ? remote.dietPlan
        : dietPlan;
  }

  // Merge holidays by date
  const holMap = new Map(local.holidays.map((h) => [h.date, h]));
  for (const h of remote.holidays) {
    if (!holMap.has(h.date)) holMap.set(h.date, h);
  }

  // Merge measurements by dateIso
  const measMap = new Map(local.measurements.map((m) => [m.dateIso, m]));
  for (const m of remote.measurements) {
    if (!measMap.has(m.dateIso)) measMap.set(m.dateIso, m);
  }
  const measurements = Array.from(measMap.values()).sort((a, b) =>
    a.dateIso.localeCompare(b.dateIso)
  );

  return {
    ...local,
    version: 2,
    settings: {
      ...local.settings,
      ...remote.settings,
      onboarded: Boolean(local.settings.onboarded || remote.settings.onboarded),
      tourDone: Boolean(local.settings.tourDone || remote.settings.tourDone),
      enabledModules: {
        ...local.settings.enabledModules,
        ...remote.settings.enabledModules,
      },
    },
    dayLogs,
    workLogs,
    weeklyWorkPlans,
    workScheduleRanges: mergeById(local.workScheduleRanges, remote.workScheduleRanges),
    closedCycles,
    mealPlans,
    footballMatches: mergeById(local.footballMatches, remote.footballMatches).sort((a, b) =>
      a.date.localeCompare(b.date)
    ),
    holidays: Array.from(holMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    dietPlan,
    pendingDietPlan: remote.pendingDietPlan ?? local.pendingDietPlan,
    archivedDietPlans: mergeById(local.archivedDietPlans, remote.archivedDietPlans),
    supplements: mergeById(local.supplements, remote.supplements),
    foodShopping: mergeById(local.foodShopping, remote.foodShopping),
    nonFoodShopping: mergeById(local.nonFoodShopping, remote.nonFoodShopping),
    measurements,
  };
}

// ============================================================================
// Zero-Server Google Drive AppData Sync (client-side OAuth2, no backend needed)
// ============================================================================

export function getGoogleClientId(): string {
  const envId =
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_GOOGLE_CLIENT_ID ?? '';
  if (envId.trim()) return envId.trim();
  try {
    return localStorage.getItem(CLIENT_ID_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveGoogleClientId(id: string): void {
  try {
    if (id.trim()) localStorage.setItem(CLIENT_ID_STORAGE_KEY, id.trim());
    else localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
  } catch {
    // ignore
  }
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-gsi="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script')));
      return;
    }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.dataset.gsi = '1';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Failed to load Google Sign-In script (check internet connection)'));
    document.head.appendChild(s);
  });
}

export async function requestGoogleDriveToken(clientId: string): Promise<string> {
  if (!clientId.trim()) {
    throw new Error('Google OAuth Client ID is required.');
  }
  await loadGsiScript();
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) throw new Error('Google Identity Services unavailable.');

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId.trim(),
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google sign-in was cancelled.'));
        } else {
          resolve(resp.access_token);
        }
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

async function findDriveSyncFileId(token: string): Promise<string | null> {
  const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error(`Google Drive search failed (${res.status})`);
  const data = (await res.json()) as { files?: { id: string }[] };
  return data.files?.[0]?.id ?? null;
}

export async function driveSyncPull(token: string): Promise<Partial<AppState> | null> {
  const fileId = await findDriveSyncFileId(token);
  if (!fileId) return null;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error(`Google Drive download failed (${res.status})`);
  return (await res.json()) as Partial<AppState>;
}

export async function driveSyncPush(token: string, state: AppState): Promise<void> {
  const existingId = await findDriveSyncFileId(token);
  const metadata = existingId
    ? { name: DRIVE_FILE_NAME }
    : { name: DRIVE_FILE_NAME, parents: ['appDataFolder'] };

  const boundary = 'barnameh_sync_boundary';
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(state)}\r\n` +
    `--${boundary}--`;

  const url = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const res = await fetch(url, {
    method: existingId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) throw new Error(`Google Drive upload failed (${res.status})`);
}
