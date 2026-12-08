/**
 * Local calendar date utilities (timezone-safe YYYY-MM-DD operations)
 */

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysISO(iso: string, deltaDays: number): string {
  const dt = parseISODate(iso);
  dt.setDate(dt.getDate() + deltaDays);
  return toISODate(dt);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO);
  const to = parseISODate(toISO);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((to.getTime() - from.getTime()) / msPerDay);
}

export function formatShortDate(iso: string): string {
  const dt = parseISODate(iso);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDayLabel(iso: string, todayISO: string = getTodayISO()): string {
  const diff = diffDaysISO(todayISO, iso);
  const dt = parseISODate(iso);
  const weekday = dt.toLocaleDateString('en-US', { weekday: 'short' });
  const datePart = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (diff === 0) return `Today · ${datePart}`;
  if (diff === 1) return `Tomorrow · ${datePart}`;
  if (diff === -1) return `Yesterday · ${datePart}`;
  return `${weekday} · ${datePart}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = Math.round(wrapped % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTimeRange(startTime: string, endTime: string): string {
  return `${startTime} – ${endTime}`;
}

export function roundHours(hours: number): number {
  return Math.round(hours * 100) / 100;
}
