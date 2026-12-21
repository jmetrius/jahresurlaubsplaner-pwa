import { describe, expect, it } from 'vitest';
import { buildVacationIcs, escapeIcsText, foldIcsLine } from './ics';

const generatedAt = new Date(Date.UTC(2026, 11, 20, 13, 45, 30));

describe('ICS-Export', () => {
  it('escaped Sonderzeichen nach RFC 5545', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    expect(escapeIcsText('Zeile 1\r\nZeile 2')).toBe('Zeile 1\\nZeile 2');
  });

  it('faltet lange Zeilen ohne UTF-8-Zeichen zu zerschneiden', () => {
    const line = `X-LONG:${'ü'.repeat(60)}`;
    const folded = foldIcsLine(line);
    const encoder = new TextEncoder();
    const physicalLines = folded.split('\r\n');
    expect(physicalLines.length).toBeGreaterThan(1);
    expect(physicalLines.every((part) => encoder.encode(part).length <= 75)).toBe(true);
    expect(physicalLines.slice(1).every((part) => part.startsWith(' '))).toBe(true);
    expect(folded.replaceAll('\r\n ', '')).toBe(line);
  });

  it('erzeugt einen gültigen Kalender mit ganztägigen Terminen', () => {
    const ics = buildVacationIcs({
      year: 2026,
      stateName: 'Baden-Württemberg, Süd',
      vacationDates: ['2026-05-04', '2026-05-04', '2026-05-06'],
      generatedAt,
    });

    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    expect(ics).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n');
    expect(ics).toContain('PRODID:-//Jahresurlaub Planer//DE\r\n');
    expect(ics).toContain('CALSCALE:GREGORIAN\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);

    // Sortierung und vollständige Termine
    expect(ics.indexOf('DTSTART;VALUE=DATE:20260504')).toBeLessThan(
      ics.indexOf('DTSTART;VALUE=DATE:20260506'),
    );
    expect(ics).toContain('UID:urlaub-2026-20260504@jahresurlaub-planer.local\r\n');
    expect(ics).toContain('DTSTAMP:20261220T134530Z\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260504\r\nDTEND;VALUE=DATE:20260505\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260506\r\nDTEND;VALUE=DATE:20260507\r\n');
    expect(ics).toContain('SUMMARY:Urlaub\r\n');
    expect(ics).toContain(
      'DESCRIPTION:Jahresurlaub 2026 – Baden-Württemberg\\, Süd\r\n',
    );
    expect(ics).toContain('TRANSP:OPAQUE\r\n');
  });

  it('berechnet das Terminende über Monats-, Jahres- und Schaltjahresgrenzen', () => {
    const ics = buildVacationIcs({
      year: 2028,
      stateName: 'Bayern',
      vacationDates: ['2028-02-28', '2028-12-31'],
      generatedAt,
    });
    expect(ics).toContain('DTSTART;VALUE=DATE:20280228\r\nDTEND;VALUE=DATE:20280229\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20281231\r\nDTEND;VALUE=DATE:20290101\r\n');
  });

  it('nennt Hauptbundesland und Ferien-Bundesländer in der Terminbeschreibung', () => {
    const ics = buildVacationIcs({
      year: 2026,
      stateName: 'Nordrhein-Westfalen',
      schoolStateNames: ['Nordrhein-Westfalen', 'Bayern'],
      vacationDates: ['2026-05-04'],
      generatedAt,
    });
    const unfolded = ics.replaceAll('\r\n ', '');
    expect(unfolded).toContain(
      'DESCRIPTION:Jahresurlaub 2026 – Feiertage: Nordrhein-Westfalen\\; Schulferien: Nordrhein-Westfalen\\, Bayern\r\n',
    );
    // Auch die gefaltete Fassung hält das Zeilenlimit ein.
    const encoder = new TextEncoder();
    expect(ics.split('\r\n').every((line) => encoder.encode(line).length <= 75)).toBe(true);
  });

  it('erzeugt auch ohne Urlaubstage einen gültigen leeren Kalender', () => {
    const ics = buildVacationIcs({ year: 2026, stateName: 'Berlin', vacationDates: [], generatedAt });
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
    expect(ics).not.toContain('BEGIN:VEVENT');
  });
});
