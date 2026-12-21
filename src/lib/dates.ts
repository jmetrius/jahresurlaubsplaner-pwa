export const MONTH_NAMES = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
] as const;

export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const;
export const WEEKDAY_LONG = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
] as const;

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Formatiert ein lokales Date-Objekt als ISO-Datum (YYYY-MM-DD). */
export function toIso(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Parst ein ISO-Datum als lokales Datum (00:00 Uhr Ortszeit).
 * Nicht `new Date("YYYY-MM-DD")` verwenden, da dieses als UTC interpretiert wird.
 */
export function fromIso(iso: string): Date {
  const match = ISO_DATE_PATTERN.exec(iso);
  if (!match) {
    return new Date(Number.NaN);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day);
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function addDays(iso: string, amount: number): string {
  const date = fromIso(iso);
  date.setDate(date.getDate() + amount);
  return toIso(date);
}

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/** Wochentag mit Montag = 0 … Sonntag = 6. */
export function weekdayIndex(iso: string): number {
  return (fromIso(iso).getDay() + 6) % 7;
}

export function isWeekend(iso: string): boolean {
  return weekdayIndex(iso) >= 5;
}

export function monthStartIso(year: number, monthIndex: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(monthIndex + 1)}-01`;
}

export function monthEndIso(year: number, monthIndex: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(monthIndex + 1)}-${pad2(daysInMonth(year, monthIndex))}`;
}

/** Kalenderwochen eines Monats, Montag zuerst; leere Plätze sind `null`. */
export function getMonthWeeks(year: number, monthIndex: number): (string | null)[][] {
  const firstWeekday = weekdayIndex(monthStartIso(year, monthIndex));
  const totalDays = daysInMonth(year, monthIndex);
  const cells: (string | null)[] = [];
  for (let i = 0; i < firstWeekday; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= totalDays; day += 1) {
    cells.push(`${String(year).padStart(4, '0')}-${pad2(monthIndex + 1)}-${pad2(day)}`);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }
  return weeks;
}

export function getYear(iso: string): number {
  return Number(iso.slice(0, 4));
}

export function getMonthIndex(iso: string): number {
  return Number(iso.slice(5, 7)) - 1;
}

export function getDayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

export function formatLongDate(iso: string): string {
  const date = fromIso(iso);
  return `${WEEKDAY_LONG[weekdayIndex(iso)]}, ${date.getDate()}. ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatNumericDate(iso: string): string {
  return `${pad2(getDayOfMonth(iso))}.${pad2(getMonthIndex(iso) + 1)}.${getYear(iso)}`;
}

export function formatDayMonth(iso: string): string {
  return `${pad2(getDayOfMonth(iso))}.${pad2(getMonthIndex(iso) + 1)}.`;
}

/** Kompakte Datumsangabe, z. B. „30.03. – 11.04.“ oder „23.12.2026 – 06.01.2027“. */
export function formatDateRangeCompact(start: string, end: string): string {
  if (start === end) {
    return formatDayMonth(start);
  }
  if (getYear(start) === getYear(end)) {
    return `${formatDayMonth(start)} – ${formatDayMonth(end)}${getYear(end)}`;
  }
  return `${formatNumericDate(start)} – ${formatNumericDate(end)}`;
}

/** Kompakte Schreibweise für Listen, z. B. „Mo, 04.05.“. */
export function formatShortWeekdayDate(iso: string): string {
  return `${WEEKDAY_SHORT[weekdayIndex(iso)]}, ${formatDayMonth(iso)}`;
}
