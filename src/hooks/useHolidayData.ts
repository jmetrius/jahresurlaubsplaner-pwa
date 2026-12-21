import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  FetchedPublicHolidays,
  FetchedSchoolHolidays,
  HolidayCache,
} from '../lib/holidaySync';
import {
  fetchPublicHolidaysForState,
  fetchSchoolHolidaysForState,
  loadHolidayCache,
  saveHolidayCache,
} from '../lib/holidaySync';
import type { HolidayIndex, SchoolRegion } from '../lib/holidays';
import {
  MAX_SCHOOL_STATES,
  SCHOOL_COLOR_SLOTS,
  STATE_INFOS,
  createEmptyHolidayIndex,
  createHolidayIndex,
  getStateShortName,
} from '../lib/holidays';
import { getBrowserStorage } from '../lib/storage';
import type { StateCode, StateHolidayData } from '../types';

export type HolidayDataSource = 'live' | 'cache' | 'none';

export interface HolidayDataInfo {
  fetchedAt: string | null;
  origin: HolidayDataSource;
}

export interface UseHolidayDataResult {
  /** Index des Hauptbundeslands (maßgeblich für Feiertage und Urlaubszählung). */
  primaryIndex: HolidayIndex | null;
  /** Ferien-Bundesländer inklusive Farbslot und Index. */
  schoolRegions: SchoolRegion[];
  dataInfo: HolidayDataInfo;
  syncing: boolean;
  syncFailed: boolean;
}

type Origin = HolidayDataSource;

interface InfoMeta {
  fetchedAt: string | null;
  origin: Origin;
}

interface StateEntry {
  data: StateHolidayData;
  index: HolidayIndex;
  publicInfo: InfoMeta;
  schoolInfo: InfoMeta;
}

type StateEntries = Record<StateCode, StateEntry>;

interface SyncTask {
  kind: 'public' | 'school';
  code: StateCode;
}

interface SyncState {
  key: string;
  total: number;
  done: number;
}

function getTaskId(task: SyncTask, yearsKey: string): string {
  return `${yearsKey}|${task.kind}:${task.code}`;
}

function buildInitialEntries(cache: HolidayCache): StateEntries {
  const entries = {} as StateEntries;
  for (const state of STATE_INFOS) {
    const cached = cache[state.code];
    const cachedPublic = cached?.public;
    const cachedSchool = cached?.school;
    const data: StateHolidayData = {
      name: state.name,
      publicHolidays: cachedPublic?.publicHolidays ?? [],
      schoolHolidays: cachedSchool?.schoolHolidays ?? [],
    };
    entries[state.code] = {
      data,
      index:
        cachedPublic || cachedSchool
          ? createHolidayIndex(data)
          : createEmptyHolidayIndex(state.name),
      publicInfo: cachedPublic
        ? { fetchedAt: cachedPublic.fetchedAt, origin: 'cache' }
        : { fetchedAt: null, origin: 'none' },
      schoolInfo: cachedSchool
        ? { fetchedAt: cachedSchool.fetchedAt, origin: 'cache' }
        : { fetchedAt: null, origin: 'none' },
    };
  }
  return entries;
}

function buildSyncTasks(
  primaryState: StateCode | null,
  schoolStates: readonly StateCode[],
): SyncTask[] {
  const tasks: SyncTask[] = [];
  const seen = new Set<string>();
  const add = (kind: SyncTask['kind'], code: StateCode) => {
    const key = `${kind}:${code}`;
    if (!seen.has(key)) {
      seen.add(key);
      tasks.push({ kind, code });
    }
  };

  if (primaryState) {
    add('public', primaryState);
  }
  for (const code of schoolStates.slice(0, MAX_SCHOOL_STATES)) {
    add('school', code);
  }
  return tasks;
}

/**
 * Liefert den Feiertagsindex des Hauptbundeslands und die Schulferien-Indizes aller
 * Ferien-Bundesländer.
 *
 * Bei jedem Programmstart werden die Daten der aktiven Quellen automatisch über die
 * OpenHolidays API für die vier Planungsjahre (Vorjahr, aktuelles Jahr, nächste zwei
 * Jahre) geprüft und aktualisiert: PublicHolidays nur fürs Hauptland, SchoolHolidays
 * je Ferienland. Schlägt ein Abruf fehl, bleiben bereits zwischengespeicherte Daten aktiv;
 * ohne Cache werden keine Feiertage oder Schulferien markiert.
 */
