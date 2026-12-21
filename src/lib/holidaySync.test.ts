import { describe, expect, it, vi } from 'vitest';
import type { HolidayCache } from './holidaySync';
import {
  HOLIDAY_CACHE_KEY,
  buildHolidayApiUrl,
  buildYearWindows,
  fetchPublicHolidaysForState,
  fetchSchoolHolidaysForState,
  loadHolidayCache,
  normalizeCachedPublicHolidays,
  normalizeCachedSchoolHolidays,
  normalizePublicHolidays,
  normalizeSchoolHolidays,
  saveHolidayCache,
} from './holidaySync';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

function getRequestedYears(url: string): number[] {
  const params = new URL(url).searchParams;
  const from = Number((params.get('validFrom') ?? '').slice(0, 4));
  const to = Number((params.get('validTo') ?? '').slice(0, 4));
  const years: number[] = [];
  for (let year = from; year <= to; year += 1) {
    years.push(year);
  }
  return years;
}

interface FetcherOverrides {
  publicPayload?: (years: number[]) => unknown;
  schoolPayload?: (years: number[]) => unknown;
  status?: number;
}

function makeFetcher(overrides: FetcherOverrides = {}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const years = getRequestedYears(url);
    const isPublic = url.includes('/PublicHolidays?');
    const payload = isPublic
      ? (overrides.publicPayload?.(years) ??
        years.map((year) => ({
          id: `p-${year}`,
          startDate: `${year}-01-01`,
          endDate: `${year}-01-01`,
          name: [
            { language: 'EN', text: 'New Year' },
            { language: 'DE', text: 'Neujahr' },
          ],
        })))
      : (overrides.schoolPayload?.(years) ??
        years.map((year) => ({
          id: `s-${year}`,
          startDate: `${year}-07-01`,
          endDate: `${year}-08-15`,
          name: [{ language: 'DE', text: 'Sommerferien' }],
        })));
    return new Response(JSON.stringify(payload), {
      status: overrides.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('Automatische Feiertags- und Ferien-Aktualisierung', () => {
  it('baut die API-URL mit Bundesland und Zeitraum', () => {
    const url = new URL(buildHolidayApiUrl('SchoolHolidays', 'DE-BY', [2026, 2027, 2028]));
    expect(url.origin + url.pathname).toBe('https://openholidaysapi.org/SchoolHolidays');
    expect(url.searchParams.get('countryIsoCode')).toBe('DE');
    expect(url.searchParams.get('languageIsoCode')).toBe('DE');
    expect(url.searchParams.get('subdivisionCode')).toBe('DE-BY');
    expect(url.searchParams.get('validFrom')).toBe('2026-01-01');
    expect(url.searchParams.get('validTo')).toBe('2028-12-31');
  });

  it('teilt Jahre in API-Fenster von höchstens drei Kalenderjahren', () => {
    expect(buildYearWindows([2026, 2027, 2028])).toEqual([[2026, 2027, 2028]]);
    expect(buildYearWindows([2025, 2026, 2027, 2028])).toEqual([
      [2025, 2026, 2027],
      [2028],
    ]);
    expect(buildYearWindows([2026, 2027, 2028, 2029])).toEqual([
      [2026, 2027, 2028],
      [2029],
    ]);
    expect(buildYearWindows([2028, 2026, 2027, 2026])).toEqual([[2026, 2027, 2028]]);
    expect(buildYearWindows([2025, 2026, 2028])).toEqual([[2025, 2026], [2028]]);
    expect(buildYearWindows([])).toEqual([]);
  });

  it('lädt Feiertage eines Bundeslands über mehrere 3-Jahres-Fenster', async () => {
    const fetcher = makeFetcher();
    const result = await fetchPublicHolidaysForState('DE-NW', {
      years: [2025, 2026, 2027, 2028],
      fetcher: fetcher as unknown as typeof fetch,
      now: new Date(Date.UTC(2026, 11, 20, 10, 0, 0)),
    });

    expect(fetcher).toHaveBeenCalledTimes(2);
    const first = new URL(String(fetcher.mock.calls[0]?.[0]));
    const second = new URL(String(fetcher.mock.calls[1]?.[0]));
    expect(first.pathname).toBe('/PublicHolidays');
    expect(first.searchParams.get('validFrom')).toBe('2025-01-01');
    expect(first.searchParams.get('validTo')).toBe('2027-12-31');
    expect(second.searchParams.get('validFrom')).toBe('2028-01-01');
    expect(second.searchParams.get('validTo')).toBe('2028-12-31');
    expect(second.searchParams.get('subdivisionCode')).toBe('DE-NW');

    expect(result.fetchedAt).toBe('2026-12-20');
    expect(result.publicHolidays.map((holiday) => holiday.date.slice(0, 4))).toEqual([
      '2025',
      '2026',
      '2027',
      '2028',
    ]);
    expect(result.publicHolidays.every((holiday) => holiday.name === 'Neujahr')).toBe(true);
  });

  it('lädt Schulferien eines Ferien-Bundeslands über mehrere 3-Jahres-Fenster', async () => {
    const fetcher = makeFetcher();
    const result = await fetchSchoolHolidaysForState('DE-BY', {
      years: [2025, 2026, 2027, 2028],
      fetcher: fetcher as unknown as typeof fetch,
      now: new Date(Date.UTC(2026, 11, 20, 10, 0, 0)),
    });

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(new URL(String(fetcher.mock.calls[0]?.[0])).pathname).toBe('/SchoolHolidays');
    expect(new URL(String(fetcher.mock.calls[0]?.[0])).searchParams.get('validTo')).toBe('2027-12-31');
    expect(new URL(String(fetcher.mock.calls[1]?.[0])).searchParams.get('validFrom')).toBe('2028-01-01');
    expect(result.fetchedAt).toBe('2026-12-20');
    expect(result.schoolHolidays.map((period) => period.start.slice(0, 4))).toEqual([
      '2025',
      '2026',
      '2027',
      '2028',
    ]);
  });

  it('entfernt Duplikate, die in zwei Fenstern oder in der API-Antwort doppelt vorkommen', async () => {
    const fetcher = makeFetcher({
      publicPayload: () => [
        { startDate: '2025-05-01', name: [{ language: 'DE', text: 'Tag der Arbeit' }] },
        { startDate: '2025-05-01', name: [{ language: 'DE', text: 'Tag der Arbeit' }] },
      ],
      schoolPayload: () => [
        {
          id: 'same-id',
          startDate: '2025-07-01',
          endDate: '2025-08-15',
          name: [{ language: 'DE', text: 'Sommerferien' }],
        },
      ],
    });

    const pub = await fetchPublicHolidaysForState('DE-BE', {
      years: [2025, 2026, 2027, 2028],
      fetcher: fetcher as unknown as typeof fetch,
    });
    const school = await fetchSchoolHolidaysForState('DE-BE', {
      years: [2025, 2026, 2027, 2028],
      fetcher: fetcher as unknown as typeof fetch,
    });
    expect(pub.publicHolidays).toEqual([{ date: '2025-05-01', name: 'Tag der Arbeit' }]);
    expect(school.schoolHolidays).toEqual([
      { id: 'same-id', name: 'Sommerferien', start: '2025-07-01', end: '2025-08-15' },
    ]);
  });

  it('lehnt fehlende Jahre, HTTP-Fehler, ungültige und leere Antworten ab', async () => {
    const fetcher = makeFetcher();
    await expect(
      fetchPublicHolidaysForState('DE-BE', { fetcher: fetcher as unknown as typeof fetch }),
    ).rejects.toThrow(/Keine Jahre/);
    await expect(
      fetchSchoolHolidaysForState('DE-BE', {
        years: [2025, 2026],
        fetcher: makeFetcher({ status: 503 }) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/HTTP 503/);

    await expect(
      fetchPublicHolidaysForState('DE-BE', {
        years: [2025, 2026, 2027, 2028],
        fetcher: makeFetcher({ publicPayload: () => [{ startDate: 'kaputt' }] }) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/Ungültiger Feiertagseintrag/);

    await expect(
      fetchSchoolHolidaysForState('DE-BE', {
        years: [2025, 2026],
        fetcher: makeFetcher({
          schoolPayload: () => [
            {
              id: 'x',
              startDate: '2026-08-15',
              endDate: '2026-07-01',
              name: [{ language: 'DE', text: 'Falsch' }],
            },
          ],
        }) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/Ungültiger Ferieneintrag/);

    await expect(
      fetchPublicHolidaysForState('DE-BE', {
        years: [2025, 2026],
        fetcher: makeFetcher({ publicPayload: () => [] }) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/Keine Feiertagsdaten/);
    await expect(
      fetchSchoolHolidaysForState('DE-BE', {
        years: [2025, 2026],
        fetcher: makeFetcher({ schoolPayload: () => [] }) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/Keine Feriendaten/);
  });

  it('validiert und normalisiert Rohdaten der API', () => {
    expect(
      normalizePublicHolidays([
        { startDate: '2026-05-01', name: [{ language: 'DE', text: ' Tag der Arbeit ' }] },
        { startDate: '2026-05-01', name: [{ language: 'DE', text: 'Tag der Arbeit' }] },
      ]),
    ).toEqual([{ date: '2026-05-01', name: 'Tag der Arbeit' }]);

    expect(
      normalizeSchoolHolidays([
        {
          id: 'a',
          startDate: '2026-07-01',
          endDate: '2026-08-15',
          name: [{ language: 'DE', text: 'Sommerferien' }],
        },
      ]),
    ).toEqual([{ id: 'a', name: 'Sommerferien', start: '2026-07-01', end: '2026-08-15' }]);

    expect(() => normalizePublicHolidays('kein Array')).toThrow();
    expect(() =>
      normalizeSchoolHolidays([
        {
          id: 'b',
          startDate: '2026-08-15',
          endDate: '2026-07-01',
          name: [{ language: 'DE', text: 'Falsch' }],
        },
      ]),
    ).toThrow(/Ungültiger Ferieneintrag/);
    expect(() => normalizePublicHolidays([])).not.toThrow();
  });

  it('validiert bereits normalisierte Cache-Listen', () => {
    expect(
      normalizeCachedPublicHolidays([
        { date: '2026-05-01', name: 'Tag der Arbeit' },
        { date: '2026-05-01', name: 'Tag der Arbeit' },
      ]),
    ).toEqual([{ date: '2026-05-01', name: 'Tag der Arbeit' }]);
    expect(() => normalizeCachedPublicHolidays([])).toThrow(/Leere Feiertagsliste/);
    expect(() => normalizeCachedPublicHolidays([{ date: 'kaputt', name: 'X' }])).toThrow();

    expect(
      normalizeCachedSchoolHolidays([
        { id: 'a', name: 'Sommerferien', start: '2026-07-01', end: '2026-08-15' },
        { id: 'a', name: 'Sommerferien', start: '2026-07-01', end: '2026-08-15' },
      ]),
    ).toEqual([{ id: 'a', name: 'Sommerferien', start: '2026-07-01', end: '2026-08-15' }]);
    expect(() => normalizeCachedSchoolHolidays([])).toThrow(/Leere Ferienliste/);
    expect(() =>
      normalizeCachedSchoolHolidays([
        { id: 'b', name: 'Falsch', start: '2026-08-15', end: '2026-07-01' },
      ]),
    ).toThrow(/Ungültiger Ferieneintrag/);
  });

  it('speichert den Cache v2 mit Teil-Einträgen und lädt ihn verlustfrei', () => {
    const storage = createMemoryStorage();
    const cache: HolidayCache = {
      'DE-BE': {
        public: {
          publicHolidays: [{ date: '2026-01-01', name: 'Neujahr' }],
          fetchedAt: '2026-12-20',
        },
        school: {
          schoolHolidays: [
            { id: 's1', name: 'Winterferien', start: '2026-02-02', end: '2026-02-07' },
          ],
          fetchedAt: '2026-12-19',
        },
      },
      'DE-BY': {
        school: {
          schoolHolidays: [
            { id: 's2', name: 'Sommerferien', start: '2026-08-03', end: '2026-09-14' },
          ],
          fetchedAt: '2026-12-18',
        },
      },
    };
    expect(saveHolidayCache(storage, cache)).toBe(true);
    expect(loadHolidayCache(storage)).toEqual(cache);
    expect(saveHolidayCache(null, cache)).toBe(false);
  });

  it('migriert den alten Cache v1 in das neue Format', () => {
    const legacy = {
      version: 1,
      savedAt: '2026-12-01T00:00:00.000Z',
      states: {
        'DE-NW': {
          fetchedAt: '2026-12-01',
          data: {
            name: 'Nordrhein-Westfalen',
            publicHolidays: [{ date: '2026-01-01', name: 'Neujahr' }],
            schoolHolidays: [
              { id: 's1', name: 'Sommerferien', start: '2026-07-20', end: '2026-09-01' },
            ],
          },
        },
        'DE-XX': {
          fetchedAt: '2026-12-01',
          data: { publicHolidays: [], schoolHolidays: [] },
        },
      },
    };
    const loaded = loadHolidayCache(
      createMemoryStorage({ [HOLIDAY_CACHE_KEY]: JSON.stringify(legacy) }),
    );
    expect(loaded).toEqual({
      'DE-NW': {
        public: { publicHolidays: [{ date: '2026-01-01', name: 'Neujahr' }], fetchedAt: '2026-12-01' },
        school: {
          schoolHolidays: [
            { id: 's1', name: 'Sommerferien', start: '2026-07-20', end: '2026-09-01' },
          ],
          fetchedAt: '2026-12-01',
        },
      },
    });
  });

  it('überspringt ungültige Cache-Einträge und -Teile', () => {
    expect(loadHolidayCache(createMemoryStorage({ [HOLIDAY_CACHE_KEY]: '{kaputt' }))).toEqual({});
    expect(loadHolidayCache(null)).toEqual({});

    const mixed = createMemoryStorage({
      [HOLIDAY_CACHE_KEY]: JSON.stringify({
        version: 2,
        states: {
          'DE-XX': {
            public: {
              publicHolidays: [{ date: '2026-01-01', name: 'Neujahr' }],
              fetchedAt: '2026-12-20',
            },
          },
          'DE-BE': {
            public: {
              publicHolidays: [{ date: '2026-01-01', name: 'Neujahr' }],
              fetchedAt: '2026-12-20',
            },
            school: { schoolHolidays: [], fetchedAt: '2026-12-20' },
          },
          'DE-BY': {
            public: { publicHolidays: [], fetchedAt: '2026-12-20' },
            school: { schoolHolidays: [], fetchedAt: 'kein Datum' },
          },
          'DE-HH': {
            public: { publicHolidays: [], fetchedAt: 'kein Datum' },
          },
        },
      }),
    });
    const loaded = loadHolidayCache(mixed);
    expect(Object.keys(loaded)).toEqual(['DE-BE']);
    expect(loaded['DE-BE']?.public?.fetchedAt).toBe('2026-12-20');
    expect(loaded['DE-BE']?.school).toBeUndefined();
  });
});
