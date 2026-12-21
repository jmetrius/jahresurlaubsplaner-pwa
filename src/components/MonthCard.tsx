import { WEEKDAY_SHORT, formatDateRangeCompact, formatDayMonth } from '../lib/dates';
import type { MonthData } from '../lib/vacation';
import { DayCell } from './DayCell';

interface MonthCardProps {
  month: MonthData;
  year: number;
  onToggle: (iso: string) => void;
}

export function MonthCard({ month, year, onToggle }: MonthCardProps) {
  const titleId = `month-title-${year}-${month.monthIndex}`;
  const flatDays = month.weeks.flat();

  return (
    <article className="month-card" aria-labelledby={titleId}>
      <header className="month-card__header">
        <h2 id={titleId} className="month-card__title">
          {month.name}
        </h2>
        {month.selectedCount > 0 && (
          <span className="month-badge">
            <span className="month-badge__dot" aria-hidden="true" />
            {month.selectedCount} {month.selectedCount === 1 ? 'Tag' : 'Tage'} Urlaub
          </span>
        )}
      </header>

      <div className="weekday-row" aria-hidden="true">
        {WEEKDAY_SHORT.map((weekday) => (
          <span key={weekday} className={weekday === 'Sa' || weekday === 'So' ? 'is-weekend' : undefined}>
            {weekday}
          </span>
        ))}
      </div>

      <div className="days-grid" role="group" aria-label={`${month.name} ${year}`}>
        {flatDays.map((day, index) =>
          day ? (
            <DayCell key={day.iso} day={day} onToggle={onToggle} />
          ) : (
            <span key={`empty-${index}`} className="day day--empty" aria-hidden="true" />
          ),
        )}
      </div>

      {(month.publicHolidays.length > 0 || month.schoolHolidays.length > 0) && (
        <footer className="month-notes">
          {month.publicHolidays.length > 0 && (
            <div className="month-notes__group">
              <p className="month-notes__label">
                <span className="note-swatch note-swatch--holiday" aria-hidden="true" />
                Feiertage
              </p>
              <ul className="month-notes__list">
                {month.publicHolidays.map((holiday) => (
                  <li key={`${holiday.date}-${holiday.name}`}>
                    <span className="month-notes__date">{formatDayMonth(holiday.date)}</span>
                    {holiday.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {month.schoolHolidays.length > 0 && (
            <div className="month-notes__group">
              <p className="month-notes__label">
                <span className="note-swatch note-swatch--school" aria-hidden="true" />
                Schulferien
              </p>
              <ul className="month-notes__list">
                {month.schoolHolidays.map((period) => (
                  <li key={`${period.stateCode}-${period.id}`}>
                    <span
                      className={`note-swatch note-swatch--school note-swatch--${period.colorSlot}`}
                      aria-hidden="true"
                    />
                    <span className="month-notes__state" title={period.stateName}>
                      {period.shortName}
                    </span>
                    <span>{period.name}</span>
                    <span className="month-notes__range">
                      {formatDateRangeCompact(period.start, period.end)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </footer>
      )}
    </article>
  );
}
