import { CalendarIcon } from './Icons';

export function Brand() {
  return (
    <div className="brand">
      <span className="brand__mark" aria-hidden="true">
        <CalendarIcon width={22} height={22} />
      </span>
      <span className="brand__text">
        <span className="brand__name">Jahresurlaub</span>
        <span className="brand__sub">Planer</span>
      </span>
    </div>
  );
}
