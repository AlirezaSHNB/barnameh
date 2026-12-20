const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
}

/** Like toMin, but 00:00–04:59 is treated as "after midnight" of the same evening. */
export function toDayMin(hhmm: string): number {
  const m = toMin(hhmm);
  return m < 5 * 60 ? m + 1440 : m;
}

export function fmt(min: number): string {
  const n = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`;
}

export const round5 = (m: number) => Math.round(m / 5) * 5;
export const ceil5 = (m: number) => Math.ceil(m / 5) * 5;
export const round15 = (m: number) => Math.round(m / 15) * 15;

/** 8.75 -> "8:45" */
export function fmtHours(hours: number): string {
  const sign = hours < 0 ? '-' : '';
  const total = Math.round(Math.abs(hours) * 60);
  return `${sign}${Math.floor(total / 60)}:${pad2(total % 60)}`;
}

export function nowHHMM(): string {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
