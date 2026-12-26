import { useState } from 'react';
import { Button, Empty, Progress, Segmented, Spin, Alert } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import { useUserSummaryReport } from '@/hooks/user/useUserSummaryReport';

interface UserSummaryReportPanelProps {
  userId: string;
}

const getNeutralStatusClass = (status?: string) => {
  const s = (status || '').toLowerCase();
  if (s === 'completed' || s === 'approved' || s === 'done' || s === 'verified') {
    return 'bg-emerald-50 text-emerald-700';
  }
  if (s === 'rejected' || s === 'overdue') {
    return 'bg-rose-50 text-rose-700';
  }
  if (s === 'in_progress' || s === 'in progress' || s === 'active') {
    return 'bg-blue-50 text-[#0c66e4]';
  }
  return 'bg-slate-100 text-slate-600';
};

const formatStatusLabel = (status?: string) =>
  (status || 'open').replace(/_/g, ' ');

const UserSummaryReportPanel = ({ userId }: UserSummaryReportPanelProps) => {
  const [period, setPeriod] = useState<string>('30');
  const days = period === 'all' ? undefined : Number(period);
  const { data: report, isLoading, error } = useUserSummaryReport(userId, days);

  const handleExportCsv = () => {
    if (!report) return;
    const rows: string[][] = [
      ['User Summary Report', report.user.name, report.user.email],
      ['Period', report.periodDays ? `Last ${report.periodDays} days` : 'All time'],
      ['Role', report.user.role],
      [],
      ['Metric', 'Value'],
      ['Projects Total', String(report.projects.total)],
      ['Active Projects', String(report.projects.active)],
      ['Projects as Lead', String(report.projects.leadCount)],
      ['Tasks Total', String(report.tasks.total)],
      ['Tasks Completed', String(report.tasks.completed)],
      ['Tasks Overdue', String(report.tasks.overdue)],
      ['Task Completion Rate', `${report.tasks.completionRate}%`],
      ['Worklog Hours Total', String(report.worklogs.totalHours)],
      ['Worklog Hours Approved', String(report.worklogs.approvedHours)],
      ['Worklog Hours Pending', String(report.worklogs.pendingHours)],
      ['Attendance Days Logged', String(report.attendance.daysLogged)],
      ['Approved Leave Days', String(report.leave.totalApprovedDays)],
      [],
      ['Assigned Tasks'],
      ['Task', 'Project', 'Status', 'Due Date'],
      ...report.tasks.items.map((t) => [
        t.name,
        t.projectName || '',
        t.status,
        t.dueDate ? dayjs(t.dueDate).format('YYYY-MM-DD') : ''
      ]),
      [],
      ['Recent Worklogs'],
      ['Date', 'Project', 'Task', 'Hours', 'Status'],
      ...report.worklogs.items.map((w) => [
        w.date ? dayjs(w.date).format('YYYY-MM-DD') : '',
        w.projectName || '',
        w.taskName || '',
        String(w.hours),
        w.status
      ])
    ];

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.user.name.replace(/\s+/g, '_')}_summary_${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spin size="large" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Summary report unavailable"
        description="You may not have permission to view reports for this user."
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#111827] m-0">
            Performance &amp; Activity Summary
          </h3>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            {report.periodDays
              ? `Metrics for the last ${report.periodDays} days`
              : 'All-time activity metrics'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Segmented
            size="small"
            value={period}
            onChange={(val) => setPeriod(String(val))}
            options={[
              { value: '7', label: '7D' },
              { value: '30', label: '30D' },
              { value: '90', label: '90D' },
              { value: 'all', label: 'All' }
            ]}
          />
          <Button
            size="small"
            icon={<DownloadOutlined />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* 4 Minimal KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Projects</div>
          <div className="text-2xl font-semibold text-[#111827] mt-1">
            {report.projects.total}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {report.projects.active} active · {report.projects.leadCount} as lead
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tasks</span>
            <span className="font-medium text-[#0c66e4]">
              {report.tasks.completionRate}% done
            </span>
          </div>
          <div className="text-2xl font-semibold text-[#111827] mt-1">
            {report.tasks.completed}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {report.tasks.total}
            </span>
          </div>
          <Progress
            percent={report.tasks.completionRate}
            showInfo={false}
            strokeColor="#0c66e4"
            size={['100%', 4]}
            className="mt-1.5 mb-1"
          />
          <div className="text-xs text-slate-500">
            {report.tasks.overdue > 0 ? (
              <span className="text-rose-700 font-medium">
                {report.tasks.overdue} overdue
              </span>
            ) : (
              '0 overdue'
            )}
            {' · '}
            {report.tasks.inProgress} in progress
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Logged Hours</div>
          <div className="text-2xl font-semibold text-[#111827] mt-1">
            {report.worklogs.totalHours}h
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {report.worklogs.approvedHours}h approved · {report.worklogs.pendingHours}h pending
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Attendance &amp; Leave</div>
          <div className="text-2xl font-semibold text-[#111827] mt-1">
            {report.attendance.daysLogged}d
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {report.leave.totalApprovedDays}d leave approved · {report.leave.pendingCount} pending
          </div>
        </div>
      </div>

      {/* 2-Column Detail Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Assigned Tasks */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h4 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
              Assigned Tasks ({report.tasks.total})
            </h4>
            <Link to="/tasks" className="text-xs text-[#0c66e4]">
              View all
            </Link>
          </div>
          {report.tasks.items.length === 0 ? (
            <div className="p-6">
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tasks in this period" />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {report.tasks.items.map((task) => (
                <div
                  key={task.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm text-[#111827] truncate">{task.name}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {task.projectName || 'No project'}
                      {task.dueDate
                        ? ` · Due ${dayjs(task.dueDate).format('MMM D')}`
                        : ''}
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize shrink-0 ${getNeutralStatusClass(
                      task.status
                    )}`}
                  >
                    {formatStatusLabel(task.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Worklogs */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h4 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
              Worklogs ({report.worklogs.entryCount})
            </h4>
            <Link to="/worklogs-all" className="text-xs text-[#0c66e4]">
              View all
            </Link>
          </div>
          {report.worklogs.items.length === 0 ? (
            <div className="p-6">
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No worklogs in this period" />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {report.worklogs.items.map((w) => (
                <div
                  key={w.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm text-[#111827] truncate">
                      {w.taskName || w.description || 'Worklog entry'}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {w.date ? dayjs(w.date).format('MMM D, YYYY') : 'No date'}
                      {w.projectName ? ` · ${w.projectName}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-medium text-[#111827]">
                      {w.hours}h
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize ${getNeutralStatusClass(
                        w.status
                      )}`}
                    >
                      {formatStatusLabel(w.status)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Active Projects */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h4 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
              Projects ({report.projects.total})
            </h4>
            <Link to="/projects" className="text-xs text-[#0c66e4]">
              View all
            </Link>
          </div>
          {report.projects.items.length === 0 ? (
            <div className="p-6">
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No assigned projects" />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {report.projects.items.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm text-[#111827] truncate">{p.name}</div>
                    {p.dueDate && (
                      <div className="text-xs text-slate-400">
                        Due {dayjs(p.dueDate).format('MMM D, YYYY')}
                      </div>
                    )}
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize shrink-0 ${getNeutralStatusClass(
                      p.status
                    )}`}
                  >
                    {formatStatusLabel(p.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Leave History */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h4 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
              Leave Requests ({report.leave.items.length})
            </h4>
            <Link to="/leave-management" className="text-xs text-[#0c66e4]">
              View all
            </Link>
          </div>
          {report.leave.items.length === 0 ? (
            <div className="p-6">
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No leave requests in this period" />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {report.leave.items.map((l) => (
                <div
                  key={l.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm text-[#111827] truncate">{l.type}</div>
                    <div className="text-xs text-slate-400">
                      {l.startDate ? dayjs(l.startDate).format('MMM D') : ''}
                      {l.endDate && l.endDate !== l.startDate
                        ? ` – ${dayjs(l.endDate).format('MMM D, YYYY')}`
                        : ''}
                      {` · ${l.days}d`}
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium capitalize shrink-0 ${getNeutralStatusClass(
                      l.status
                    )}`}
                  >
                    {formatStatusLabel(l.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default UserSummaryReportPanel;
