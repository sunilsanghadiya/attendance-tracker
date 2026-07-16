import { Component, computed, Signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AttendanceService } from './attendance.service';
import { ExportService } from './export.service';
import { formatClock, formatMinutes } from './time-format';
import { DAILY_TARGET_MINUTES } from './models';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  readonly formatMinutes = formatMinutes;
  readonly formatClock = formatClock;

   readonly summary: Signal<any>;
  readonly isPunchedIn: Signal<boolean>;
  readonly now: Signal<Date>;

  constructor(
    readonly attendance: AttendanceService,
    private readonly exportService: ExportService,
  ) {
     this.summary = this.attendance.summary;
    this.isPunchedIn = this.attendance.isPunchedIn;
    this.now = this.attendance.now;
  }

  // readonly summary = this.attendance.summary;
  // readonly isPunchedIn = this.attendance.isPunchedIn;
  // readonly now = this.attendance.now;

  readonly currentDateLabel = computed(() =>
    this.now().toLocaleDateString(undefined, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }),
  );

  readonly currentTimeLabel = computed(() =>
    this.now().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
  );

  readonly progressPercent = computed(() => {
    const pct = (this.summary().effectiveMinutes / DAILY_TARGET_MINUTES) * 100;
    return Math.min(100, Math.max(0, pct));
  });

  readonly statusLabel = computed(() => {
    const s = this.summary();
    if (s.isActive) return 'Working';
    if (s.effectiveMinutes === 0) return 'Not started';
    if (s.targetMet) return 'Target met';
    return 'Punched out';
  });

  onPunch(): void {
    if (this.isPunchedIn()) {
      this.attendance.punchOut();
    } else {
      this.attendance.punchIn();
    }
  }

  onExport(): void {
    this.exportService.exportToExcel();
  }
}
