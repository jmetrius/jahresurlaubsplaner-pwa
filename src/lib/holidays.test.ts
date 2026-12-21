import { describe, expect, it } from 'vitest';
import {
  STATE_INFOS,
  createEmptyHolidayIndex,
  createHolidayIndex,
  getPlanningYears,
  getPublicHolidaysForYear,
  getSchoolHolidaysForYear,
  getStateName,
  getStateShortName,
  isStateCode,
} from './holidays';

describe('Bundesländer und Planungsjahre', () => {
  it('enthält alle 16 Bundesländer mit eindeutigen Kürzeln', () => {
    expect(STATE_INFOS).toHaveLength(16);
    expect(new Set(STATE_INFOS.map((state) => state.code)).size).toBe(16);
    expect(new Set(STATE_INFOS.map((state) => state.shortName)).size).toBe(16);
    expect(isStateCode('DE-NW')).toBe(true);
    expect(isStateCode('DE-XX')).toBe(false);
    expect(isStateCode(null)).toBe(false);
    expect(getStateName('DE-BY')).toBe('Bayern');
    expect(getStateShortName('DE-BY')).toBe('BY');
  });

  it('bietet immer Vorjahr, aktuelles Jahr und die nächsten zwei Jahre an', () => {
    expect(getPlanningYears(2026)).toEqual([2025, 2026, 2027, 2028]);
    expect(getPlanningYears(2027)).toEqual([2026, 2027, 2028, 2029]);
    expect(getPlanningYears(2028)).toEqual([2027, 2028, 2029, 2030]);
    expect(getPlanningYears(2030)).toEqual([2029, 2030, 2031, 2032]);
  });
});

describe('Feiertags- und Ferienindex', () => {
  it('baut einen Index aus Feiertagen und Schulferien', () => {
    const index = createHolidayIndex({
      name: 'Testland',
      publicHolidays: [
        { date: '2026-05-01', name: 'Tag der Arbeit' },
        { date: '2026-05-14', name: 'Christi Himmelfahrt' },
        { date: '2026-05-01', name: 'Zweiter Name' },
      ],
      schoolHolidays: [
        { id: 's1', name: 'Pfingstferien', start: '2026-05-25', end: '2026-05-29' },
        { id: 's2', name: 'Weihnachtsferien', start: '2026-12-23', end: '2027-01-06' },
      ],
    });

    expect(index.publicByDate.get('2026-05-01')).toBe('Tag der Arbeit / Zweiter Name');
    expect(index.publicByDate.get('2026-05-14')).toBe('Christi Himmelfahrt');
    expect(index.publicByDate.get('2026-05-02')).toBeUndefined();

    expect(index.schoolByDate.get('2026-05-25')).toEqual(['Pfingstferien']);
    expect(index.schoolByDate.get('2026-05-29')).toEqual(['Pfingstferien']);
    expect(index.schoolByDate.get('2026-05-30')).toBeUndefined();

    // Ferien über den Jahreswechsel gehören zu beiden Jahren.
    expect(index.schoolByDate.get('2027-01-05')).toEqual(['Weihnachtsferien']);
    expect(getSchoolHolidaysForYear(index, 2026).map((period) => period.id)).toEqual(['s1', 's2']);
    expect(getSchoolHolidaysForYear(index, 2027).map((period) => period.id)).toEqual(['s2']);
    expect(getPublicHolidaysForYear(index, 2026).map((holiday) => holiday.date)).toEqual([
      '2026-05-01',
      '2026-05-01',
      '2026-05-14',
    ]);
    expect(getPublicHolidaysForYear(index, 2027)).toEqual([]);
  });

  it('liefert einen leeren Index für Bundesländer ohne geladene Daten', () => {
    const index = createEmptyHolidayIndex('Testland');
    expect(index.stateName).toBe('Testland');
    expect(index.publicByDate.size).toBe(0);
    expect(index.schoolByDate.size).toBe(0);
    expect(getPublicHolidaysForYear(index, 2026)).toEqual([]);
    expect(getSchoolHolidaysForYear(index, 2026)).toEqual([]);
  });
});
