import type { VacationSummary } from '../lib/vacation';

interface SummaryProps {
  summary: VacationSummary;
  year: number;
}

function dayWord(count: number): string {
  return Math.abs(count) === 1 ? 'Tag' : 'Tage';
}

export function Summary({ summary, year }: SummaryProps) {
  const { entitlement, used, remaining, overBy } = summary;
  const isOver = overBy > 0;
  const usedPercent =
    entitlement > 0 ? Math.min(100, Math.round((used / entitlement) * 100)) : used > 0 ? 100 : 0;

  return (
    <section className="summary" aria-label={`Urlaubsübersicht ${year}`} aria-live="polite">
      <article className="summary-card">
        <p className="summary-card__label">Urlaubsanspruch</p>
        <p className="summary-card__value">
          {entitlement}
          <span>{dayWord(entitlement)}</span>
        </p>
        <p className="summary-card__hint">für {year}</p>
      </article>

      <article className="summary-card">
        <p className="summary-card__label">Verplant</p>
        <p className="summary-card__value">
          {used}
          <span>{dayWord(used)}</span>
        </p>
        <p className="summary-card__hint">an Arbeitstagen markiert</p>
      </article>

      <article className={`summary-card summary-card--remaining${isOver ? ' is-over' : ''}`}>
        <p className="summary-card__label">{isOver ? 'Über dem Anspruch' : 'Verbleibend'}</p>
        <p className="summary-card__value">
          {isOver ? overBy : remaining}
          <span>{dayWord(isOver ? overBy : remaining)}</span>
        </p>
        <p className="summary-card__hint">
          {isOver
            ? `${overBy === 1 ? '1 Tag' : `${overBy} Tage`} mehr geplant als verfügbar`
            : remaining === 0
              ? 'Anspruch vollständig verplant'
              : 'noch für deine Urlaubsplanung frei'}
        </p>
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${usedPercent}%` }} />
        </div>
      </article>
    </section>
  );
}
