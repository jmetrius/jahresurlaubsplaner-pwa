import type {
  PublicHoliday,
  SchoolHoliday,
  StateCode,
  StateHolidayData,
  StateInfo,
} from '../types';
import { addDays } from './dates';

export const STATE_INFOS: readonly StateInfo[] = [
  { code: 'DE-BW', name: 'Baden-Württemberg', shortName: 'BW' },
  { code: 'DE-BY', name: 'Bayern', shortName: 'BY' },
  { code: 'DE-BE', name: 'Berlin', shortName: 'BE' },
  { code: 'DE-BB', name: 'Brandenburg', shortName: 'BB' },
  { code: 'DE-HB', name: 'Bremen', shortName: 'HB' },
  { code: 'DE-HH', name: 'Hamburg', shortName: 'HH' },
  { code: 'DE-HE', name: 'Hessen', shortName: 'HE' },
  { code: 'DE-MV', name: 'Mecklenburg-Vorpommern', shortName: 'MV' },
  { code: 'DE-NI', name: 'Niedersachsen', shortName: 'NI' },
  { code: 'DE-NW', name: 'Nordrhein-Westfalen', shortName: 'NW' },
  { code: 'DE-RP', name: 'Rheinland-Pfalz', shortName: 'RP' },
  { code: 'DE-SL', name: 'Saarland', shortName: 'SL' },
  { code: 'DE-SN', name: 'Sachsen', shortName: 'SN' },
  { code: 'DE-ST', name: 'Sachsen-Anhalt', shortName: 'ST' },
  { code: 'DE-SH', name: 'Schleswig-Holstein', shortName: 'SH' },
  { code: 'DE-TH', name: 'Thüringen', shortName: 'TH' },
];

export const MAX_SCHOOL_STATES = 4;
export const SCHOOL_COLOR_SLOTS = ['amber', 'teal', 'violet', 'orange'] as const;
export type SchoolColorSlot = (typeof SCHOOL_COLOR_SLOTS)[number];

/**
 * Auswählbare Jahre: Vorjahr, aktuelles Jahr und die nächsten zwei Jahre.
 * Beispiel 2026 → [2025, 2026, 2027, 2028].
 */
export function getPlanningYears(currentYear: number = new Date().getFullYear()): number[] {
  return [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];
}

export function isStateCode(value: unknown): value is StateCode {
  return typeof value === 'string' && STATE_INFOS.some((state) => state.code === value);
}

export function getStateName(code: StateCode): string {
  return STATE_INFOS.find((state) => state.code === code)?.name ?? code;
}

export function getStateShortName(code: StateCode): string {
  return STATE_INFOS.find((state) => state.code === code)?.shortName ?? code;
}

export interface HolidayIndex {
  stateName: string;
  publicByDate: Map<string, string>;
  schoolByDate: Map<string, string[]>;
  publicByYear: Map<number, PublicHoliday[]>;
  schoolByYear: Map<number, SchoolHoliday[]>;
}

/** Ein ausgewähltes Ferien-Bundesland mit Farbslot und Datenindex. */
export interface SchoolRegion {
  code: StateCode;
  name: string;
  shortName: string;
  colorSlot: SchoolColorSlot;
  index: HolidayIndex;
}

export function createEmptyHolidayIndex(stateName: string): HolidayIndex {
  return createHolidayIndex({ name: stateName, publicHolidays: [], schoolHolidays: [] });
}

/** Baut Nachschlagewerke für ein Bundesland; auch für Tests mit synthetischen Daten nutzbar. */
export function createHolidayIndex(state: StateHolidayData): HolidayIndex {
  const publicByDate = new Map<string, string>();
  const schoolByDate = new Map<string, string[]>();
  const publicByYear = new Map<number, PublicHoliday[]>();
  const schoolByYear = new Map<number, SchoolHoliday[]>();

  for (const holiday of state.publicHolidays) {
    const existing = publicByDate.get(holiday.date);
    publicByDate.set(
      holiday.date,
      existing && existing !== holiday.name ? `${existing} / ${holiday.name}` : holiday.name,
    );

    const year = Number(holiday.date.slice(0, 4));
    const list = publicByYear.get(year) ?? [];
    list.push(holiday);
    publicByYear.set(year, list);
  }

  for (const period of state.schoolHolidays) {
    let cursor = period.start;
    let guard = 0;
    while (cursor <= period.end && guard < 400) {
      const names = schoolByDate.get(cursor) ?? [];
      if (!names.includes(period.name)) {
        names.push(period.name);
      }
      schoolByDate.set(cursor, names);
      cursor = addDays(cursor, 1);
      guard += 1;
    }

    const startYear = Number(period.start.slice(0, 4));
    const endYear = Number(period.end.slice(0, 4));
    for (let year = startYear; year <= endYear; year += 1) {
      const list = schoolByYear.get(year) ?? [];
      list.push(period);
      schoolByYear.set(year, list);
    }
  }

  for (const list of publicByYear.values()) {
    list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'de'));
  }
  for (const list of schoolByYear.values()) {
    list.sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        a.end.localeCompare(b.end) ||
        a.name.localeCompare(b.name, 'de'),
    );
  }

  return {
    stateName: state.name,
    publicByDate,
    schoolByDate,
    publicByYear,
    schoolByYear,
  };
}

export function getPublicHolidaysForYear(index: HolidayIndex, year: number): PublicHoliday[] {
  return index.publicByYear.get(year) ?? [];
}

export function getSchoolHolidaysForYear(index: HolidayIndex, year: number): SchoolHoliday[] {
  return index.schoolByYear.get(year) ?? [];
}
