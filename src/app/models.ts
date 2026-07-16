/** A single punch-in -> punch-out session. `punchOut` is null while active. */
export interface Session {
  punchIn: string; // ISO timestamp
  punchOut: string | null; // ISO timestamp, null = currently active
}

/** All sessions for one calendar day, keyed by 'YYYY-MM-DD'. */
export interface DayRecord {
  date: string; // 'YYYY-MM-DD'
  sessions: Session[];
}

/** Storage shape: map of date -> DayRecord. */
export type AttendanceStore = Record<string, DayRecord>;

export const DAILY_TARGET_MINUTES = 8 * 60 + 30; // 8h 30m

export interface DaySummary {
  date: string;
  firstPunchIn: string | null;
  lastPunchOut: string | null;
  totalWorkingMinutes: number; // last punch out - first punch in
  breakMinutes: number; // sum of gaps between sessions
  effectiveMinutes: number; // sum of session durations
  remainingMinutes: number; // target - effective, floored at 0
  targetMet: boolean;
  isActive: boolean; // true if there's an open session
}
