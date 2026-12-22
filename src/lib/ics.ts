import { isCalendarId } from './calendarId';
import { addDays } from './dates';

export interface VacationIcsOptions {
  year: number;
  /** Stabile, zufällige ID der Browser-Installation für eindeutige UIDs. */
  calendarId: string;
  /** Hauptbundesland (Feiertage). */
  stateName: string;
  /** Ferien-Bundesländer; werden in der Terminbeschreibung genannt. */
  schoolStateNames?: readonly string[];
  vacationDates: readonly string[];
  generatedAt?: Date;
}

/** Ein zusammenhängender Urlaubsblock aus direkt aufeinanderfolgenden Kalendertagen. */
export interface VacationBlock {
  start: string;
  end: string;
}

/**
 * Gruppiert sortierte Urlaubstage zu Blöcken direkt aufeinanderfolgender Kalendertage.
 * Wochenenden oder Feiertage zwischen markierten Tagen trennen die Blöcke.
 */
export function groupVacationBlocks(dates: readonly string[]): VacationBlock[] {
  const sorted = [...new Set(dates)].sort();
  const blocks: VacationBlock[] = [];

  for (const iso of sorted) {
    const current = blocks[blocks.length - 1];
    if (current && addDays(current.end, 1) === iso) {
      current.end = iso;
    } else {
      blocks.push({ start: iso, end: iso });
    }
  }
  return blocks;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function toIcsDate(iso: string): string {
  return iso.replaceAll('-', '');
}

function toIcsUtcTimestamp(date: Date): string {
  return (
    `${String(date.getUTCFullYear()).padStart(4, '0')}` +
    `${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

/** Escaping für TEXT-Werte nach RFC 5545, Abschnitt 3.3.11. */
export function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,');
}

/**
 * Faltet eine Inhaltszeile nach RFC 5545 (höchstens 75 Oktette pro Zeile,
 * Fortsetzungszeilen beginnen mit einem Leerzeichen). Es werden keine
 * UTF-8-Zeichen zerschnitten.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  let limit = 75;

  for (const character of line) {
    const bytes = encoder.encode(character).length;
    if (current !== '' && currentBytes + bytes > limit) {
      parts.push(current);
      current = character;
      currentBytes = bytes;
      limit = 74; // Fortsetzungszeile: 1 Oktett für das führende Leerzeichen
    } else {
      current += character;
      currentBytes += bytes;
    }
  }
  parts.push(current);
  return parts.join('\r\n ');
}

export function buildVacationIcs({
  year,
  calendarId,
  stateName,
  schoolStateNames = [],
  vacationDates,
  generatedAt = new Date(),
}: VacationIcsOptions): string {
  if (!isCalendarId(calendarId)) {
    throw new Error('Ungültige Kalender-ID für ICS-UIDs');
  }
  const normalizedCalendarId = calendarId.toLowerCase();
  const blocks = groupVacationBlocks(vacationDates);
  const dtstamp = toIcsUtcTimestamp(generatedAt);
  const description =
    schoolStateNames.length > 0
      ? `Jahresurlaub ${year} – Feiertage: ${stateName}; Schulferien: ${schoolStateNames.join(', ')}`
      : `Jahresurlaub ${year} – ${stateName}`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jahresurlaub Planer//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Urlaub ${year} – ${stateName}`)}`,
    `X-WR-CALDESC:${escapeIcsText('Urlaubstage aus dem Jahresurlaub-Planer')}`,
  ];

  for (const block of blocks) {
    const endExclusive = addDays(block.end, 1);
    // Die Installations-ID verhindert Kollisionen, das Startdatum unterscheidet die Blöcke.
    // Bei unverändertem Block bleibt die UID über wiederholte Exporte hinweg stabil.
    const uid = `${normalizedCalendarId}-${toIcsDate(block.start)}@jahresurlaub-planer.local`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${toIcsDate(block.start)}`,
      `DTEND;VALUE=DATE:${toIcsDate(endExclusive)}`,
      'SUMMARY:Urlaub',
      `DESCRIPTION:${escapeIcsText(description)}`,
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}
