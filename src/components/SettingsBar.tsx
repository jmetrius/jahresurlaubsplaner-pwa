import { useEffect, useState } from 'react';
import type { HolidayDataInfo } from '../hooks/useHolidayData';
import { formatNumericDate } from '../lib/dates';
import {
  MAX_SCHOOL_STATES,
  SCHOOL_COLOR_SLOTS,
  STATE_INFOS,
  getStateName,
  getStateShortName,
  isStateCode,
} from '../lib/holidays';
import { MAX_ENTITLEMENT, MIN_ENTITLEMENT, clampEntitlement } from '../lib/storage';
import type { StateCode } from '../types';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  PrinterIcon,
  RotateCcwIcon,
} from './Icons';

interface SettingsBarProps {
  year: number;
  supportedYears: readonly number[];
  onYearChange: (year: number) => void;
  primaryState: StateCode;
  onPrimaryStateChange: (code: StateCode) => void;
  schoolStates: readonly StateCode[];
  onAddSchoolState: (code: StateCode) => void;
  onRemoveSchoolState: (code: StateCode) => void;
  entitlement: number;
  onEntitlementChange: (value: number) => void;
  selectedCount: number;
  onExportIcs: () => void;
  onPrint: () => void;
  onReset: () => void;
  syncing: boolean;
  syncFailed: boolean;
  dataInfo: HolidayDataInfo;
}

interface EntitlementInputProps {
  value: number;
  year: number;
  onChange: (value: number) => void;
}

function EntitlementInput({ value, year, onChange }: EntitlementInputProps) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value, year]);

  function commit() {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isFinite(parsed)) {
      const clamped = clampEntitlement(parsed);
      setDraft(String(clamped));
      onChange(clamped);
    } else {
      setDraft(String(value));
    }
  }

  return (
    <div className="input-wrap">
      <input
        id="entitlement-input"
        type="number"
        inputMode="numeric"
        min={MIN_ENTITLEMENT}
        max={MAX_ENTITLEMENT}
        step={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          }
        }}
        aria-describedby="entitlement-hint"
      />
      <span className="input-suffix" aria-hidden="true">
        Tage
      </span>
    </div>
  );
}

function getStatusText(
  syncing: boolean,
  syncFailed: boolean,
  dataInfo: HolidayDataInfo,
): string {
  const date = dataInfo.fetchedAt ? formatNumericDate(dataInfo.fetchedAt) : null;
  if (syncing) {
    return 'Feiertage und Schulferien werden aktualisiert …';
  }
  if (syncFailed) {
    return date ? `Offline – Datenstand ${date}` : 'Offline – keine Feiertagsdaten geladen';
  }
  if (dataInfo.origin === 'live' && date) {
    return `Daten automatisch aktualisiert am ${date}`;
  }
  if (dataInfo.origin === 'cache' && date) {
    return `Datenstand ${date} (zwischengespeichert)`;
  }
  if (dataInfo.origin === 'none') {
    return 'Keine Feiertagsdaten geladen';
  }
  return 'Feiertagsdaten werden geladen …';
}

