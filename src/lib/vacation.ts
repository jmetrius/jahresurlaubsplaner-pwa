import type { StateCode } from '../types';
import {
  MONTH_NAMES,
  getDayOfMonth,
  getMonthWeeks,
  getYear,
  isWeekend,
  isValidIsoDate,
  monthEndIso,
  monthStartIso,
  weekdayIndex,
} from './dates';
import type { HolidayIndex, SchoolColorSlot, SchoolRegion } from './holidays';

export interface SchoolHolidayMark {
  stateCode: StateCode;
  stateName: string;
  shortName: string;
  colorSlot: SchoolColorSlot;
  holidayName: string;
}

export interface DayInfo {
  iso: string;
  day: number;
  /** Montag = 0 … Sonntag = 6 */
  weekday: number;
  isWeekend: boolean;
  publicHoliday?: string;
  /** Schulferien-Markierungen aller ausgewählten Ferien-Bundesländer an diesem Tag. */
  schoolHolidays: SchoolHolidayMark[];
  isWorkingDay: boolean;
  isSelected: boolean;
}

export interface MonthPublicHoliday {
  date: string;
  name: string;
  day: number;
}

export interface MonthSchoolHoliday {
  stateCode: StateCode;
  stateName: string;
  shortName: string;
  colorSlot: SchoolColorSlot;
  id: string;
  name: string;
  start: string;
  end: string;
}

export interface MonthData {
  monthIndex: number;
  name: string;
  weeks: (DayInfo | null)[][];
  days: DayInfo[];
  publicHolidays: MonthPublicHoliday[];
  schoolHolidays: MonthSchoolHoliday[];
  selectedCount: number;
}

export interface VacationSummary {
  entitlement: number;
  used: number;
  remaining: number;
  overBy: number;
}

/** Arbeitstag nur nach Hauptbundesland (Feiertage) und Wochenende; Schulferien zählen nicht. */
export function isWorkingDay(iso: string, primaryIndex: HolidayIndex): boolean {
  return isValidIsoDate(iso) && !isWeekend(iso) && !primaryIndex.publicByDate.has(iso);
}

function getSchoolMarks(iso: string, schoolRegions: readonly SchoolRegion[]): SchoolHolidayMark[] {
  const marks: SchoolHolidayMark[] = [];
  for (const region of schoolRegions) {
    const names = region.index.schoolByDate.get(iso);
    if (!names) {
      continue;
    }
    for (const holidayName of names) {
      marks.push({
        stateCode: region.code,
        stateName: region.name,
        shortName: region.shortName,
        colorSlot: region.colorSlot,
        holidayName,
      });
    }
  }
  return marks;
}

export function getDayInfo(
  iso: string,
  primaryIndex: HolidayIndex,
  schoolRegions: readonly SchoolRegion[],
  selectedSet: ReadonlySet<string>,
): DayInfo {
  const weekend = isWeekend(iso);
  const publicHoliday = primaryIndex.publicByDate.get(iso);
  const workingDay = !weekend && publicHoliday === undefined;

  return {
    iso,
    day: getDayOfMonth(iso),
    weekday: weekdayIndex(iso),
    isWeekend: weekend,
    publicHoliday,
    schoolHolidays: getSchoolMarks(iso, schoolRegions),
    isWorkingDay: workingDay,
    isSelected: workingDay && selectedSet.has(iso),
  };
}

/** Entfernt doppelte, ungültige und nicht auswählbare Einträge und sortiert sie. */
export function sanitizeSelection(dates: readonly string[], primaryIndex: HolidayIndex): string[] {
  return [...new Set(dates)].filter((iso) => isWorkingDay(iso, primaryIndex)).sort();
}

export function sanitizeSelectionForYear(
  dates: readonly string[],
  year: number,
  primaryIndex: HolidayIndex,
): string[] {
  return sanitizeSelection(dates, primaryIndex).filter((iso) => getYear(iso) === year);
}

export function toggleSelectedDay(
  dates: readonly string[],
  iso: string,
  primaryIndex: HolidayIndex,
): string[] {
  if (!isWorkingDay(iso, primaryIndex)) {
    return [...dates];
  }
  const next = new Set(dates);
  if (next.has(iso)) {
    next.delete(iso);
  } else {
    next.add(iso);
  }
  return [...next].sort();
}

export function getVacationSummary(
  entitlement: number,
  selectedDates: readonly string[],
  primaryIndex: HolidayIndex,
): VacationSummary {
  const used = sanitizeSelection(selectedDates, primaryIndex).length;
  const remaining = entitlement - used;
  return {
    entitlement,
    used,
    remaining,
    overBy: Math.max(0, -remaining),
  };
}

export function buildYearCalendar(
  year: number,
  primaryIndex: HolidayIndex,
  schoolRegions: readonly SchoolRegion[],
  selectedDates: readonly string[],
): MonthData[] {
  const selectedSet = new Set(sanitizeSelection(selectedDates, primaryIndex));
  const yearHolidays = primaryIndex.publicByYear.get(year) ?? [];

  return MONTH_NAMES.map((name, monthIndex) => {
    const monthStart = monthStartIso(year, monthIndex);
    const monthEnd = monthEndIso(year, monthIndex);

    const weeks = getMonthWeeks(year, monthIndex).map((week) =>
      week.map((iso) => (iso ? getDayInfo(iso, primaryIndex, schoolRegions, selectedSet) : null)),
    );
    const days = weeks.flat().filter((day): day is DayInfo => day !== null);

    const publicHolidays = yearHolidays
      .filter((holiday) => holiday.date >= monthStart && holiday.date <= monthEnd)
      .map((holiday) => ({
        date: holiday.date,
        name: holiday.name,
        day: getDayOfMonth(holiday.date),
      }));

    const schoolHolidays: MonthSchoolHoliday[] = [];
    for (const region of schoolRegions) {
      for (const period of region.index.schoolByYear.get(year) ?? []) {
        if (period.start <= monthEnd && period.end >= monthStart) {
          schoolHolidays.push({
            stateCode: region.code,
            stateName: region.name,
            shortName: region.shortName,
            colorSlot: region.colorSlot,
            id: period.id,
            name: period.name,
            start: period.start,
            end: period.end,
          });
        }
      }
    }
    schoolHolidays.sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        a.end.localeCompare(b.end) ||
        a.stateName.localeCompare(b.stateName, 'de') ||
        a.name.localeCompare(b.name, 'de'),
    );

    return {
      monthIndex,
      name,
      weeks,
      days,
      publicHolidays,
      schoolHolidays,
      selectedCount: days.filter((day) => day.isSelected).length,
    };
  });
}
