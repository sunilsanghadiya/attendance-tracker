import { Injectable, computed, signal } from '@angular/core';
import { AttendanceStore, DAILY_TARGET_MINUTES, DaySummary, DayRecord, Session } from './models';

const STORAGE_KEY = 'attendance-store-v1';

function todayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function endOfDay(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999);
}

function minutesBetween(a: string, b: string): number {
  return Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 60000);
}

@Injectable({ providedIn: 'root' })
export class AttendanceService {
  /** Full store, reactive. */
  private readonly store = signal<AttendanceStore>(this.loadStore());

  /** Ticks every second to drive live calculations for the active session. */
  private readonly clock = signal(new Date());

  constructor() {
    setInterval(() => this.clock.set(new Date()), 1000);
    // Auto-close any dangling session left open from a previous day.
    this.closeStaleSessionsOnLoad();
  }

  readonly now = computed(() => this.clock());

  private readonly currentDateKey = computed(() => todayKey(this.clock()));

  readonly todayRecord = computed<DayRecord>(() => {
    const key = this.currentDateKey();
    return this.store()[key] ?? { date: key, sessions: [] };
  });

  readonly activeSession = computed<Session | null>(() => {
    const sessions = this.todayRecord().sessions;
    const last = sessions[sessions.length - 1];
    return last && last.punchOut === null ? last : null;
  });

  readonly isPunchedIn = computed(() => this.activeSession() !== null);

  readonly summary = computed<DaySummary>(() => this.buildSummary(this.todayRecord(), this.clock()));

  // ---- Public actions ----

  punchIn(): void {
    if (this.isPunchedIn()) return;
    const key = this.currentDateKey();
    const record = this.cloneRecord(this.store()[key] ?? { date: key, sessions: [] });
    record.sessions.push({ punchIn: new Date().toISOString(), punchOut: null });
    this.saveRecord(record);
  }

  punchOut(): void {
    const key = this.currentDateKey();
    const record = this.store()[key];
    if (!record) return;
    const cloned = this.cloneRecord(record);
    const last = cloned.sessions[cloned.sessions.length - 1];
    if (!last || last.punchOut !== null) return;
    last.punchOut = new Date().toISOString();
    this.saveRecord(cloned);
  }

  /** Returns summaries for all recorded days, most recent first. */
  allSummaries(): DaySummary[] {
    const all = this.store();
    return Object.keys(all)
      .sort((a, b) => (a < b ? 1 : -1))
      .map((key) => this.buildSummary(all[key], new Date()));
  }

  allSessions(): { date: string; session: Session }[] {
    const all = this.store();
    const out: { date: string; session: Session }[] = [];
    for (const key of Object.keys(all).sort((a, b) => (a < b ? 1 : -1))) {
      for (const session of all[key].sessions) {
        out.push({ date: key, session });
      }
    }
    return out;
  }

  // ---- Internals ----

  private buildSummary(record: DayRecord, now: Date): DaySummary {
    const sessions = record.sessions;
    if (sessions.length === 0) {
      return {
        date: record.date,
        firstPunchIn: null,
        lastPunchOut: null,
        totalWorkingMinutes: 0,
        breakMinutes: 0,
        effectiveMinutes: 0,
        remainingMinutes: DAILY_TARGET_MINUTES,
        targetMet: false,
        isActive: false,
      };
    }

    const isActive = sessions[sessions.length - 1].punchOut === null;
    const firstPunchIn = sessions[0].punchIn;
    const lastPunchOut = isActive ? now.toISOString() : sessions[sessions.length - 1].punchOut;

    let effectiveMinutes = 0;
    for (const s of sessions) {
      const end = s.punchOut ?? now.toISOString();
      effectiveMinutes += minutesBetween(s.punchIn, end);
    }

    let breakMinutes = 0;
    for (let i = 1; i < sessions.length; i++) {
      const prevOut = sessions[i - 1].punchOut;
      if (prevOut) {
        breakMinutes += minutesBetween(prevOut, sessions[i].punchIn);
      }
    }

    const totalWorkingMinutes = lastPunchOut ? minutesBetween(firstPunchIn, lastPunchOut) : 0;
    const remainingMinutes = Math.max(0, DAILY_TARGET_MINUTES - effectiveMinutes);

    return {
      date: record.date,
      firstPunchIn,
      lastPunchOut,
      totalWorkingMinutes,
      breakMinutes,
      effectiveMinutes,
      remainingMinutes,
      targetMet: effectiveMinutes >= DAILY_TARGET_MINUTES,
      isActive,
    };
  }

  /** If the app was closed while punched in and a new day has started, close out the old session at 23:59:59. */
  private closeStaleSessionsOnLoad(): void {
    const all = this.store();
    const today = todayKey();
    let changed = false;
    const next: AttendanceStore = { ...all };

    for (const key of Object.keys(all)) {
      if (key >= today) continue; // only past days
      const record = all[key];
      const last = record.sessions[record.sessions.length - 1];
      if (last && last.punchOut === null) {
        const cloned = this.cloneRecord(record);
        cloned.sessions[cloned.sessions.length - 1].punchOut = endOfDay(key).toISOString();
        next[key] = cloned;
        changed = true;
      }
    }

    if (changed) {
      this.store.set(next);
      this.persist(next);
    }
  }

  private cloneRecord(record: DayRecord): DayRecord {
    return { date: record.date, sessions: record.sessions.map((s) => ({ ...s })) };
  }

  private saveRecord(record: DayRecord): void {
    const next = { ...this.store(), [record.date]: record };
    this.store.set(next);
    this.persist(next);
  }

  private loadStore(): AttendanceStore {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AttendanceStore) : {};
    } catch {
      return {};
    }
  }

  private persist(data: AttendanceStore): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // LocalStorage full or unavailable — silently ignore for this personal-use app.
    }
  }
}
