import type { HolidayDataInfo } from '../hooks/useHolidayData';
import {
  WEEKDAY_SHORT,
  formatDateRangeCompact,
  formatNumericDate,
  formatShortWeekdayDate,
  getMonthIndex,
} from '../lib/dates';
import { getSchoolHolidaysForYear } from '../lib/holidays';
import type { SchoolRegion } from '../lib/holidays';
import type { VacationSummary } from '../lib/vacation';
import type { MonthData } from '../lib/vacation';
import type { PublicHoliday } from '../types';

interface PrintViewProps {
  year: number;
  /** Hauptbundesland (Feiertage). */
  stateName: string;
  schoolRegions: readonly SchoolRegion[];
  months: MonthData[];
  summary: VacationSummary;
  selectedDays: readonly string[];
  publicHolidays: readonly PublicHoliday[];
  dataInfo: HolidayDataInfo;
}

function originLabel(origin: HolidayDataInfo['origin']): string {
  if (origin === 'live') return 'automatisch aktualisiert';
  if (origin === 'cache') return 'aus lokalem Cache';
  return 'keine Daten geladen';
}

function printDayClasses(
  isWeekend: boolean,
  isHoliday: boolean,
  isSchool: boolean,
  isVacation: boolean,
): string {
  const classes = ['p-day'];
  if (isWeekend) classes.push('p-day--weekend');
  if (isHoliday) classes.push('p-day--holiday');
  if (isSchool) classes.push('p-day--school');
  if (isVacation) classes.push('p-day--vacation');
  return classes.join(' ');
}

