import type { PublicHoliday, SchoolHoliday, StateCode } from '../types';
import { isValidIsoDate } from './dates';
import { isStateCode } from './holidays';

export const API_BASE = 'https://openholidaysapi.org';
export const HOLIDAY_CACHE_KEY = 'jahresurlaub-planer:holidays:v1';
export const HOLIDAY_CACHE_VERSION = 2;
const REQUEST_TIMEOUT_MS = 15_000;
/** Die API erlaubt höchstens 1095 Tage pro Anfrage → höchstens drei Kalenderjahre. */
export const MAX_API_YEAR_SPAN = 3;

export type HolidayEndpoint = 'PublicHolidays' | 'SchoolHolidays';

export interface FetchedPublicHolidays {
  publicHolidays: PublicHoliday[];
  fetchedAt: string;
}

export interface FetchedSchoolHolidays {
  schoolHolidays: SchoolHoliday[];
  fetchedAt: string;
}

/** Cache je Bundesland und Datenart; Feiertage werden nur für das Hauptland geladen. */
export interface CachedStateHolidays {
  public?: {
    publicHolidays: PublicHoliday[];
    fetchedAt: string;
  };
  school?: {
    schoolHolidays: SchoolHoliday[];
    fetchedAt: string;
  };
}

export type HolidayCache = Partial<Record<StateCode, CachedStateHolidays>>;

export interface FetchHolidayOptions {
  signal?: AbortSignal;
  years?: readonly number[];
  fetcher?: typeof fetch;
  now?: Date;
}

export function buildHolidayApiUrl(
  endpoint: HolidayEndpoint,
  stateCode: StateCode,
  years: readonly number[],
): string {
  const sorted = [...years].sort((a, b) => a - b);
  const validFrom = `${sorted[0] ?? new Date().getFullYear()}-01-01`;
  const validTo = `${sorted[sorted.length - 1] ?? new Date().getFullYear()}-12-31`;
  const params = new URLSearchParams({
    countryIsoCode: 'DE',
    languageIsoCode: 'DE',
    subdivisionCode: stateCode,
    validFrom,
    validTo,
  });
  return `${API_BASE}/${endpoint}?${params.toString()}`;
}

/**
 * Teilt Jahre in Fenster von höchstens drei aufeinanderfolgenden Kalenderjahren,
 * damit das API-Limit von 1095 Tagen pro Anfrage eingehalten wird.
 */
export function buildYearWindows(years: readonly number[]): number[][] {
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  const windows: number[][] = [];
  let current: number[] = [];

  for (const year of sorted) {
    const first = current[0];
    const last = current[current.length - 1];
    if (first === undefined || last === undefined) {
      current = [year];
    } else if (year === last + 1 && year - first + 1 <= MAX_API_YEAR_SPAN) {
      current.push(year);
    } else {
      windows.push(current);
      current = [year];
    }
  }
  if (current.length > 0) {
    windows.push(current);
  }
  return windows;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getGermanName(entry: unknown): string {
  if (!isRecord(entry) || !Array.isArray(entry.name)) {
    throw new Error('Eintrag ohne Namen');
  }
  const names = entry.name.filter(isRecord);
  const german = names.find(
    (item) => typeof item.language === 'string' && item.language.toUpperCase() === 'DE',
  );
  const name = german?.text ?? names[0]?.text;
  if (typeof name !== 'string' || name.trim() === '') {
    throw new Error('Eintrag ohne Namen');
  }
  return name.trim();
}

function sortPublicHolidays(holidays: PublicHoliday[]): PublicHoliday[] {
  return holidays.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'de'));
}

function sortSchoolHolidays(holidays: SchoolHoliday[]): SchoolHoliday[] {
  return holidays.sort(
    (a, b) =>
      a.start.localeCompare(b.start) ||
      a.end.localeCompare(b.end) ||
      a.name.localeCompare(b.name, 'de'),
  );
}

