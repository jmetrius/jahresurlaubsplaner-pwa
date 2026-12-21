import { describe, expect, it } from 'vitest';
import type { SchoolColorSlot, SchoolRegion } from './holidays';
import { createEmptyHolidayIndex, createHolidayIndex } from './holidays';
import {
  buildYearCalendar,
  getDayInfo,
  getVacationSummary,
  isWorkingDay,
  sanitizeSelection,
  sanitizeSelectionForYear,
  toggleSelectedDay,
} from './vacation';

const primaryIndex = createHolidayIndex({
  name: 'Testland',
  publicHolidays: [
    { date: '2026-05-01', name: 'Tag der Arbeit' },
    { date: '2026-05-14', name: 'Christi Himmelfahrt' },
    { date: '2026-05-25', name: 'Pfingstmontag' },
    { date: '2026-06-04', name: 'Fronleichnam' },
  ],
  schoolHolidays: [{ id: 'primary-pfingsten', name: 'Pfingstferien', start: '2026-05-25', end: '2026-05-29' }],
});

function makeRegion(
  code: SchoolRegion['code'],
  name: string,
  shortName: string,
  colorSlot: SchoolColorSlot,
  schoolPeriods: { id: string; name: string; start: string; end: string }[],
  publicHolidays: { date: string; name: string }[] = [],
): SchoolRegion {
  return {
    code,
    name,
    shortName,
    colorSlot,
    index: createHolidayIndex({ name, publicHolidays, schoolHolidays: schoolPeriods }),
  };
}

const regionBY = makeRegion('DE-BY', 'Bayern', 'BY', 'amber', [
  { id: 'by-pfingsten', name: 'Pfingstferien', start: '2026-05-25', end: '2026-05-29' },
]);
const regionBW = makeRegion('DE-BW', 'Baden-Württemberg', 'BW', 'teal', [
  { id: 'bw-pfingsten', name: 'Pfingstferien', start: '2026-05-27', end: '2026-06-02' },
]);
const regionNW = makeRegion('DE-NW', 'Nordrhein-Westfalen', 'NW', 'violet', [
  { id: 'nw-sommer', name: 'Sommerferien', start: '2026-07-20', end: '2026-09-01' },
]);