export function SettingsBar({
  year,
  supportedYears,
  onYearChange,
  primaryState,
  onPrimaryStateChange,
  schoolStates,
  onAddSchoolState,
  onRemoveSchoolState,
  entitlement,
  onEntitlementChange,
  selectedCount,
  onExportIcs,
  onPrint,
  onReset,
  syncing,
  syncFailed,
  dataInfo,
}: SettingsBarProps) {
  const yearIndex = supportedYears.indexOf(year);
  const previousYear = yearIndex > 0 ? supportedYears[yearIndex - 1] : undefined;
  const nextYear =
    yearIndex >= 0 && yearIndex < supportedYears.length - 1
      ? supportedYears[yearIndex + 1]
      : undefined;
  const statusText = getStatusText(syncing, syncFailed, dataInfo);
  const dataUnavailable = dataInfo.origin === 'none';

  const availableStates = STATE_INFOS.filter((state) => !schoolStates.includes(state.code));
  const atLimit = schoolStates.length >= MAX_SCHOOL_STATES;

  return (
    <section className="settings-panel" aria-label="Einstellungen und Export">
      <div className="settings-panel__main">
        <div className="settings-fields">
          <div className="field field--year">
            <label className="field__label" htmlFor="year-select">
              Jahr
            </label>
            <div className="year-stepper">
              <button
                type="button"
                className="icon-btn"
                onClick={() => previousYear !== undefined && onYearChange(previousYear)}
                disabled={previousYear === undefined}
                aria-label={
                  previousYear !== undefined ? `Vorheriges Jahr: ${previousYear}` : 'Kein vorheriges Jahr'
                }
              >
                <ChevronLeftIcon width={18} height={18} />
              </button>
              <div className="select-wrap select-wrap--year">
                <select
                  id="year-select"
                  value={year}
                  onChange={(event) => onYearChange(Number(event.target.value))}
                >
                  {supportedYears.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => nextYear !== undefined && onYearChange(nextYear)}
                disabled={nextYear === undefined}
                aria-label={nextYear !== undefined ? `Nächstes Jahr: ${nextYear}` : 'Kein nächstes Jahr'}
              >
                <ChevronRightIcon width={18} height={18} />
              </button>
            </div>
          </div>

          <div className="field field--state">
            <label className="field__label" htmlFor="state-select">
              Hauptbundesland (Feiertage)
            </label>
            <div className="select-wrap">
              <select
                id="state-select"
                value={primaryState}
                onChange={(event) => {
                  if (isStateCode(event.target.value)) {
                    onPrimaryStateChange(event.target.value);
                  }
                }}
              >
                {STATE_INFOS.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field field--entitlement">
            <label className="field__label" htmlFor="entitlement-input">
              Urlaubstage pro Jahr
            </label>
            <EntitlementInput value={entitlement} year={year} onChange={onEntitlementChange} />
            <span id="entitlement-hint" className="sr-only">
              Ganze Zahl zwischen {MIN_ENTITLEMENT} und {MAX_ENTITLEMENT}. Standardwert ist 30.
            </span>
          </div>
        </div>

        <div className="settings-actions">
          <button type="button" className="btn btn--primary" onClick={onPrint}>
            <PrinterIcon width={18} height={18} />
            PDF / Drucken
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onExportIcs}
            disabled={selectedCount === 0}
            title={
              selectedCount === 0
                ? 'Markiere zuerst mindestens einen Urlaubstag.'
                : `Urlaubstage als ICS-Kalender exportieren (${selectedCount})`
            }
          >
            <DownloadIcon width={18} height={18} />
            ICS exportieren
          </button>
        </div>
      </div>

      <div className="school-states">
        <div className="school-states__head">
          <span className="field__label" id="school-states-label">
            Schulferien markieren für
          </span>
          <span className="school-states__count">
            {schoolStates.length} von {MAX_SCHOOL_STATES} Bundesländern
          </span>
        </div>

        <div
          className="school-states__controls"
          role="group"
          aria-labelledby="school-states-label"
        >
          {schoolStates.map((code, index) => {
            const colorSlot = SCHOOL_COLOR_SLOTS[index];
            const name = getStateName(code);
            return (
              <span key={code} className={`state-chip state-chip--${colorSlot}`}>
                <span className="state-chip__dot" aria-hidden="true" />
                <span className="state-chip__short">{getStateShortName(code)}</span>
                <span className="state-chip__name">{name}</span>
                <button
                  type="button"
                  className="state-chip__remove"
                  onClick={() => onRemoveSchoolState(code)}
                  aria-label={`${name} als Ferien-Bundesland entfernen`}
                  title="Entfernen"
                >
                  <CloseIcon width={13} height={13} />
                </button>
              </span>
            );
          })}

          {schoolStates.length === 0 && (
            <span className="school-states__empty">Keine Schulferien markiert.</span>
          )}

          <div className={`select-wrap select-wrap--add${atLimit ? ' is-disabled' : ''}`}>
            <select
              id="school-state-add"
              aria-label="Ferien-Bundesland hinzufügen"
              value=""
              disabled={atLimit || availableStates.length === 0}
              onChange={(event) => {
                const value = event.target.value;
                if (isStateCode(value)) {
                  onAddSchoolState(value);
                }
              }}
            >
              <option value="">
                {atLimit ? 'Maximal 4 Ferienländer ausgewählt' : 'Bundesland hinzufügen …'}
              </option>
              {availableStates.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name} ({state.shortName})
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="school-states__hint">
          Bis zu {MAX_SCHOOL_STATES} Länder gleichzeitig. Feiertage und Urlaubszählung richten sich
          weiterhin nur nach dem Hauptbundesland.
        </p>
      </div>

      <div className="settings-panel__meta">
        <p
          className={`data-status${syncFailed || dataUnavailable ? ' data-status--offline' : ''}`}
          aria-live="polite"
        >
          <span
            className={`status-dot${syncing ? ' status-dot--pulse' : ''}${syncFailed || dataUnavailable ? ' status-dot--offline' : ''}`}
            aria-hidden="true"
          />
          {statusText}
        </p>
        <button
          type="button"
          className="btn-text"
          onClick={onReset}
          disabled={selectedCount === 0}
          title={selectedCount === 0 ? 'Keine markierten Tage vorhanden.' : undefined}
        >
          <RotateCcwIcon width={15} height={15} />
          Planung zurücksetzen
        </button>
      </div>
    </section>
  );
}