export function useHolidayData(
  primaryState: StateCode | null,
  schoolStates: readonly StateCode[],
  years: readonly number[],
): UseHolidayDataResult {
  const storageRef = useRef<Storage | null | undefined>(undefined);
  if (storageRef.current === undefined) {
    storageRef.current = getBrowserStorage();
  }
  const cacheRef = useRef<HolidayCache | null>(null);
  /** In dieser Sitzung bereits erfolgreich per API geprüfte Quellen. */
  const completedRef = useRef<Set<string>>(new Set());
  const failedRef = useRef<Set<string>>(new Set());

  const [entries, setEntries] = useState<StateEntries>(() => {
    const cache = loadHolidayCache(storageRef.current ?? null);
    cacheRef.current = cache;
    return buildInitialEntries(cache);
  });

  const [sync, setSync] = useState<SyncState>({ key: '', total: 0, done: 0 });

  const activeSchoolStates = useMemo(() => {
    if (!primaryState) {
      return [];
    }
    const result: StateCode[] = [];
    for (const code of schoolStates) {
      if (!result.includes(code)) {
        result.push(code);
        if (result.length >= MAX_SCHOOL_STATES) {
          break;
        }
      }
    }
    return result;
  }, [primaryState, schoolStates]);

  const tasks = useMemo(
    () => buildSyncTasks(primaryState, activeSchoolStates),
    [primaryState, activeSchoolStates],
  );
  const yearsKey = years.join(',');
  const tasksKey = `${primaryState ?? ''}|${activeSchoolStates.join(',')}|${yearsKey}`;

  function applyPublicUpdate(code: StateCode, result: FetchedPublicHolidays): void {
    setEntries((previous) => {
      const entry = previous[code];
      const data: StateHolidayData = { ...entry.data, publicHolidays: result.publicHolidays };
      return {
        ...previous,
        [code]: {
          ...entry,
          data,
          index: createHolidayIndex(data),
          publicInfo: { fetchedAt: result.fetchedAt, origin: 'live' },
        },
      };
    });
    const cache = { ...(cacheRef.current ?? {}) };
    cache[code] = {
      ...(cache[code] ?? {}),
      public: { publicHolidays: result.publicHolidays, fetchedAt: result.fetchedAt },
    };
    cacheRef.current = cache;
    saveHolidayCache(storageRef.current ?? null, cache);
  }

  function applySchoolUpdate(code: StateCode, result: FetchedSchoolHolidays): void {
    setEntries((previous) => {
      const entry = previous[code];
      const data: StateHolidayData = { ...entry.data, schoolHolidays: result.schoolHolidays };
      return {
        ...previous,
        [code]: {
          ...entry,
          data,
          index: createHolidayIndex(data),
          schoolInfo: { fetchedAt: result.fetchedAt, origin: 'live' },
        },
      };
    });
    const cache = { ...(cacheRef.current ?? {}) };
    cache[code] = {
      ...(cache[code] ?? {}),
      school: { schoolHolidays: result.schoolHolidays, fetchedAt: result.fetchedAt },
    };
    cacheRef.current = cache;
    saveHolidayCache(storageRef.current ?? null, cache);
  }

  useEffect(() => {
    const pending = tasks.filter(
      (task) => !completedRef.current.has(getTaskId(task, yearsKey)),
    );
    if (pending.length === 0) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    let done = 0;
    setSync({ key: tasksKey, total: pending.length, done: 0 });

    const record = (task: SyncTask, ok: boolean) => {
      if (cancelled) {
        return;
      }
      const id = getTaskId(task, yearsKey);
      done += 1;
      if (ok) {
        completedRef.current.add(id);
        failedRef.current.delete(id);
      } else {
        failedRef.current.add(id);
      }
      setSync({ key: tasksKey, total: pending.length, done });
    };

    for (const task of pending) {
      if (task.kind === 'public') {
        fetchPublicHolidaysForState(task.code, { signal: controller.signal, years })
          .then((result) => {
            if (cancelled) {
              return;
            }
            applyPublicUpdate(task.code, result);
            record(task, true);
          })
          .catch(() => record(task, false));
      } else {
        fetchSchoolHolidaysForState(task.code, { signal: controller.signal, years })
          .then((result) => {
            if (cancelled) {
              return;
            }
            applySchoolUpdate(task.code, result);
            record(task, true);
          })
          .catch(() => record(task, false));
      }
    }

    return () => {
      cancelled = true;
      controller.abort();
    };
    // Nur neu laden, wenn sich Auswahl oder Planungsjahre ändern.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasksKey]);

  const primaryEntry = primaryState ? entries[primaryState] : null;
  const primaryIndex = primaryEntry?.index ?? null;

  const schoolRegions = useMemo<SchoolRegion[]>(() => {
    if (!primaryState) {
      return [];
    }
    return activeSchoolStates.map((code, index) => {
      const entry = entries[code];
      return {
        code,
        name: entry.data.name,
        shortName: getStateShortName(code),
        colorSlot: SCHOOL_COLOR_SLOTS[index],
        index: entry.index,
      };
    });
  }, [primaryState, activeSchoolStates, entries]);

  const dataInfo = useMemo<HolidayDataInfo>(() => {
    const infos: InfoMeta[] = [];
    if (primaryState) {
      infos.push(entries[primaryState].publicInfo);
    }
    for (const code of activeSchoolStates) {
      infos.push(entries[code].schoolInfo);
    }
    const first = infos[0];
    if (!first) {
      return { fetchedAt: null, origin: 'none' };
    }
    const rank: Record<Origin, number> = { none: 0, cache: 1, live: 2 };
    let weakest = first;
    for (const info of infos) {
      if (rank[info.origin] < rank[weakest.origin]) {
        weakest = info;
      }
    }
    if (weakest.origin === 'none') {
      return { fetchedAt: null, origin: 'none' };
    }
    const dates = infos
      .map((info) => info.fetchedAt)
      .filter((date): date is string => date !== null)
      .sort();
    return { fetchedAt: dates[0] ?? null, origin: weakest.origin };
  }, [entries, primaryState, activeSchoolStates]);

  const pendingTaskIds = tasks
    .filter((task) => !completedRef.current.has(getTaskId(task, yearsKey)))
    .map((task) => getTaskId(task, yearsKey));
  const syncing =
    pendingTaskIds.length > 0 && (sync.key !== tasksKey || sync.done < sync.total);
  const activeFailed = tasks.some((task) =>
    failedRef.current.has(getTaskId(task, yearsKey)),
  );
  const syncFailed = !syncing && activeFailed;

  return { primaryIndex, schoolRegions, dataInfo, syncing, syncFailed };
}
