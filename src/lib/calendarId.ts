export const CALENDAR_ID_STORAGE_KEY = 'jahresurlaub-planer:ics-calendar-id:v1';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCalendarId(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

/** Erzeugt eine UUID auch in älteren Browsern ohne crypto.randomUUID. */
function createCalendarId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof cryptoApi?.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  // UUID Version 4 und Variante nach RFC 4122.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Liefert die stabile, installationsspezifische ID für ICS-UIDs.
 * Ohne verfügbaren Speicher gilt die ID nur für die aktuelle App-Sitzung.
 */
export function getOrCreateCalendarId(storage: Storage | null): string {
  let stored: string | null = null;
  try {
    stored = storage?.getItem(CALENDAR_ID_STORAGE_KEY) ?? null;
  } catch {
    return createCalendarId();
  }

  if (isCalendarId(stored)) {
    return stored.toLowerCase();
  }

  const calendarId = createCalendarId();
  try {
    storage?.setItem(CALENDAR_ID_STORAGE_KEY, calendarId);
  } catch {
    // Die zufällige ID bleibt für diese Sitzung trotzdem gültig.
  }
  return calendarId;
}