export function PrintView({
  year,
  stateName,
  schoolRegions,
  months,
  summary,
  selectedDays,
  publicHolidays,
  dataInfo,
}: PrintViewProps) {
  const selectedGroups = months
    .map((month) => ({
      monthIndex: month.monthIndex,
      name: month.name,
      dates: selectedDays.filter((iso) => getMonthIndex(iso) === month.monthIndex),
    }))
    .filter((group) => group.dates.length > 0);

  const schoolLists = schoolRegions.map((region) => ({
    ...region,
    holidays: getSchoolHolidaysForYear(region.index, year),
  }));

  const metaLine = dataInfo.fetchedAt
    ? `Datenstand: ${formatNumericDate(dataInfo.fetchedAt)} (${originLabel(dataInfo.origin)})`
    : 'Keine Feiertags- und Feriendaten geladen (offline)';
  const schoolNamesLine =
    schoolRegions.length > 0
      ? schoolRegions.map((region) => region.shortName).join(', ')
      : 'keine Auswahl';

  const headerMeta = (
    <div className="p-header__meta">
      <span>
        <strong>Feiertage:</strong> {stateName}
      </span>
      <span>
        <strong>Schulferien:</strong> {schoolNamesLine}
      </span>
      <span>{metaLine}</span>
    </div>
  );

  return (
    <div className="print-view" aria-hidden="true">
      <section className="print-page print-page--calendar">
        <header className="p-header">
          <div className="p-header__title">
            <span className="p-brand">Jahresurlaub-Planer</span>
            <h1>Urlaubsplan {year}</h1>
          </div>
          {headerMeta}
        </header>

        <div className="p-summary">
          <div className="p-summary__item">
            <span>Anspruch</span>
            <strong>{summary.entitlement}</strong>
          </div>
          <div className="p-summary__item">
            <span>Verplant</span>
            <strong>{summary.used}</strong>
          </div>
          <div className={`p-summary__item${summary.overBy > 0 ? ' is-over' : ''}`}>
            <span>{summary.overBy > 0 ? 'Über dem Anspruch' : 'Verbleibend'}</span>
            <strong>{summary.overBy > 0 ? summary.overBy : summary.remaining}</strong>
          </div>
        </div>

        <div className="p-months">
          {months.map((month) => (
            <section key={month.monthIndex} className="p-month">
              <h2>{month.name}</h2>
              <div className="p-weekdays">
                {WEEKDAY_SHORT.map((weekday) => (
                  <span key={weekday}>{weekday}</span>
                ))}
              </div>
              <div className="p-days">
                {month.weeks.flat().map((day, index) => {
                  if (!day) {
                    return <div key={`empty-${index}`} className="p-day p-day--empty" />;
                  }
                  const schoolSlots = [
                    ...new Map(
                      day.schoolHolidays.map((mark) => [mark.stateCode, mark.colorSlot]),
                    ).values(),
                  ];
                  return (
                    <div
                      key={day.iso}
                      className={printDayClasses(
                        day.isWeekend,
                        day.publicHoliday !== undefined,
                        schoolSlots.length > 0,
                        day.isSelected,
                      )}
                    >
                      <span className="p-day__num">{day.day}</span>
                      {schoolSlots.length > 0 && (
                        <span className="p-day__schools">
                          {schoolSlots.map((slot) => (
                            <span key={slot} className={`p-school-bar p-school-bar--${slot}`} />
                          ))}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <footer className="p-footer p-footer--calendar">
          <div className="p-legend">
            <span className="p-legend__item">
              <span className="p-swatch p-swatch--vacation" /> Urlaubstag
            </span>
            <span className="p-legend__item">
              <span className="p-swatch p-swatch--holiday" /> Feiertag
            </span>
            {schoolRegions.map((region) => (
              <span
                key={region.code}
                className="p-legend__item"
                title={`Schulferien ${region.name}`}
              >
                <span
                  className={`p-swatch p-swatch--school p-swatch--${region.colorSlot}`}
                />{' '}
                Schulferien {region.shortName}
              </span>
            ))}
            <span className="p-legend__item">
              <span className="p-swatch p-swatch--weekend" /> Wochenende
            </span>
          </div>
          <p className="p-note">
            Feiertage (Hauptbundesland) und Schulferien (ausgewählte Länder) auf Landesebene;
            kommunale Sonderregelungen sind nicht berücksichtigt. Quelle: OpenHolidays API.
          </p>
        </footer>
      </section>

      <section className="print-page print-page--details">
        <header className="p-header p-header--compact">
          <div className="p-header__title">
            <span className="p-brand">Jahresurlaub-Planer</span>
            <h1>Urlaubsplan {year} – Übersicht</h1>
          </div>
          {headerMeta}
        </header>

        <div className="p-details">
          <section className="p-details__block">
            <h2>
              Markierte Urlaubstage <span>({summary.used})</span>
            </h2>
            {selectedGroups.length > 0 ? (
              <div className="p-selected">
                {selectedGroups.map((group) => (
                  <div key={group.monthIndex} className="p-selected__row">
                    <span className="p-selected__month">{group.name}</span>
                    <span className="p-selected__dates">
                      {group.dates.map((iso) => formatShortWeekdayDate(iso)).join(' · ')}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="p-empty">Für {year} sind keine Urlaubstage markiert.</p>
            )}
          </section>

          <section className="p-details__block">
            <h2>Feiertage in {stateName}</h2>
            <ul className="p-list">
              {publicHolidays.map((holiday) => (
                <li key={`${holiday.date}-${holiday.name}`}>
                  <span className="p-list__date">{formatShortWeekdayDate(holiday.date)}</span>
                  {holiday.name}
                </li>
              ))}
            </ul>
          </section>

          {schoolLists.length > 0 && (
            <section className="p-details__block">
              <h2>Schulferien</h2>
              <div
                className={`p-school-grid${schoolLists.length === 1 ? ' p-school-grid--single' : ''}`}
              >
                {schoolLists.map((region) => (
                  <div key={region.code} className="p-school-col">
                    <h3 className="p-school-col__title">
                      <span
                        className={`p-dot p-dot--${region.colorSlot}`}
                        aria-hidden="true"
                      />
                      {region.name}
                    </h3>
                    {region.holidays.length > 0 ? (
                      <ul className="p-list p-list--single">
                        {region.holidays.map((period) => (
                          <li key={period.id}>
                            <span className="p-list__date">
                              {formatDateRangeCompact(period.start, period.end)}
                            </span>
                            <span>{period.name}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="p-empty">Keine Ferien im Jahr {year}.</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <footer className="p-footer p-footer--details">
          <p className="p-note">
            Feiertage (Hauptbundesland) und Schulferien (ausgewählte Länder) auf Landesebene;
            kommunale Sonderregelungen sind nicht berücksichtigt. Quelle: OpenHolidays API ·
            Erstellt mit dem Jahresurlaub-Planer.
          </p>
        </footer>
      </section>
    </div>
  );
}
