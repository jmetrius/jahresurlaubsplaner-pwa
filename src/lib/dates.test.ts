import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysInMonth,
  formatDateRangeCompact,
  formatLongDate,
  formatNumericDate,
  formatShortWeekdayDate,
  fromIso,
  getMonthWeeks,
  isWeekend,
  isValidIsoDate,
  monthEndIso,
  monthStartIso,
  toIso,
  weekdayIndex,
} from './dates';

describe('Datumshelfer', () => {
  it('formatiert und parst ISO-Daten ohne Zeitzonenversatz', () => {
    const date = new Date(2026, 4, 4);
    expect(toIso(date)).toBe('2026-05-04');
    const parsed = fromIso('2026-05-04');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(4);
    expect(parsed.getDate()).toBe(4);
    expect(parsed.getHours()).toBe(0);
  });

  it('validiert ISO-Daten inklusive Schaltjahren', () => {
    expect(isValidIsoDate('2026-05-04')).toBe(true);
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-00-10')).toBe(false);
    expect(isValidIsoDate('2026-5-4')).toBe(false);
    expect(isValidIsoDate('kein Datum')).toBe(false);
    expect(isValidIsoDate(20260504)).toBe(false);
  });

  it('addiert Tage über Monats-, Jahres- und Schaltjahresgrenzen', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });

  it('bestimmt Wochentage mit Montag = 0', () => {
    expect(weekdayIndex('2026-05-04')).toBe(0); // Montag
    expect(weekdayIndex('2026-05-08')).toBe(4); // Freitag
    expect(weekdayIndex('2026-05-09')).toBe(5); // Samstag
    expect(weekdayIndex('2026-05-10')).toBe(6); // Sonntag
    expect(isWeekend('2026-05-08')).toBe(false);
    expect(isWeekend('2026-05-09')).toBe(true);
    expect(isWeekend('2026-05-10')).toBe(true);
  });

  it('kennt Monatslängen und Monatsgrenzen', () => {
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(daysInMonth(2028, 1)).toBe(29);
    expect(daysInMonth(2026, 6)).toBe(31);
    expect(monthStartIso(2026, 4)).toBe('2026-05-01');
    expect(monthEndIso(2026, 4)).toBe('2026-05-31');
    expect(monthEndIso(2028, 1)).toBe('2028-02-29');
  });

  it('erzeugt Kalenderwochen mit Montag als erstem Tag', () => {
    const may = getMonthWeeks(2026, 4);
    expect(may).toHaveLength(5);
    expect(may.every((week) => week.length === 7)).toBe(true);
    expect(may[0]).toEqual([null, null, null, null, '2026-05-01', '2026-05-02', '2026-05-03']);
    expect(may.flat().filter(Boolean)).toHaveLength(31);

    const february = getMonthWeeks(2027, 1);
    expect(february).toHaveLength(4);
    expect(february[0]?.[0]).toBe('2027-02-01');

    const august = getMonthWeeks(2026, 7);
    expect(august).toHaveLength(6);
    expect(august[0]).toEqual([null, null, null, null, null, '2026-08-01', '2026-08-02']);
  });

  it('formatiert Datumsangaben deutsch', () => {
    expect(formatNumericDate('2026-05-04')).toBe('04.05.2026');
    expect(formatLongDate('2026-05-04')).toBe('Montag, 4. Mai 2026');
    expect(formatShortWeekdayDate('2026-05-04')).toBe('Mo, 04.05.');
    expect(formatDateRangeCompact('2026-05-14', '2026-05-14')).toBe('14.05.');
    expect(formatDateRangeCompact('2026-03-30', '2026-04-11')).toBe('30.03. – 11.04.2026');
    expect(formatDateRangeCompact('2026-12-23', '2027-01-06')).toBe('23.12.2026 – 06.01.2027');
  });
});
