import type { AppState, StateCode } from '../types';
import { isValidIsoDate } from './dates';
import { MAX_SCHOOL_STATES, isStateCode } from './holidays';

/** Aktueller Schlüssel (Version 2: Hauptbundesland + mehrere Ferien-Bundesländer). */
export const STORAGE_KEY = 'jahresurlaub-planer:v2';
/** Alter Schlüssel (Version 1: nur ein Bundesland), wird einmalig migriert. */
export const LEGACY_STORAGE_KEY = 'jahresurlaub-planer:v1';
export const STORAGE_VERSION = 2 as const;
export const DEFAULT_ENTITLEMENT = 30;
export const MIN_ENTITLEMENT = 0;
export const MAX_ENTITLEMENT = 366;

export interface LoadResult {
  state: AppState;
  storageAvailable: boolean;
  warning?: string;
}

export function clampEntitlement(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_ENTITLEMENT;
  }
  return Math.min(MAX_ENTITLEMENT, Math.max(MIN_ENTITLEMENT, Math.round(value)));
}

export function getDefaultYear(currentYear: number, supportedYears: readonly number[]): number {
  if (supportedYears.includes(currentYear)) {
    return currentYear;
  }
  return (
    supportedYears.find((year) => year >= currentYear) ??
    supportedYears[supportedYears.length - 1] ??
    currentYear
  );
}

export function createDefaultState(currentYear: number, supportedYears: readonly number[]): AppState {
  return {
    version: STORAGE_VERSION,
    primaryState: null,
    schoolStates: [],
    selectedYear: getDefaultYear(currentYear, supportedYears),
    entitlementByYear: {},
    selectedDaysByYear: {},
  };
}

export function getBrowserStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSelectedYear(
  raw: Record<string, unknown>,
  currentYear: number,
  supportedYears: readonly number[],
): number {
  return typeof raw.selectedYear === 'number' && supportedYears.includes(raw.selectedYear)
    ? raw.selectedYear
    : getDefaultYear(currentYear, supportedYears);
}

function parseEntitlements(
  raw: Record<string, unknown>,
  supportedYears: readonly number[],
): Record<string, number> {
  const entitlementByYear: Record<string, number> = {};
  if (isRecord(raw.entitlementByYear)) {
    for (const [key, value] of Object.entries(raw.entitlementByYear)) {
      const year = Number(key);
      if (
        supportedYears.includes(year) &&
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= MIN_ENTITLEMENT &&
        value <= MAX_ENTITLEMENT
      ) {
        entitlementByYear[String(year)] = value;
      }
    }
  }
  return entitlementByYear;
}

function parseSelectedDays(
  raw: Record<string, unknown>,
  supportedYears: readonly number[],
): Record<string, string[]> {
  const selectedDaysByYear: Record<string, string[]> = {};
  if (isRecord(raw.selectedDaysByYear)) {
    for (const [key, value] of Object.entries(raw.selectedDaysByYear)) {
      const year = Number(key);
      if (!supportedYears.includes(year) || !Array.isArray(value)) {
        continue;
      }
      const dates = value.filter((item): item is string => isValidIsoDate(item)).sort();
      const uniqueDates = [...new Set(dates)];
      if (uniqueDates.length > 0) {
        selectedDaysByYear[String(year)] = uniqueDates;
      }
    }
  }
  return selectedDaysByYear;
}

/** Bereinigt die Ferien-Bundesländer: gültig, eindeutig, höchstens vier. */
export function normalizeSchoolStates(value: unknown, primaryState: StateCode | null): StateCode[] {
  if (!primaryState || !Array.isArray(value)) {
    return [];
  }
  const result: StateCode[] = [];
  for (const item of value) {
    if (isStateCode(item) && !result.includes(item)) {
      result.push(item);
      if (result.length >= MAX_SCHOOL_STATES) {
        break;
      }
    }
  }
  return result;
}

function parseCurrentState(
  raw: unknown,
  currentYear: number,
  supportedYears: readonly number[],
): AppState | null {
  if (!isRecord(raw) || raw.version !== STORAGE_VERSION) {
    return null;
  }
  const primaryState = isStateCode(raw.primaryState) ? raw.primaryState : null;
  return {
    version: STORAGE_VERSION,
    primaryState,
    schoolStates: normalizeSchoolStates(raw.schoolStates, primaryState),
    selectedYear: parseSelectedYear(raw, currentYear, supportedYears),
    entitlementByYear: parseEntitlements(raw, supportedYears),
    selectedDaysByYear: parseSelectedDays(raw, supportedYears),
  };
}

/** Version 1 hatte nur `stateCode`; dieser wird Haupt- und erstes Ferien-Bundesland. */
function parseLegacyState(
  raw: unknown,
  currentYear: number,
  supportedYears: readonly number[],
): AppState | null {
  if (!isRecord(raw) || raw.version !== 1) {
    return null;
  }
  const primaryState = isStateCode(raw.stateCode) ? raw.stateCode : null;
  return {
    version: STORAGE_VERSION,
    primaryState,
    schoolStates: primaryState ? [primaryState] : [],
    selectedYear: parseSelectedYear(raw, currentYear, supportedYears),
    entitlementByYear: parseEntitlements(raw, supportedYears),
    selectedDaysByYear: parseSelectedDays(raw, supportedYears),
  };
}

const STORAGE_UNAVAILABLE_WARNING =
  'Der Browser-Speicher ist nicht verfügbar. Deine Planung bleibt nur für diese Sitzung erhalten.';
const INVALID_STORAGE_WARNING =
  'Die gespeicherte Planung konnte nicht gelesen werden. Es wurde eine neue Planung begonnen.';

export function loadState(
  storage: Storage | null,
  currentYear: number,
  supportedYears: readonly number[],
): LoadResult {
  const fallback = (): LoadResult => ({
    state: createDefaultState(currentYear, supportedYears),
    storageAvailable: true,
    warning: INVALID_STORAGE_WARNING,
  });

  if (!storage) {
    return {
      state: createDefaultState(currentYear, supportedYears),
      storageAvailable: false,
      warning: STORAGE_UNAVAILABLE_WARNING,
    };
  }

  let rawText: string | null;
  let legacy = false;
  try {
    rawText = storage.getItem(STORAGE_KEY);
    if (rawText === null) {
      rawText = storage.getItem(LEGACY_STORAGE_KEY);
      legacy = rawText !== null;
    }
  } catch {
    return {
      state: createDefaultState(currentYear, supportedYears),
      storageAvailable: false,
      warning: STORAGE_UNAVAILABLE_WARNING,
    };
  }

  if (rawText === null) {
    return {
      state: createDefaultState(currentYear, supportedYears),
      storageAvailable: true,
    };
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    const state = legacy
      ? parseLegacyState(parsed, currentYear, supportedYears)
      : parseCurrentState(parsed, currentYear, supportedYears);
    if (!state) {
      return fallback();
    }
    return { state, storageAvailable: true };
  } catch {
    return fallback();
  }
}

export function saveState(storage: Storage | null, state: AppState): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    try {
      storage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Altschlüssel konnte nicht entfernt werden; die neue Planung ist trotzdem gespeichert.
    }
    return true;
  } catch {
    return false;
  }
}
