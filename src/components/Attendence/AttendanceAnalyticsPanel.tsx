import { useMemo, useState } from 'react';
import { Button, Empty, Input } from 'antd';
import { DownloadOutlined, SearchOutlined } from '@ant-design/icons';

interface AttendanceAnalyticsPanelProps {
  attendanceRows: any[];
  activeUsers: any[];
  dateLabel: string;
}

const parseClockInMinutes = (clockIn?: string | null): number | null => {
  if (!clockIn || typeof clockIn !== 'string') return null;
  // Support "HH:mm", "HH:mm:ss", or ISO timestamp
  const timeMatch = clockIn.match(/(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const h = Number(timeMatch[1]);
    const m = Number(timeMatch[2]);
    const isPm = /pm/i.test(clockIn);
    const isAm = /am/i.test(clockIn);
    let hour = h;
    if (isPm && hour < 12) hour += 12;
    if (isAm && hour === 12) hour = 0;
    return hour * 60 + m;
  }
  const d = new Date(clockIn);
  if (!Number.isNaN(d.getTime())) {
    return d.getHours() * 60 + d.getMinutes();
  }
  return null;
};

const computeShiftHours = (clockIn?: string | null, clockOut?: string | null): number => {
  const inMin = parseClockInMinutes(clockIn);
  const outMin = parseClockInMinutes(clockOut);
  if (inMin === null || outMin === null || outMin <= inMin) return 0;
  return Math.round(((outMin - inMin) / 60) * 100) / 100;
};

const AttendanceAnalyticsPanel = ({
  attendanceRows,
  activeUsers,
  dateLabel
}: AttendanceAnalyticsPanelProps) => {
  const [search, setSearch] = useState('');

  const { staffReport, breakdown, buckets } = useMemo(() => {
    const byUserId = new Map<string, any>();
    attendanceRows.forEach((row: any) => {
      const uid = row?.userId || row?.user?.id;
      if (uid) byUserId.set(String(uid), row);
    });

    const userMap = new Map<string, any>();
    activeUsers.forEach((u: any) => {
      if (u?.id) userMap.set(String(u.id), u);
    });
    attendanceRows.forEach((row: any) => {
      const uid = row?.userId || row?.user?.id;
      if (uid && !userMap.has(String(uid))) {
        userMap.set(String(uid), {
          id: uid,
          name: row?.user?.name || row?.userName || 'Staff',
          email: row?.user?.email || ''
        });
      }
    });

    let onTime = 0;
    let late = 0;
    let checkedOut = 0;
    let absent = 0;

    let earlyCount = 0; // < 9:30
    let normalCount = 0; // 9:30 - 10:00
    let slightlyLateCount = 0; // 10:00 - 10:30
    let veryLateCount = 0; // > 10:30

    const rows = Array.from(userMap.values()).map((u: any) => {
      const att = byUserId.get(String(u.id));
      const clockIn = att?.clockIn || null;
      const clockOut = att?.clockOut || null;
      const inMin = parseClockInMinutes(clockIn);
      const hours = computeShiftHours(clockIn, clockOut);

      let status: 'On Time' | 'Late' | 'Checked Out' | 'Absent' = 'Absent';
      if (!clockIn) {
        absent++;
        status = 'Absent';
      } else {
        if (inMin !== null && inMin < 570) earlyCount++;
        else if (inMin !== null && inMin <= 600) normalCount++;
        else if (inMin !== null && inMin <= 630) slightlyLateCount++;
        else if (inMin !== null) veryLateCount++;

        if (clockOut) {
          checkedOut++;
          status = 'Checked Out';
        } else if (inMin !== null && inMin > 600) {
          late++;
          status = 'Late';
        } else {
          onTime++;
          status = 'On Time';
        }
      }

      return {
        id: u.id,
        name: u.name || 'Staff',
        email: u.email || '',
        clockIn,
        clockOut,
        hours,
        status,
        remark: att?.clockInRemark || att?.clockOutRemark || ''
      };
    });

    rows.sort((a, b) => a.name.localeCompare(b.name));

    const total = Math.max(1, rows.length);
    return {
      staffReport: rows,
      breakdown: {
        total: rows.length,
        onTime,
        late,
        checkedOut,
        absent,
        onTimePct: (onTime / total) * 100,
        latePct: (late / total) * 100,
        checkedOutPct: (checkedOut / total) * 100,
        absentPct: (absent / total) * 100
      },
      buckets: [
        { label: 'Before 9:30 AM', count: earlyCount, color: '#0c66e4' },
        { label: '9:30 – 10:00 AM', count: normalCount, color: '#059669' },
        { label: '10:00 – 10:30 AM', count: slightlyLateCount, color: '#64748b' },
        { label: 'After 10:30 AM', count: veryLateCount, color: '#e11d48' },
        { label: 'Not Checked In', count: absent, color: '#cbd5e1' }
      ]
    };
  }, [attendanceRows, activeUsers]);

  const filteredReport = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return staffReport;
    return staffReport.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q) ||
        r.remark.toLowerCase().includes(q)
    );
  }, [staffReport, search]);

  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  const handleExportCsv = () => {
    const lines = [
      ['Date', dateLabel],
      ['Name', 'Email', 'Clock In', 'Clock Out', 'Hours', 'Status', 'Remark'],
      ...staffReport.map((r) => [
        r.name,
        r.email,
        r.clockIn || '',
        r.clockOut || '',
        String(r.hours),
        r.status,
        r.remark
      ])
    ];
    const csv = lines
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_report_${dateLabel.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusClass = (status: string) => {
    if (status === 'On Time') return 'bg-blue-50 text-[#0c66e4]';
    if (status === 'Checked Out') return 'bg-emerald-50 text-emerald-700';
    if (status === 'Late') return 'bg-rose-50 text-rose-700';
    return 'bg-slate-100 text-slate-500';
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Stacked Breakdown Bar + Check-in Distribution Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#111827] m-0">
              Team Attendance Breakdown
            </h3>
            <span className="text-xs text-slate-400">{dateLabel}</span>
          </div>

          <div className="h-4 w-full rounded-full overflow-hidden flex bg-slate-100">
            {breakdown.onTimePct > 0 && (
              <div
                style={{ width: `${breakdown.onTimePct}%` }}
                className="bg-[#0c66e4]"
                title={`On Time: ${breakdown.onTime}`}
              />
            )}
            {breakdown.checkedOutPct > 0 && (
              <div
                style={{ width: `${breakdown.checkedOutPct}%` }}
                className="bg-emerald-600"
                title={`Checked Out: ${breakdown.checkedOut}`}
              />
            )}
            {breakdown.latePct > 0 && (
              <div
                style={{ width: `${breakdown.latePct}%` }}
                className="bg-rose-600"
                title={`Late: ${breakdown.late}`}
              />
            )}
            {breakdown.absentPct > 0 && (
              <div
                style={{ width: `${breakdown.absentPct}%` }}
                className="bg-slate-200"
                title={`Absent: ${breakdown.absent}`}
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0c66e4] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Active On Time</div>
                <div className="text-sm font-semibold text-[#111827]">
                  {breakdown.onTime}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Checked Out</div>
                <div className="text-sm font-semibold text-[#111827]">
                  {breakdown.checkedOut}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Late (&gt;10 AM)</div>
                <div className="text-sm font-semibold text-[#111827]">
                  {breakdown.late}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs text-slate-500">Not Checked In</div>
                <div className="text-sm font-semibold text-[#111827]">
                  {breakdown.absent}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-[#111827] m-0">
              Check-In Time Distribution
            </h3>
            <span className="text-xs text-slate-400">
              {breakdown.total} staff
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {buckets.map((bucket) => (
              <div
                key={bucket.label}
                className="grid grid-cols-[120px_1fr_32px] items-center gap-3"
              >
                <span className="text-xs text-slate-600 truncate">
                  {bucket.label}
                </span>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(bucket.count / maxBucket) * 100}%`,
                      backgroundColor: bucket.color
                    }}
                  />
                </div>
                <span className="text-xs font-medium text-[#111827] text-right">
                  {bucket.count}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Team Status Report Table */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h3 className="text-sm font-semibold text-[#111827] m-0">
            Staff Attendance Report ({filteredReport.length})
          </h3>
          <div className="flex items-center gap-2">
            <Input
              allowClear
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Filter staff..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:w-52"
            />
            <Button icon={<DownloadOutlined />} onClick={handleExportCsv}>
              CSV
            </Button>
          </div>
        </div>

        {filteredReport.length === 0 ? (
          <div className="p-8">
            <Empty description="No matching staff records" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-[#111827]">
                  <th scope="col" className="px-4 py-2.5">Staff Member</th>
                  <th scope="col" className="px-3 py-2.5">Check In</th>
                  <th scope="col" className="px-3 py-2.5">Check Out</th>
                  <th scope="col" className="px-3 py-2.5">Hours</th>
                  <th scope="col" className="px-3 py-2.5">Status</th>
                  <th scope="col" className="px-4 py-2.5">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReport.map((row) => (
                  <tr key={row.id} className="hover:bg-[#fafafa] text-sm">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-[#111827]">{row.name}</div>
                      {row.email && (
                        <div className="text-xs text-slate-400">{row.email}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">
                      {row.clockIn || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">
                      {row.clockOut || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium text-[#111827] whitespace-nowrap">
                      {row.hours > 0 ? `${row.hours}h` : '—'}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-[11px] font-medium ${getStatusClass(
                          row.status
                        )}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 max-w-[240px] truncate">
                      {row.remark || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AttendanceAnalyticsPanel;
