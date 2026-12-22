import { describe, expect, it } from 'vitest';
import { buildVacationIcs, escapeIcsText, foldIcsLine, groupVacationBlocks } from './ics';

const generatedAt = new Date(Date.UTC(2026, 11, 20, 13, 45, 30));
const CALENDAR_ID = '123e4567-e89b-42d3-a456-426614174000';
const OTHER_CALENDAR_ID = '123e4567-e89b-42d3-a456-426614174001';

function countEvents(ics: string): number {
  return (ics.match(/BEGIN:VEVENT/g) ?? []).length;
}

function getUids(ics: string): string[] {
  return ics
    .replaceAll('\r\n ', '')
    .split('\r\n')
    .filter((line) => line.startsWith('UID:'));
}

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

  it('gruppiert nur direkt aufeinanderfolgende Kalendertage zu Blöcken', () => {
    expect(groupVacationBlocks([])).toEqual([]);
    expect(groupVacationBlocks(['2026-05-04'])).toEqual([{ start: '2026-05-04', end: '2026-05-04' }]);
    expect(
      groupVacationBlocks(['2026-05-06', '2026-05-04', '2026-05-05', '2026-05-04']),
    ).toEqual([{ start: '2026-05-04', end: '2026-05-06' }]);

    // Freitag + Montag sind keine direkt aufeinanderfolgenden Kalendertage.
    expect(groupVacationBlocks(['2026-05-08', '2026-05-11'])).toEqual([
      { start: '2026-05-08', end: '2026-05-08' },
      { start: '2026-05-11', end: '2026-05-11' },
    ]);

    // Lücke durch Feiertag oder nicht markierten Arbeitstag trennt Blöcke.
    expect(groupVacationBlocks(['2026-05-04', '2026-05-06'])).toEqual([
      { start: '2026-05-04', end: '2026-05-04' },
      { start: '2026-05-06', end: '2026-05-06' },
    ]);

    expect(
      groupVacationBlocks([
        '2028-02-28',
        '2028-02-29',
        '2028-03-01',
        '2028-03-03',
        '2028-12-31',
        '2029-01-01',
      ]),
    ).toEqual([
      { start: '2028-02-28', end: '2028-03-01' },
      { start: '2028-03-03', end: '2028-03-03' },
      { start: '2028-12-31', end: '2029-01-01' },
    ]);
  });

  it('erzeugt pro zusammenhängendem Urlaubsblock einen mehrtägigen Ganztags-Termin', () => {
    const ics = buildVacationIcs({
      year: 2026,
      calendarId: CALENDAR_ID,
      stateName: 'Baden-Württemberg, Süd',
      vacationDates: [
        '2026-05-08',
        '2026-05-06',
        '2026-05-04',
        '2026-05-05',
        '2026-05-04',
        '2026-05-11',
      ],
      generatedAt,
    });

    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    expect(ics).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n');
    expect(ics).toContain('PRODID:-//Jahresurlaub Planer//DE\r\n');
    expect(ics).toContain('CALSCALE:GREGORIAN\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
    expect(countEvents(ics)).toBe(3);

    // Block 1: Mo 04.05. – Mi 06.05. → DTEND ist der exklusive Folgetag (Do 07.05.).
    expect(ics).toContain(
      'UID:123e4567-e89b-42d3-a456-426614174000-20260504@jahresurlaub-planer.local\r\nDTSTAMP:20261220T134530Z\r\nDTSTART;VALUE=DATE:20260504\r\nDTEND;VALUE=DATE:20260507\r\nSUMMARY:Urlaub\r\n',
    );
    // Freitag und Montag bleiben getrennte eintägige Termine.
    expect(ics).toContain(
      'UID:123e4567-e89b-42d3-a456-426614174000-20260508@jahresurlaub-planer.local\r\nDTSTAMP:20261220T134530Z\r\nDTSTART;VALUE=DATE:20260508\r\nDTEND;VALUE=DATE:20260509\r\n',
    );
    expect(ics).toContain(
      'UID:123e4567-e89b-42d3-a456-426614174000-20260511@jahresurlaub-planer.local\r\nDTSTAMP:20261220T134530Z\r\nDTSTART;VALUE=DATE:20260511\r\nDTEND;VALUE=DATE:20260512\r\n',
    );

    // Reihenfolge nach Startdatum; keine Einzeltermine für die Folgetage des Blocks.
    expect(ics.indexOf('DTSTART;VALUE=DATE:20260504')).toBeLessThan(
      ics.indexOf('DTSTART;VALUE=DATE:20260508'),
    );
    expect(ics.indexOf('DTSTART;VALUE=DATE:20260508')).toBeLessThan(
      ics.indexOf('DTSTART;VALUE=DATE:20260511'),
    );
    expect(countEvents(ics)).toBe(3);
    expect(ics).not.toContain('DTSTART;VALUE=DATE:20260505');
    expect(ics).not.toContain('DTSTART;VALUE=DATE:20260506');

    expect(ics).toContain('SUMMARY:Urlaub\r\n');
    expect(ics).toContain('DESCRIPTION:Jahresurlaub 2026 – Baden-Württemberg\\, Süd\r\n');
    expect(ics).toContain('TRANSP:OPAQUE\r\n');
  });

  it('berechnet Blockenden über Monats-, Jahres- und Schaltjahresgrenzen', () => {
    const leap = buildVacationIcs({
      year: 2028,
      calendarId: CALENDAR_ID,
      stateName: 'Bayern',
      vacationDates: ['2028-02-28', '2028-02-29', '2028-03-01'],
      generatedAt,
    });
    expect(countEvents(leap)).toBe(1);
    expect(leap).toContain('DTSTART;VALUE=DATE:20280228\r\nDTEND;VALUE=DATE:20280302\r\n');

    const newYear = buildVacationIcs({
      year: 2026,
      calendarId: CALENDAR_ID,
      stateName: 'Bayern',
      vacationDates: ['2026-12-30', '2026-12-31'],
      generatedAt,
    });
    expect(countEvents(newYear)).toBe(1);
    expect(newYear).toContain('DTSTART;VALUE=DATE:20261230\r\nDTEND;VALUE=DATE:20270101\r\n');

    const crossYear = buildVacationIcs({
      year: 2026,
      calendarId: CALENDAR_ID,
      stateName: 'Bayern',
      vacationDates: ['2026-12-31', '2027-01-01'],
      generatedAt,
    });
    expect(countEvents(crossYear)).toBe(1);
    expect(crossYear).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270102\r\n');
  });

  it('nennt Hauptbundesland und Ferien-Bundesländer in der Terminbeschreibung', () => {
    const ics = buildVacationIcs({
      year: 2026,
      calendarId: CALENDAR_ID,
      stateName: 'Nordrhein-Westfalen',
      schoolStateNames: ['Nordrhein-Westfalen', 'Bayern'],
      vacationDates: ['2026-05-04', '2026-05-05'],
      generatedAt,
    });
    expect(countEvents(ics)).toBe(1);
    const unfolded = ics.replaceAll('\r\n ', '');
    expect(unfolded).toContain(
      'DESCRIPTION:Jahresurlaub 2026 – Feiertage: Nordrhein-Westfalen\\; Schulferien: Nordrhein-Westfalen\\, Bayern\r\n',
    );
    // Auch die gefaltete Fassung hält das Zeilenlimit ein.
    const encoder = new TextEncoder();
    expect(ics.split('\r\n').every((line) => encoder.encode(line).length <= 75)).toBe(true);
  });

  it('erzeugt stabile, installationsspezifische und termineindeutige UIDs', () => {
    const base = {
      year: 2026,
      stateName: 'Berlin',
      vacationDates: ['2026-05-04', '2026-05-05', '2026-05-08'],
      generatedAt,
    };
    const first = buildVacationIcs({ ...base, calendarId: CALENDAR_ID });
    const repeated = buildVacationIcs({ ...base, calendarId: CALENDAR_ID });
    const otherInstallation = buildVacationIcs({ ...base, calendarId: OTHER_CALENDAR_ID });

    expect(getUids(first)).toEqual(getUids(repeated));
    expect(new Set(getUids(first)).size).toBe(2);
    expect(getUids(otherInstallation)).not.toEqual(getUids(first));
    expect(getUids(first)[0]).toBe(
      `UID:${CALENDAR_ID}-20260504@jahresurlaub-planer.local`,
    );

    const encoder = new TextEncoder();
    expect(first.split('\r\n').every((line) => encoder.encode(line).length <= 75)).toBe(true);
    expect(() =>
      buildVacationIcs({ ...base, calendarId: 'ungueltig\r\nX-Injected: true' }),
    ).toThrow(/Kalender-ID/);
  });

  it('erzeugt auch ohne Urlaubstage einen gültigen leeren Kalender', () => {
    const ics = buildVacationIcs({
      year: 2026,
      calendarId: CALENDAR_ID,
      stateName: 'Berlin',
      vacationDates: [],
      generatedAt,
    });
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
    expect(ics).not.toContain('BEGIN:VEVENT');
  });
});
