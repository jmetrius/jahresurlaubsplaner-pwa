import type { SchoolRegion } from '../lib/holidays';

interface LegendProps {
  schoolRegions: readonly SchoolRegion[];
}

export function Legend({ schoolRegions }: LegendProps) {
  return (
    <section className="legend" aria-label="Legende und Bedienhinweis">
      <ul className="legend__list">
        <li>
          <span className="legend__swatch legend__swatch--vacation" aria-hidden="true">
            ✓
          </span>
          Urlaubstag
        </li>
        <li>
          <span className="legend__swatch legend__swatch--holiday" aria-hidden="true">
            <span className="legend__diamond" />
          </span>
          Feiertag
        </li>
        {schoolRegions.map((region) => (
          <li key={region.code} title={`Schulferien ${region.name}`}>
            <span
              className={`legend__swatch legend__swatch--school legend__swatch--${region.colorSlot}`}
              aria-hidden="true"
            >
              <span className="legend__bar" />
            </span>
            Schulferien {region.shortName}
          </li>
        ))}
        <li>
          <span className="legend__swatch legend__swatch--weekend" aria-hidden="true" />
          Wochenende
        </li>
      </ul>
      <p className="legend__hint">Klicke auf einen Arbeitstag, um ihn als Urlaubstag zu markieren.</p>
    </section>
  );
}
