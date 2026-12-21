import { describe, expect, it } from 'vitest';
import type { AppState } from '../types';
import {
  DEFAULT_ENTITLEMENT,
  LEGACY_STORAGE_KEY,
  MAX_ENTITLEMENT,
  STORAGE_KEY,
  clampEntitlement,
  getDefaultYear,
  loadState,
  normalizeSchoolStates,
  saveState,
} from './storage';

const YEARS = [2026, 2027, 2028];

function createMemoryStorage(
  options: { initial?: Record<string, string>; failSet?: boolean; failGet?: boolean } = {},
): Storage {
  const data = new Map<string, string>(Object.entries(options.initial ?? {}));
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      if (options.failGet) {
        throw new Error('Storage nicht verfügbar');
      }
      return data.get(key) ?? null;
    },
    key(index: number) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      if (options.failSet) {
        throw new Error('Quota überschritten');
      }
      data.set(key, String(value));
    },
  };
}

describe('Speicherung', () => {
  it('wählt ein sinnvolles Standardjahr', () => {
    expect(getDefaultYear(2027, YEARS)).toBe(2027);
    expect(getDefaultYear(2025, YEARS)).toBe(2026);
    expect(getDefaultYear(2029, YEARS)).toBe(2028);
    expect(getDefaultYear(2030, [])).toBe(2030);
  });

  it('begrenzt den Urlaubsanspruch auf gültige Werte', () => {
    expect(clampEntitlement(-5)).toBe(0);
    expect(clampEntitlement(30)).toBe(30);
    expect(clampEntitlement(999)).toBe(MAX_ENTITLEMENT);
    expect(clampEntitlement(Number.NaN)).toBe(DEFAULT_ENTITLEMENT);
  });

  it('normalisiert die Ferien-Bundesländer auf gültige, eindeutige Einträge mit Maximum 4', () => {
    expect(normalizeSchoolStates(['DE-NW', 'DE-NW', 'DE-XX', 'DE-BY', 'DE-BW', 'DE-HH', 'DE-BE', 'DE-SN'], 'DE-NW')).toEqual([
      'DE-NW',
      'DE-BY',
      'DE-BW',
      'DE-HH',
    ]);
    expect(normalizeSchoolStates(['DE-BY'], null)).toEqual([]);
    expect(normalizeSchoolStates('keine Liste', 'DE-BY')).toEqual([]);
  });

  it('startet ohne Speicher mit Hinweis und sicheren Standardwerten', () => {
    const result = loadState(null, 2026, YEARS);
    expect(result.storageAvailable).toBe(false);
    expect(result.warning).toContain('nur für diese Sitzung');
    expect(result.state).toEqual({
      version: 2,
      primaryState: null,
      schoolStates: [],
      selectedYear: 2026,
      entitlementByYear: {},
      selectedDaysByYear: {},
    });
  });

  it('startet ohne gespeicherten Eintrag ohne Warnung', () => {
    const result = loadState(createMemoryStorage(), 2026, YEARS);
    expect(result.storageAvailable).toBe(true);
    expect(result.warning).toBeUndefined();
    expect(result.state.primaryState).toBeNull();
    expect(result.state.schoolStates).toEqual([]);
    expect(result.state.selectedYear).toBe(2026);
  });

  it('akzeptiert das Planungsfenster aus Vorjahr, aktuellem Jahr und den nächsten zwei Jahren', () => {
    const planningYears = [2025, 2026, 2027, 2028];
    const fresh = loadState(createMemoryStorage(), 2026, planningYears);
    expect(fresh.state.selectedYear).toBe(2026);

    const withPreviousYear = loadState(
      createMemoryStorage({
        initial: {
          [STORAGE_KEY]: JSON.stringify({
            version: 2,
            primaryState: 'DE-NW',
            schoolStates: ['DE-NW'],
            selectedYear: 2025,
            entitlementByYear: { 2025: 30 },
            selectedDaysByYear: { 2025: ['2025-05-02'] },
          }),
        },
      }),
      2026,
      planningYears,
    );
    expect(withPreviousYear.state.selectedYear).toBe(2025);
    expect(withPreviousYear.state.selectedDaysByYear['2025']).toEqual(['2025-05-02']);

    // Ein Jahr außerhalb des Fensters fällt auf das aktuelle Jahr zurück.
    const outside = loadState(
      createMemoryStorage({
        initial: {
          [STORAGE_KEY]: JSON.stringify({
            version: 2,
            primaryState: 'DE-NW',
            schoolStates: ['DE-NW'],
            selectedYear: 2029,
          }),
        },
      }),
      2026,
      planningYears,
    );
    expect(outside.state.selectedYear).toBe(2026);
  });

  it('speichert und lädt eine Planung mit mehreren Ferienländern verlustfrei', () => {
    const storage = createMemoryStorage({ initial: { [LEGACY_STORAGE_KEY]: '{}' } });
    const state: AppState = {
      version: 2,
      primaryState: 'DE-BY',
      schoolStates: ['DE-BY', 'DE-NW', 'DE-BW'],
      selectedYear: 2027,
      entitlementByYear: { 2026: 30, 2027: 28 },
      selectedDaysByYear: {
        2027: ['2027-05-03', '2027-05-04'],
      },
    };
    expect(saveState(storage, state)).toBe(true);
    expect(storage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    const loaded = loadState(storage, 2026, YEARS);
    expect(loaded.storageAvailable).toBe(true);
    expect(loaded.warning).toBeUndefined();
    expect(loaded.state).toEqual(state);
  });

  it('migriert eine bestehende Planung aus Version 1', () => {
    const legacy = {
      version: 1,
      stateCode: 'DE-NW',
      selectedYear: 2027,
      entitlementByYear: { 2027: 28 },
      selectedDaysByYear: { 2027: ['2027-05-03', '2027-05-04'] },
    };
    const storage = createMemoryStorage({
      initial: { [LEGACY_STORAGE_KEY]: JSON.stringify(legacy) },
    });
    const loaded = loadState(storage, 2026, YEARS);
    expect(loaded.warning).toBeUndefined();
    expect(loaded.state).toEqual({
      version: 2,
      primaryState: 'DE-NW',
      schoolStates: ['DE-NW'],
      selectedYear: 2027,
      entitlementByYear: { 2027: 28 },
      selectedDaysByYear: { 2027: ['2027-05-03', '2027-05-04'] },
    });

    // Nach dem Speichern liegt Version 2 vor, der Altschlüssel ist entfernt.
    expect(saveState(storage, loaded.state)).toBe(true);
    expect(storage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(loadState(storage, 2026, YEARS).state).toEqual(loaded.state);
  });

  it('fängt defektes JSON und unbekannte Versionen ab', () => {
    const broken = loadState(
      createMemoryStorage({ initial: { [STORAGE_KEY]: '{kaputt' } }),
      2026,
      YEARS,
    );
    expect(broken.state.primaryState).toBeNull();
    expect(broken.warning).toContain('konnte nicht gelesen werden');

    const wrongVersion = loadState(
      createMemoryStorage({
        initial: { [STORAGE_KEY]: JSON.stringify({ version: 99, primaryState: 'DE-BE' }) },
      }),
      2026,
      YEARS,
    );
    expect(wrongVersion.state.primaryState).toBeNull();
    expect(wrongVersion.warning).toContain('konnte nicht gelesen werden');

    const brokenLegacy = loadState(
      createMemoryStorage({ initial: { [LEGACY_STORAGE_KEY]: 'kein json' } }),
      2026,
      YEARS,
    );
    expect(brokenLegacy.state.primaryState).toBeNull();
    expect(brokenLegacy.warning).toContain('konnte nicht gelesen werden');
  });

  it('bereinigt teilweise ungültige gespeicherte Daten', () => {
    const raw = {
      version: 2,
      primaryState: 'DE-BY',
      schoolStates: ['DE-NW', 'DE-NW', 'DE-XX', 'DE-BW', 'DE-HH', 'DE-BE', 'DE-SN'],
      selectedYear: 2035,
      entitlementByYear: { 2026: 30, 2027: 400, 2028: -1, 2029: 25 },
      selectedDaysByYear: {
        2026: ['2026-05-04', '2026-05-04', 'ungültig', '2026-02-30'],
        2029: ['2029-01-02'],
      },
    };
    const result = loadState(
      createMemoryStorage({ initial: { [STORAGE_KEY]: JSON.stringify(raw) } }),
      2026,
      YEARS,
    );
    expect(result.warning).toBeUndefined();
    expect(result.state).toEqual({
      version: 2,
      primaryState: 'DE-BY',
      schoolStates: ['DE-NW', 'DE-BW', 'DE-HH', 'DE-BE'],
      selectedYear: 2026,
      entitlementByYear: { 2026: 30 },
      selectedDaysByYear: { 2026: ['2026-05-04'] },
    });

    // Ohne Hauptbundesland werden keine Ferienländer übernommen.
    const noPrimary = loadState(
      createMemoryStorage({
        initial: {
          [STORAGE_KEY]: JSON.stringify({
            version: 2,
            primaryState: 'DE-XX',
            schoolStates: ['DE-BY'],
            selectedYear: 2026,
          }),
        },
      }),
      2026,
      YEARS,
    );
    expect(noPrimary.state.primaryState).toBeNull();
    expect(noPrimary.state.schoolStates).toEqual([]);
  });

  it('meldet Schreib- und Lesefehler, ohne abzustürzen', () => {
    const storage = createMemoryStorage({ failSet: true });
    expect(saveState(storage, loadState(null, 2026, YEARS).state)).toBe(false);

    const failingRead = loadState(createMemoryStorage({ failGet: true }), 2026, YEARS);
    expect(failingRead.storageAvailable).toBe(false);
    expect(failingRead.warning).toContain('nur für diese Sitzung');
  });
});
