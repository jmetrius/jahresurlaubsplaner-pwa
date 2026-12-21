import { formatLongDate } from '../lib/dates';
import type { DayInfo } from '../lib/vacation';

interface DayCellProps {
  day: DayInfo;
  onToggle: (iso: string) => void;
}

function getDayLabel(day: DayInfo): string {
  const parts: string[] = [formatLongDate(day.iso)];

  if (day.publicHoliday) {
    parts.push(`Feiertag: ${day.publicHoliday}`);
  }
  if (day.schoolHolidays.length > 0) {
    const schoolLabels = [
      ...new Set(day.schoolHolidays.map((mark) => `${mark.holidayName} (${mark.shortName})`)),
    ];
    parts.push(`Schulferien: ${schoolLabels.join(', ')}`);
  }
  if (day.isWeekend) {
    parts.push('Wochenende');
  }

  if (day.isWorkingDay) {
    parts.push(day.isSelected ? 'als Urlaubstag markiert' : 'Arbeitstag, als Urlaubstag auswählbar');
  }

  return parts.join(', ');
}

export function DayCell({ day, onToggle }: DayCellProps) {
  const label = getDayLabel(day);
  const classes = ['day'];
  if (day.isWeekend) classes.push('day--weekend');
  if (day.publicHoliday) classes.push('day--holiday');
  if (day.schoolHolidays.length > 0) classes.push('day--school');
  if (day.isSelected) classes.push('day--selected');
  if (!day.isWorkingDay) classes.push('day--disabled');

  const schoolColors = [
    ...new Map(day.schoolHolidays.map((mark) => [mark.stateCode, mark.colorSlot])).values(),
  ];

  return (
    <button
      type="button"
      className={classes.join(' ')}
      onClick={() => onToggle(day.iso)}
      disabled={!day.isWorkingDay}
      aria-label={label}
      aria-pressed={day.isWorkingDay ? day.isSelected : undefined}
      title={label}
    >
      <span className="day__number">{day.day}</span>
      <span className="day__markers" aria-hidden="true">
        {day.isSelected && <span className="day__check">✓</span>}
        {day.publicHoliday && <span className="day__holiday-mark" />}
        {schoolColors.map((slot) => (
          <span key={slot} className={`day__school-mark day__school-mark--${slot}`} />
        ))}
      </span>
    </button>
  );
}
