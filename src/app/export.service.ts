import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { AttendanceService } from './attendance.service';
import { formatClock, formatMinutes } from './time-format';

@Injectable({ providedIn: 'root' })
export class ExportService {
  constructor(private readonly attendance: AttendanceService) {}

  exportToExcel(): void {
    const summaries = this.attendance.allSummaries();
    const sessions = this.attendance.allSessions();

    const summaryRows = summaries.map((s) => ({
      Date: s.date,
      'First Punch In': formatClock(s.firstPunchIn),
      'Last Punch Out': formatClock(s.lastPunchOut),
      'Total Working Time': formatMinutes(s.totalWorkingMinutes),
      'Break Time': formatMinutes(s.breakMinutes),
      'Effective Hours': formatMinutes(s.effectiveMinutes),
      'Target Met (8h 30m)': s.targetMet ? 'Yes' : 'No',
      Status: s.isActive ? 'Still Punched In' : 'Closed',
    }));

    const sessionRows = sessions.map(({ date, session }) => ({
      Date: date,
      'Punch In': formatClock(session.punchIn),
      'Punch Out': session.punchOut ? formatClock(session.punchOut) : '(active)',
      'Duration': session.punchOut
        ? formatMinutes((new Date(session.punchOut).getTime() - new Date(session.punchIn).getTime()) / 60000)
        : '(ongoing)',
    }));

    const workbook = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    const sessionSheet = XLSX.utils.json_to_sheet(sessionRows);

    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Daily Summary');
    XLSX.utils.book_append_sheet(workbook, sessionSheet, 'Session Log');

    const fileName = `attendance-export-${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  }
}
