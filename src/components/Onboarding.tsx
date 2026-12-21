import { useState, type FormEvent } from 'react';
import { STATE_INFOS, isStateCode } from '../lib/holidays';
import type { StateCode } from '../types';
import { Brand } from './Brand';
import { ArrowRightIcon, CheckIcon } from './Icons';

interface OnboardingProps {
  onStart: (code: StateCode) => void;
}

const FEATURES = [
  'Feiertage des Hauptbundeslands und Schulferien für bis zu vier Länder im Blick',
  'Urlaubstage per Klick planen und Resturlaub sofort sehen',
  'Planung als ICS-Kalender oder PDF exportieren',
];

export function Onboarding({ onStart }: OnboardingProps) {
  const [selected, setSelected] = useState<StateCode | ''>('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isStateCode(selected)) {
      onStart(selected);
    }
  }

  return (
    <main className="onboarding">
      <div className="onboarding__card">
        <Brand />

        <div className="onboarding__intro">
          <p className="eyebrow">Dein Jahr. Deine freien Tage.</p>
          <h1>Plane deinen Jahresurlaub entspannt.</h1>
          <p className="onboarding__lead">
            Wähle dein Hauptbundesland für die Feiertage und markiere im Kalender, wann du frei
            hast. Schulferien kannst du anschließend für bis zu vier Bundesländer gleichzeitig
            einblenden.
          </p>
        </div>

        <ul className="onboarding__features">
          {FEATURES.map((feature) => (
            <li key={feature}>
              <span className="feature-check" aria-hidden="true">
                <CheckIcon width={15} height={15} />
              </span>
              {feature}
            </li>
          ))}
        </ul>

        <form className="onboarding__form" onSubmit={handleSubmit}>
          <label htmlFor="onboarding-state">Welches ist dein Hauptbundesland (Feiertage)?</label>
          <div className="onboarding__form-row">
            <div className="select-wrap">
              <select
                id="onboarding-state"
                value={selected}
                onChange={(event) => {
                  const value = event.target.value;
                  setSelected(isStateCode(value) ? value : '');
                }}
                autoFocus
              >
                <option value="">Bundesland auswählen …</option>
                {STATE_INFOS.map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn--primary btn--large" disabled={!selected}>
              Planung starten
              <ArrowRightIcon width={18} height={18} />
            </button>
          </div>
        </form>

        <p className="onboarding__note">
          Deine Planung bleibt lokal in diesem Browser. Feiertage und Schulferien werden beim Start
          automatisch aktualisiert. Das Hauptbundesland wird als erstes Ferienland übernommen und
          kann später angepasst werden.
        </p>
      </div>
    </main>
  );
}