export function normalizePublicHolidays(entries: unknown): PublicHoliday[] {
  if (!Array.isArray(entries)) {
    throw new Error('Feiertagsdaten sind kein Array');
  }
  const seen = new Set<string>();
  const result: PublicHoliday[] = [];
  for (const entry of entries) {
    if (!isRecord(entry) || !isValidIsoDate(entry.startDate)) {
      throw new Error('Ungültiger Feiertagseintrag');
    }
    const name = getGermanName(entry);
    const key = `${entry.startDate}|${name}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ date: entry.startDate, name });
    }
  }
  return sortPublicHolidays(result);
}

export function normalizeSchoolHolidays(entries: unknown): SchoolHoliday[] {
  if (!Array.isArray(entries)) {
    throw new Error('Feriendaten sind kein Array');
  }
  const seen = new Set<string>();
  const result: SchoolHoliday[] = [];
  for (const entry of entries) {
    if (
      !isRecord(entry) ||
      !isValidIsoDate(entry.startDate) ||
      !isValidIsoDate(entry.endDate) ||
      entry.startDate > entry.endDate
    ) {
      throw new Error('Ungültiger Ferieneintrag');
    }
    const name = getGermanName(entry);
    const id =
      typeof entry.id === 'string' && entry.id !== ''
        ? entry.id
        : `${entry.startDate}|${entry.endDate}|${name}`;
    if (!seen.has(id)) {
      seen.add(id);
      result.push({ id, name, start: entry.startDate, end: entry.endDate });
    }
  }
  return sortSchoolHolidays(result);
}

/** Validiert bereits normalisierte Feiertage (z. B. aus dem lokalen Cache). */
export function normalizeCachedPublicHolidays(raw: unknown): PublicHoliday[] {
  if (!Array.isArray(raw)) {
    throw new Error('Feiertagsdaten im Cache fehlen');
  }
  const publicHolidays: PublicHoliday[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (
      !isRecord(item) ||
      !isValidIsoDate(item.date) ||
      typeof item.name !== 'string' ||
      item.name.trim() === ''
    ) {
      throw new Error('Ungültiger Feiertagseintrag im Cache');
    }
    const name = item.name.trim();
    const key = `${item.date}|${name}`;
    if (!seen.has(key)) {
      seen.add(key);
      publicHolidays.push({ date: item.date, name });
    }
  }
  if (publicHolidays.length === 0) {
    throw new Error('Leere Feiertagsliste im Cache');
  }
  return sortPublicHolidays(publicHolidays);
}

/** Validiert bereits normalisierte Schulferien (z. B. aus dem lokalen Cache). */
export function normalizeCachedSchoolHolidays(raw: unknown): SchoolHoliday[] {
  if (!Array.isArray(raw)) {
    throw new Error('Feriendaten im Cache fehlen');
  }
  const schoolHolidays: SchoolHoliday[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      item.id === '' ||
      typeof item.name !== 'string' ||
      item.name.trim() === '' ||
      !isValidIsoDate(item.start) ||
      !isValidIsoDate(item.end) ||
      item.start > item.end
    ) {
      throw new Error('Ungültiger Ferieneintrag im Cache');
    }
    if (!seen.has(item.id)) {
      seen.add(item.id);
      schoolHolidays.push({ id: item.id, name: item.name.trim(), start: item.start, end: item.end });
    }
  }
  if (schoolHolidays.length === 0) {
    throw new Error('Leere Ferienliste im Cache');
  }
  return sortSchoolHolidays(schoolHolidays);
}

async function fetchJson(url: string, fetcher: typeof fetch, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', forwardAbort, { once: true });
    }
  }
  try {
    const response = await fetcher(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

/**
 * Lädt die Feiertage eines Bundeslands für die übergebenen Jahre. Größere Zeiträume
 * werden automatisch in 3-Jahres-Fenster aufgeteilt (API-Limit 1095 Tage).
 */
export async function fetchPublicHolidaysForState(
  stateCode: StateCode,
  options: FetchHolidayOptions = {},
): Promise<FetchedPublicHolidays> {
  const { signal, years, fetcher = fetch, now = new Date() } = options;
  if (!years || years.length === 0) {
    throw new Error('Keine Jahre für den Feiertagsabruf angegeben');
  }
  const collected = new Map<string, PublicHoliday>();

  for (const windowYears of buildYearWindows(years)) {
    const raw = await fetchJson(
      buildHolidayApiUrl('PublicHolidays', stateCode, windowYears),
      fetcher,
      signal,
    );
    for (const holiday of normalizePublicHolidays(raw)) {
      collected.set(`${holiday.date}|${holiday.name}`, holiday);
    }
  }

  if (collected.size === 0) {
    throw new Error(`Keine Feiertagsdaten für ${stateCode} erhalten`);
  }

  return {
    publicHolidays: sortPublicHolidays([...collected.values()]),
    fetchedAt: now.toISOString().slice(0, 10),
  };
}

/**
 * Lädt die Schulferien eines Bundeslands für die übergebenen Jahre. Größere Zeiträume
 * werden automatisch in 3-Jahres-Fenster aufgeteilt (API-Limit 1095 Tage).
 */
export async function fetchSchoolHolidaysForState(
  stateCode: StateCode,
  options: FetchHolidayOptions = {},
): Promise<FetchedSchoolHolidays> {
  const { signal, years, fetcher = fetch, now = new Date() } = options;
  if (!years || years.length === 0) {
    throw new Error('Keine Jahre für den Ferienabruf angegeben');
  }
  const collected = new Map<string, SchoolHoliday>();

  for (const windowYears of buildYearWindows(years)) {
    const raw = await fetchJson(
      buildHolidayApiUrl('SchoolHolidays', stateCode, windowYears),
      fetcher,
      signal,
    );
    for (const period of normalizeSchoolHolidays(raw)) {
      collected.set(period.id, period);
    }
  }

  if (collected.size === 0) {
    throw new Error(`Keine Feriendaten für ${stateCode} erhalten`);
  }

  return {
    schoolHolidays: sortSchoolHolidays([...collected.values()]),
    fetchedAt: now.toISOString().slice(0, 10),
  };
}

function parseCurrentCache(states: Record<string, unknown>): HolidayCache {
  const cache: HolidayCache = {};
  for (const [code, entry] of Object.entries(states)) {
    if (!isStateCode(code) || !isRecord(entry)) {
      continue;
    }
    const cached: CachedStateHolidays = {};
    if (isRecord(entry.public) && isValidIsoDate(entry.public.fetchedAt)) {
      try {
        cached.public = {
          publicHolidays: normalizeCachedPublicHolidays(entry.public.publicHolidays),
          fetchedAt: entry.public.fetchedAt,
        };
      } catch {
        // Ungültigen Teil überspringen; er wird beim nächsten API-Abruf neu geladen.
      }
    }
    if (isRecord(entry.school) && isValidIsoDate(entry.school.fetchedAt)) {
      try {
        cached.school = {
          schoolHolidays: normalizeCachedSchoolHolidays(entry.school.schoolHolidays),
          fetchedAt: entry.school.fetchedAt,
        };
      } catch {
        // Ungültigen Teil überspringen; er wird beim nächsten API-Abruf neu geladen.
      }
    }
    if (cached.public || cached.school) {
      cache[code] = cached;
    }
  }
  return cache;
}

/** Migriert den alten Cache (Version 1: data mit beiden Listen + einem fetchedAt). */
function parseLegacyCache(states: Record<string, unknown>): HolidayCache {
  const cache: HolidayCache = {};
  for (const [code, entry] of Object.entries(states)) {
    if (!isStateCode(code) || !isRecord(entry) || !isRecord(entry.data) || !isValidIsoDate(entry.fetchedAt)) {
      continue;
    }
    const cached: CachedStateHolidays = {};
    try {
      cached.public = {
        publicHolidays: normalizeCachedPublicHolidays(entry.data.publicHolidays),
        fetchedAt: entry.fetchedAt,
      };
    } catch {
      // ignorieren
    }
    try {
      cached.school = {
        schoolHolidays: normalizeCachedSchoolHolidays(entry.data.schoolHolidays),
        fetchedAt: entry.fetchedAt,
      };
    } catch {
      // ignorieren
    }
    if (cached.public || cached.school) {
      cache[code] = cached;
    }
  }
  return cache;
}

export function loadHolidayCache(storage: Storage | null): HolidayCache {
  if (!storage) {
    return {};
  }
  let rawText: string | null;
  try {
    rawText = storage.getItem(HOLIDAY_CACHE_KEY);
  } catch {
    return {};
  }
  if (!rawText) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!isRecord(parsed) || !isRecord(parsed.states)) {
      return {};
    }
    if (parsed.version === HOLIDAY_CACHE_VERSION) {
      return parseCurrentCache(parsed.states);
    }
    if (parsed.version === 1) {
      return parseLegacyCache(parsed.states);
    }
    return {};
  } catch {
    return {};
  }
}

export function saveHolidayCache(storage: Storage | null, cache: HolidayCache): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(
      HOLIDAY_CACHE_KEY,
      JSON.stringify({
        version: HOLIDAY_CACHE_VERSION,
        savedAt: new Date().toISOString(),
        states: cache,
      }),
    );
    return true;
  } catch {
    return false;
  }
}
