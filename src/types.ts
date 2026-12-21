export type StateCode =
  | 'DE-BW'
  | 'DE-BY'
  | 'DE-BE'
  | 'DE-BB'
  | 'DE-HB'
  | 'DE-HH'
  | 'DE-HE'
  | 'DE-MV'
  | 'DE-NI'
  | 'DE-NW'
  | 'DE-RP'
  | 'DE-SL'
  | 'DE-SN'
  | 'DE-ST'
  | 'DE-SH'
  | 'DE-TH';

export interface StateInfo {
  code: StateCode;
  name: string;
  shortName: string;
}

export interface PublicHoliday {
  date: string;
  name: string;
}

export interface SchoolHoliday {
  id: string;
  name: string;
  start: string;
  end: string;
}

export interface StateHolidayData {
  name: string;
  publicHolidays: PublicHoliday[];
  schoolHolidays: SchoolHoliday[];
}

export interface HolidayData {
  meta: {
    source: string;
    sourceUrl: string;
    fetchedAt: string;
    years: number[];
  };
  states: Record<StateCode, StateHolidayData>;
}

export interface AppState {
  version: 2;
  /** Hauptbundesland: bestimmt Feiertage und Urlaubszählung. */
  primaryState: StateCode | null;
  /** Ferien-Bundesländer (0–4), Reihenfolge bestimmt die Farbe. */
  schoolStates: StateCode[];
  selectedYear: number;
  entitlementByYear: Record<string, number>;
  selectedDaysByYear: Record<string, string[]>;
}

export type NoticeKind = 'info' | 'warning';

export interface Notice {
  kind: NoticeKind;
  text: string;
}
