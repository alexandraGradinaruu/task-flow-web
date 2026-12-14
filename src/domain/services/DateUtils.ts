// MODEL LAYER – utilitare de date, fără dependențe externe.
// Datele circulă ca string ISO "YYYY-MM-DD" (ora locală), deci nu apar bug-uri de fus orar.

const pad = (n: number) => String(n).padStart(2, "0");

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return toISO(new Date());
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Prima zi a lunii, deplasată cu n luni. */
export function addMonths(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return toISO(d);
}

/** a - b, în zile calendaristice. */
export function diffDays(a: string, b: string): number {
  const [ya, ma, da] = a.split("-").map(Number) as [number, number, number];
  const [yb, mb, db] = b.split("-").map(Number) as [number, number, number];
  return Math.round((Date.UTC(ya, ma - 1, da) - Date.UTC(yb, mb - 1, db)) / 86_400_000);
}

/** Luni = prima zi a săptămânii. */
export function startOfWeek(iso: string): string {
  const dow = (fromISO(iso).getDay() + 6) % 7;
  return addDays(iso, -dow);
}

export function weekDays(iso: string): string[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/** Săptămânile (luni–duminică) care acoperă luna lui `iso`. */
export function monthGrid(iso: string): string[][] {
  const first = iso.slice(0, 8) + "01";
  const d = fromISO(first);
  const last = toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const weeks: string[][] = [];
  let cursor = startOfWeek(first);
  while (diffDays(cursor, last) <= 0) {
    weeks.push(weekDays(cursor));
    cursor = addDays(cursor, 7);
  }
  return weeks;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  return `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
}

/** 0 = Monday … 6 = Sunday. */
export function weekday(iso: string): number {
  return (fromISO(iso).getDay() + 6) % 7;
}

/** Day of the month, 1–31. */
export function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

/** Sunday of the week (Monday–Sunday) that contains `iso`. */
export function endOfWeek(iso: string): string {
  return addDays(startOfWeek(iso), 6);
}