describe('Urlaubslogik', () => {
  it('erkennt Arbeitstage nur nach Wochenende und Feiertagen des Hauptbundeslands', () => {
    expect(isWorkingDay('2026-05-04', primaryIndex)).toBe(true);
    expect(isWorkingDay('2026-05-01', primaryIndex)).toBe(false); // Feiertag Hauptland
    expect(isWorkingDay('2026-05-02', primaryIndex)).toBe(false); // Samstag
    expect(isWorkingDay('2026-05-03', primaryIndex)).toBe(false); // Sonntag
    expect(isWorkingDay('2026-05-26', primaryIndex)).toBe(true); // Arbeitstag trotz Schulferien
    expect(isWorkingDay('2026-02-30', primaryIndex)).toBe(false); // ungültiges Datum
  });

  it('ignoriert Feiertage anderer Bundesländer bei der Urlaubszählung', () => {
    const holidayRegion = makeRegion(
      'DE-BE',
      'Berlin',
      'BE',
      'teal',
      [{ id: 'be-sommer', name: 'Sommerferien', start: '2026-07-09', end: '2026-08-22' }],
      [{ date: '2026-06-04', name: 'Berliner Feiertag' }],
    );
    const day = getDayInfo('2026-06-04', primaryIndex, [holidayRegion], new Set());
    expect(day.publicHoliday).toBe('Fronleichnam'); // vom Hauptland
    expect(day.isWorkingDay).toBe(false);

    // Ein Feiertag, den nur das Ferienland kennt, bleibt ein normaler Arbeitstag.
    const otherRegion = makeRegion(
      'DE-HH',
      'Hamburg',
      'HH',
      'violet',
      [{ id: 'hh-sommer', name: 'Sommerferien', start: '2026-07-09', end: '2026-08-19' }],
      [{ date: '2026-06-05', name: 'Nur Hamburg' }],
    );
    expect(isWorkingDay('2026-06-05', primaryIndex)).toBe(true);
    expect(getDayInfo('2026-06-05', primaryIndex, [otherRegion], new Set()).publicHoliday).toBeUndefined();
  });

  it('ordnet einem Tag Markierungen mehrerer Ferien-Bundesländer zu', () => {
    const both = getDayInfo('2026-05-27', primaryIndex, [regionBY, regionBW], new Set(['2026-05-27']));
    expect(both.isWorkingDay).toBe(true);
    expect(both.isSelected).toBe(true);
    expect(both.schoolHolidays).toEqual([
      {
        stateCode: 'DE-BY',
        stateName: 'Bayern',
        shortName: 'BY',
        colorSlot: 'amber',
        holidayName: 'Pfingstferien',
      },
      {
        stateCode: 'DE-BW',
        stateName: 'Baden-Württemberg',
        shortName: 'BW',
        colorSlot: 'teal',
        holidayName: 'Pfingstferien',
      },
    ]);

    // 25.05. ist Feiertag im Hauptland und nur in Bayern Ferien.
    const holiday = getDayInfo('2026-05-25', primaryIndex, [regionBY, regionBW], new Set(['2026-05-25']));
    expect(holiday.publicHoliday).toBe('Pfingstmontag');
    expect(holiday.isWorkingDay).toBe(false);
    expect(holiday.isSelected).toBe(false);
    expect(holiday.schoolHolidays.map((mark) => mark.shortName)).toEqual(['BY']);

    // Ohne ausgewähltes Ferienland werden keine Schulferien markiert.
    expect(getDayInfo('2026-05-27', primaryIndex, [], new Set()).schoolHolidays).toEqual([]);
  });

  it('bereinigt Auswahlen: keine Wochenenden, Feiertage des Hauptlands, Duplikate oder ungültigen Daten', () => {
    const cleaned = sanitizeSelection(
      ['2026-05-06', '2026-05-04', '2026-05-01', '2026-05-02', '2026-05-26', '2026-05-06', 'quatsch', '2026-02-30'],
      primaryIndex,
    );
    // 26.05. ist in den Schulferien eines Ferienlands, bleibt aber gültiger Urlaubstag.
    expect(cleaned).toEqual(['2026-05-04', '2026-05-06', '2026-05-26']);
    expect(sanitizeSelectionForYear(['2026-05-04', '2027-01-04'], 2027, primaryIndex)).toEqual(['2027-01-04']);
  });

  it('setzt und entfernt Urlaubstage per Klick', () => {
    const added = toggleSelectedDay([], '2026-05-04', primaryIndex);
    expect(added).toEqual(['2026-05-04']);
    const addedAgain = toggleSelectedDay(added, '2026-05-06', primaryIndex);
    expect(addedAgain).toEqual(['2026-05-04', '2026-05-06']);
    expect(toggleSelectedDay(addedAgain, '2026-05-04', primaryIndex)).toEqual(['2026-05-06']);

    // Feiertage des Hauptlands und Wochenenden können nicht markiert werden.
    const unchanged = ['2026-05-04'];
    expect(toggleSelectedDay(unchanged, '2026-05-01', primaryIndex)).toEqual(unchanged);
    expect(toggleSelectedDay(unchanged, '2026-05-02', primaryIndex)).toEqual(unchanged);
  });

  it('berechnet Anspruch, Verbrauch, Rest und Überschreitung', () => {
    const selected = ['2026-05-04', '2026-05-06', '2026-05-07', '2026-05-01', '2026-05-02'];
    expect(getVacationSummary(30, selected, primaryIndex)).toEqual({
      entitlement: 30,
      used: 3,
      remaining: 27,
      overBy: 0,
    });
    expect(getVacationSummary(2, selected, primaryIndex)).toEqual({
      entitlement: 2,
      used: 3,
      remaining: -1,
      overBy: 1,
    });
    expect(getVacationSummary(0, [], primaryIndex)).toEqual({
      entitlement: 0,
      used: 0,
      remaining: 0,
      overBy: 0,
    });
  });

  it('baut einen Jahreskalender mit Feiertagen des Hauptlands und Schulferien mehrerer Länder', () => {
    const regions = [regionBY, regionBW, regionNW];
    const months = buildYearCalendar(2026, primaryIndex, regions, [
      '2026-05-26',
      '2026-05-27',
      '2026-05-25', // Feiertag Hauptland wird ignoriert
    ]);
    expect(months).toHaveLength(12);
    expect(months.every((month) => month.weeks.every((week) => week.length === 7))).toBe(true);

    const may = months[4];
    expect(may?.days).toHaveLength(31);
    expect(may?.publicHolidays).toEqual([
      { date: '2026-05-01', name: 'Tag der Arbeit', day: 1 },
      { date: '2026-05-14', name: 'Christi Himmelfahrt', day: 14 },
      { date: '2026-05-25', name: 'Pfingstmontag', day: 25 },
    ]);
    expect(may?.schoolHolidays.map((period) => `${period.stateCode}:${period.name}`)).toEqual([
      'DE-BY:Pfingstferien',
      'DE-BW:Pfingstferien',
    ]);
    expect(may?.schoolHolidays[0]).toMatchObject({
      stateCode: 'DE-BY',
      stateName: 'Bayern',
      shortName: 'BY',
      colorSlot: 'amber',
    });
    expect(may?.schoolHolidays[1]).toMatchObject({
      stateCode: 'DE-BW',
      stateName: 'Baden-Württemberg',
      shortName: 'BW',
      colorSlot: 'teal',
    });
    expect(may?.selectedCount).toBe(2);

    const day27 = may?.days.find((day) => day.iso === '2026-05-27');
    expect(day27?.isSelected).toBe(true);
    expect(day27?.schoolHolidays.map((mark) => mark.shortName)).toEqual(['BY', 'BW']);

    const day25 = may?.days.find((day) => day.iso === '2026-05-25');
    expect(day25?.isWorkingDay).toBe(false);
    expect(day25?.isSelected).toBe(false);

    const june = months[5];
    expect(june?.schoolHolidays.map((period) => `${period.stateCode}:${period.name}`)).toEqual([
      'DE-BW:Pfingstferien',
    ]);

    const july = months[6];
    expect(july?.schoolHolidays.map((period) => `${period.stateCode}:${period.name}`)).toEqual([
      'DE-NW:Sommerferien',
    ]);

    const april = months[3];
    expect(april?.publicHolidays).toEqual([]);
    expect(april?.schoolHolidays).toEqual([]);
    expect(april?.selectedCount).toBe(0);
  });

  it('funktioniert ohne geladene Feiertagsdaten mit leeren Indizes', () => {
    const empty = createEmptyHolidayIndex('Testland');
    const months = buildYearCalendar(2026, empty, [], ['2026-01-01', '2026-05-01', '2026-05-02']);
    expect(months).toHaveLength(12);
    expect(months.every((month) => month.publicHolidays.length === 0)).toBe(true);
    expect(months.every((month) => month.schoolHolidays.length === 0)).toBe(true);
    // Ohne Daten sind nur Wochenenden ausgeschlossen; 01.01. und 01.05. zählen als Arbeitstage.
    expect(months[0]?.selectedCount).toBe(1);
    expect(months[4]?.selectedCount).toBe(1);
    expect(isWorkingDay('2026-05-01', empty)).toBe(true);
  });
});
