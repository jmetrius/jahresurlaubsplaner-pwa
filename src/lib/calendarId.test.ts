import { describe, expect, it } from 'vitest';
import { CALENDAR_ID_STORAGE_KEY, getOrCreateCalendarId } from './calendarId';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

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

describe('ICS-Kalender-ID', () => {
  it('erzeugt eine UUID und verwendet sie bei weiteren Aufrufen stabil', () => {
    const storage = createMemoryStorage();
    const first = getOrCreateCalendarId(storage);

    expect(first).toMatch(UUID_PATTERN);
    expect(getOrCreateCalendarId(storage)).toBe(first);
    expect(storage.getItem(CALENDAR_ID_STORAGE_KEY)).toBe(first);
  });

  it('unterscheidet verschiedene Browser-Installationen', () => {
    const first = getOrCreateCalendarId(createMemoryStorage());
    const second = getOrCreateCalendarId(createMemoryStorage());

    expect(first).not.toBe(second);
  });

  it('ersetzt ungültige oder manipulierte gespeicherte Werte', () => {
    const storage = createMemoryStorage({
      [CALENDAR_ID_STORAGE_KEY]: 'ungueltig\r\nX-Injected: true',
    });
    const calendarId = getOrCreateCalendarId(storage);

    expect(calendarId).toMatch(UUID_PATTERN);
    expect(storage.getItem(CALENDAR_ID_STORAGE_KEY)).toBe(calendarId);
  });

  it('funktioniert ohne Speicher sowie bei Lese- und Schreibfehlern', () => {
    expect(getOrCreateCalendarId(null)).toMatch(UUID_PATTERN);

    const failingRead = {
      getItem() {
        throw new Error('Lesen nicht erlaubt');
      },
    } as unknown as Storage;
    expect(getOrCreateCalendarId(failingRead)).toMatch(UUID_PATTERN);

    const failingWrite = {
      getItem() {
        return null;
      },
      setItem() {
        throw new Error('Schreiben nicht erlaubt');
      },
    } as unknown as Storage;
    expect(getOrCreateCalendarId(failingWrite)).toMatch(UUID_PATTERN);
  });
});
