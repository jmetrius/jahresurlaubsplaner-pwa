import { useEffect, useMemo, useState } from 'react';
import { Brand } from './components/Brand';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CloseIcon } from './components/Icons';
import { Legend } from './components/Legend';
import { MonthCard } from './components/MonthCard';
import { Onboarding } from './components/Onboarding';
import { PrintView } from './components/PrintView';
import { SettingsBar } from './components/SettingsBar';
import { Summary } from './components/Summary';
import { useHolidayData } from './hooks/useHolidayData';
import { getOrCreateCalendarId } from './lib/calendarId';
import {
  MAX_SCHOOL_STATES,
  getPlanningYears,
  getPublicHolidaysForYear,
} from './lib/holidays';
import { buildVacationIcs, groupVacationBlocks } from './lib/ics';
import { DEFAULT_ENTITLEMENT, getBrowserStorage, loadState, saveState } from './lib/storage';
import {
  buildYearCalendar,
  getVacationSummary,
  sanitizeSelection,
  sanitizeSelectionForYear,
  toggleSelectedDay,
} from './lib/vacation';
import type { AppState, Notice, StateCode } from './types';

const EMPTY_DAYS: string[] = [];

export default function App() {
  const [storage] = useState<Storage | null>(() => getBrowserStorage());
  const [calendarId] = useState(() => getOrCreateCalendarId(storage));
  const [currentYear] = useState(() => new Date().getFullYear());
  // Immer Vorjahr, aktuelles Jahr und die nächsten zwei Jahre.
  const [planningYears] = useState(() => getPlanningYears(currentYear));
  const [initialLoad] = useState(() => loadState(storage, currentYear, planningYears));
  const [state, setState] = useState<AppState>(initialLoad.state);
  const [storageAvailable, setStorageAvailable] = useState(initialLoad.storageAvailable);
  const [notice, setNotice] = useState<Notice | null>(
    initialLoad.warning ? { kind: 'warning', text: initialLoad.warning } : null,
  );
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    if (!storageAvailable) {
      return;
    }
    if (!saveState(storage, state)) {
      setStorageAvailable(false);
      setNotice({
        kind: 'warning',
        text: 'Die Planung konnte nicht gespeichert werden. Sie bleibt nur für diese Sitzung erhalten.',
      });
    }
  }, [state, storage, storageAvailable]);

  const {
    primaryIndex,
    schoolRegions,
    dataInfo,
    syncing,
    syncFailed,
  } = useHolidayData(state.primaryState, state.schoolStates, planningYears);

  // Entfernt Markierungen, die durch Wechsel des Hauptbundeslands oder aktualisierte
  // Feiertagsdaten keine Arbeitstage mehr sind. Ferien-Bundesländer lösen das nicht aus.
  useEffect(() => {
    if (!primaryIndex || !state.primaryState) {
      return;
    }
    let removed = 0;
    const nextSelected: Record<string, string[]> = {};
    for (const [year, dates] of Object.entries(state.selectedDaysByYear)) {
      const kept = sanitizeSelection(dates, primaryIndex);
      removed += dates.length - kept.length;
      if (kept.length > 0) {
        nextSelected[year] = kept;
      }
    }
    if (removed > 0) {
      setState((previous) => ({ ...previous, selectedDaysByYear: nextSelected }));
      setNotice({
        kind: 'info',
        text:
          removed === 1
            ? `1 markierter Tag war in ${primaryIndex.stateName} ein Feiertag und wurde entfernt.`
            : `${removed} markierte Tage waren in ${primaryIndex.stateName} Feiertage und wurden entfernt.`,
      });
    }
    // Nur auf Änderungen des Feiertagsindex des Hauptbundeslands reagieren.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryIndex]);

  const year = state.selectedYear;
  const yearKey = String(year);
  const selectedForYear = state.selectedDaysByYear[yearKey] ?? EMPTY_DAYS;
  const entitlement = state.entitlementByYear[yearKey] ?? DEFAULT_ENTITLEMENT;

  const months = useMemo(
    () =>
      primaryIndex ? buildYearCalendar(year, primaryIndex, schoolRegions, selectedForYear) : [],
    [year, primaryIndex, schoolRegions, selectedForYear],
  );

  const summary = useMemo(
    () =>
      primaryIndex ? getVacationSummary(entitlement, selectedForYear, primaryIndex) : null,
    [entitlement, selectedForYear, primaryIndex],
  );

  const selectedWorkingDays = useMemo(
    () =>
      primaryIndex
        ? sanitizeSelectionForYear(selectedForYear, year, primaryIndex)
        : EMPTY_DAYS,
    [selectedForYear, year, primaryIndex],
  );

  const publicHolidaysOfYear = useMemo(
    () => (primaryIndex ? getPublicHolidaysForYear(primaryIndex, year) : []),
    [primaryIndex, year],
  );

  function handleStart(code: StateCode) {
    setState((previous) => ({ ...previous, primaryState: code, schoolStates: [code] }));
  }

  function handleYearChange(nextYear: number) {
    setState((previous) => ({ ...previous, selectedYear: nextYear }));
    setNotice((previous) => (previous?.kind === 'info' ? null : previous));
  }

  function handlePrimaryStateChange(code: StateCode) {
    if (code === state.primaryState) {
      return;
    }
    setState((previous) => {
      let schoolStates = previous.schoolStates;
      if (previous.primaryState && schoolStates.includes(previous.primaryState)) {
        // Bisheriges Hauptland war als Ferienland gewählt: durch das neue ersetzen.
        schoolStates = schoolStates.map((item) => (item === previous.primaryState ? code : item));
      } else if (!schoolStates.includes(code) && schoolStates.length < MAX_SCHOOL_STATES) {
        schoolStates = [...schoolStates, code];
      }
      schoolStates = [...new Set(schoolStates)].slice(0, MAX_SCHOOL_STATES);
      return { ...previous, primaryState: code, schoolStates };
    });
    setNotice((previous) => (previous?.kind === 'info' ? null : previous));
  }

  function handleAddSchoolState(code: StateCode) {
    setState((previous) => {
      if (
        previous.schoolStates.includes(code) ||
        previous.schoolStates.length >= MAX_SCHOOL_STATES
      ) {
        return previous;
      }
      return { ...previous, schoolStates: [...previous.schoolStates, code] };
    });
  }

  function handleRemoveSchoolState(code: StateCode) {
    setState((previous) => ({
      ...previous,
      schoolStates: previous.schoolStates.filter((item) => item !== code),
    }));
  }

  function handleEntitlementChange(value: number) {
    setState((previous) => ({
      ...previous,
      entitlementByYear: {
        ...previous.entitlementByYear,
        [String(previous.selectedYear)]: value,
      },
    }));
  }

  function handleToggleDay(iso: string) {
    if (!primaryIndex) {
      return;
    }
    setState((previous) => {
      const key = String(previous.selectedYear);
      const current = previous.selectedDaysByYear[key] ?? EMPTY_DAYS;
      const next = toggleSelectedDay(current, iso, primaryIndex);
      const selectedDaysByYear = { ...previous.selectedDaysByYear };
      if (next.length === 0) {
        delete selectedDaysByYear[key];
      } else {
        selectedDaysByYear[key] = next;
      }
      return { ...previous, selectedDaysByYear };
    });
  }

  function handleResetConfirm() {
    setConfirmResetOpen(false);
    setState((previous) => {
      const selectedDaysByYear = { ...previous.selectedDaysByYear };
      delete selectedDaysByYear[String(previous.selectedYear)];
      return { ...previous, selectedDaysByYear };
    });
    setNotice({ kind: 'info', text: `Die Planung für ${year} wurde zurückgesetzt.` });
  }

  function handleIcsExport() {
    if (!primaryIndex || selectedWorkingDays.length === 0) {
      return;
    }
    const blocks = groupVacationBlocks(selectedWorkingDays);
    const ics = buildVacationIcs({
      year,
      calendarId,
      stateName: primaryIndex.stateName,
      schoolStateNames: schoolRegions.map((region) => region.name),
      vacationDates: selectedWorkingDays,
    });
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `urlaub-${year}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setNotice({
      kind: 'info',
      text: `ICS-Datei mit ${
        blocks.length === 1 ? '1 Termin' : `${blocks.length} Terminen`
      } (${selectedWorkingDays.length} ${
        selectedWorkingDays.length === 1 ? 'Urlaubstag' : 'Urlaubstagen'
      }) exportiert.`,
    });
  }

  function handlePrint() {
    window.print();
  }

  if (!state.primaryState || !primaryIndex || !summary) {
    return <Onboarding onStart={handleStart} />;
  }

  const stateName = primaryIndex.stateName;

  return (
    <>
      <div className="app-shell">
        <header className="topbar">
          <Brand />
          <span className="topbar__badge">Lokal &amp; ohne Anmeldung</span>
        </header>

        <main className="app-main">
          <section className="page-intro" aria-labelledby="page-title">
            <p className="eyebrow">
              {stateName} · {year}
            </p>
            <h1 id="page-title">Dein Urlaubsjahr auf einen Blick.</h1>
            <p className="page-intro__lead">
              Markiere Arbeitstage als Urlaub – Feiertage richten sich nach deinem Hauptbundesland,
              Schulferien werden für bis zu vier Länder markiert.
            </p>
          </section>

          <SettingsBar
            year={year}
            supportedYears={planningYears}
            onYearChange={handleYearChange}
            primaryState={state.primaryState}
            onPrimaryStateChange={handlePrimaryStateChange}
            schoolStates={state.schoolStates}
            onAddSchoolState={handleAddSchoolState}
            onRemoveSchoolState={handleRemoveSchoolState}
            entitlement={entitlement}
            onEntitlementChange={handleEntitlementChange}
            selectedCount={selectedWorkingDays.length}
            onExportIcs={handleIcsExport}
            onPrint={handlePrint}
            onReset={() => setConfirmResetOpen(true)}
            syncing={syncing}
            syncFailed={syncFailed}
            dataInfo={dataInfo}
          />

          {!syncing && dataInfo.origin === 'none' && (
            <div className="notice notice--warning" role="alert">
              <p>
                Feiertags- und Feriendaten konnten nicht geladen werden. Bitte Internetverbindung
                prüfen. Ohne Daten werden keine Feiertage und Schulferien markiert; markierte
                Urlaubstage bleiben erhalten.
              </p>
            </div>
          )}

          {notice && (
            <div
              className={`notice notice--${notice.kind}`}
              role={notice.kind === 'warning' ? 'alert' : 'status'}
            >
              <p>{notice.text}</p>
              <button
                type="button"
                className="notice__close"
                onClick={() => setNotice(null)}
                aria-label="Hinweis schließen"
              >
                <CloseIcon width={16} height={16} />
              </button>
            </div>
          )}

          <Summary summary={summary} year={year} />

          <Legend schoolRegions={schoolRegions} />

          <section className="calendar-section" aria-label={`Kalender ${year}`}>
            <div className="calendar-grid">
              {months.map((month) => (
                <MonthCard
                  key={month.monthIndex}
                  month={month}
                  year={year}
                  onToggle={handleToggleDay}
                />
              ))}
            </div>
          </section>

          <footer className="site-footer">
            <p>Deine Planung wird nur lokal in diesem Browser gespeichert.</p>
            <p>
              Feiertage und Schulferien: OpenHolidays API, beim Start geladen und lokal
              zwischengespeichert · Feiertage auf Landesebene (Hauptbundesland), Schulferien der
              ausgewählten Länder; kommunale Sonderregelungen sind nicht berücksichtigt.
            </p>
          </footer>
        </main>
      </div>

      <PrintView
        year={year}
        stateName={stateName}
        schoolRegions={schoolRegions}
        months={months}
        summary={summary}
        selectedDays={selectedWorkingDays}
        publicHolidays={publicHolidaysOfYear}
        dataInfo={dataInfo}
      />

      <ConfirmDialog
        open={confirmResetOpen}
        title={`Planung für ${year} zurücksetzen?`}
        description={`Alle ${selectedWorkingDays.length} markierten ${
          selectedWorkingDays.length === 1 ? 'Urlaubstag' : 'Urlaubstage'
        } im Jahr ${year} werden entfernt. Hauptbundesland, Ferien-Bundesländer und Urlaubsanspruch bleiben erhalten.`}
        confirmLabel="Planung zurücksetzen"
        onConfirm={handleResetConfirm}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </>
  );
}
