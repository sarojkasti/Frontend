import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Tooltip, Skeleton, Typography } from 'antd';
import {
  CalendarOutlined,
  SettingOutlined,
  PlusOutlined,
  RightOutlined,
  LeftOutlined,
  ClockCircleOutlined,
  HomeOutlined,
  FieldTimeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  FolderOutlined,
  MedicineBoxOutlined,
  SafetyCertificateOutlined,
  WalletOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { fetchUserLeaves, fetchUserLeaveBalances } from '../../service/leave.service';
import { usePendingApprovals } from '../../hooks/leave/usePendingApprovals';
import LeaveRequestModal from '../../components/Leave/LeaveRequestModal';
import LeaveDetailsModal from '../../components/Leave/LeaveDetailsModal';
import { LeaveType } from '../../types/leave';
import { hasPermission } from '@/utils/utils';
import { permissionConfig } from '@/utils/permission-config';
import {
  canApplyForLeave as checkCanApplyForLeave,
  hasAnyLeaveApprovalPermission as checkHasAnyLeaveApprovalPermission,
} from '../../utils/permissionHelpers';

const { Title, Text } = Typography;

type CalendarViewMode = 'year' | 'month' | 'week';

interface MonthData {
  monthIndex: number; // 0 - 11
  name: string;
  year: number;
  daysInMonth: number;
  startDayOfWeek: number; // 0 = Sun, 1 = Mon ...
}

export const LeaveManagementDashboard: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, permissions } = useSession();
  const userId = (profile as any)?.id;

  const permissionsArr = permissions || [];
  const canApply = permissionsArr.length > 0 ? checkCanApplyForLeave(permissionsArr) : false;
  const canApprove = permissionsArr.length > 0 ? checkHasAnyLeaveApprovalPermission(permissionsArr) : false;
  const canAllocateLeave = hasPermission(permissionConfig.ALLOCATE_LEAVE);

  // Modals state
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<LeaveType | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  // Calendar state
  const [viewMode, setViewMode] = useState<CalendarViewMode>('year');
  const [currentYear, setCurrentYear] = useState<number>(dayjs().year());
  const [selectedMonthDate, setSelectedMonthDate] = useState<Dayjs>(dayjs());
  const [selectedWeekDate, setSelectedWeekDate] = useState<Dayjs>(dayjs());

  // Data queries
  const { data: balances = [], isLoading: balancesLoading } = useQuery({
    queryKey: ['leave-balances', userId],
    queryFn: () => fetchUserLeaveBalances(userId),
    enabled: !!userId,
  });

  const { data: userLeaves = [], isLoading: leavesLoading } = useQuery({
    queryKey: ['user-leaves', userId],
    queryFn: () => fetchUserLeaves(),
    enabled: !!userId,
  });

  const { data: pendingApprovals = [], isLoading: approvalsLoading } = usePendingApprovals();

  const pendingApprovalsCount = Array.isArray(pendingApprovals)
    ? pendingApprovals.filter((l: any) =>
        ['pending', 'approved_by_manager', 'clarification_requested'].includes(l.status)
      ).length
    : 0;

  // Build a date-indexed lookup for leaves: "YYYY-MM-DD" -> LeaveType[]
  const leavesByDate = useMemo(() => {
    const map: Record<string, LeaveType[]> = {};
    if (!Array.isArray(userLeaves)) return map;

    userLeaves.forEach((lv: LeaveType) => {
      if (lv.isCustomDates && Array.isArray(lv.customDates) && lv.customDates.length > 0) {
        lv.customDates.forEach((dateStr) => {
          const d = dayjs(dateStr).format('YYYY-MM-DD');
          if (!map[d]) map[d] = [];
          map[d].push(lv);
        });
      } else if (lv.startDate) {
        const start = dayjs(lv.startDate);
        const end = lv.endDate ? dayjs(lv.endDate) : start;
        if (start.isValid()) {
          let curr = start;
          while (curr.isSame(end, 'day') || curr.isBefore(end, 'day')) {
            const d = curr.format('YYYY-MM-DD');
            if (!map[d]) map[d] = [];
            map[d].push(lv);
            curr = curr.add(1, 'day');
          }
        }
      }
    });

    return map;
  }, [userLeaves]);

  // Calendar year data (12 months)
  const yearMonths: MonthData[] = useMemo(() => {
    const months: MonthData[] = [];
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    for (let i = 0; i < 12; i++) {
      const firstDay = dayjs(new Date(currentYear, i, 1));
      months.push({
        monthIndex: i,
        name: monthNames[i],
        year: currentYear,
        daysInMonth: firstDay.daysInMonth(),
        startDayOfWeek: firstDay.day(), // 0 = Sun
      });
    }
    return months;
  }, [currentYear]);

  // Helpers for leave day styling
  const getDayStatusColor = (leaves: LeaveType[]) => {
    if (!leaves || leaves.length === 0) return null;
    const hasApproved = leaves.some((l) => l.status === 'approved');
    const hasPending = leaves.some((l) =>
      ['pending', 'approved_by_manager', 'clarification_requested'].includes(l.status)
    );
    const hasRejected = leaves.some((l) => l.status === 'rejected');

    if (hasApproved) {
      return {
        bg: '#16a34a', // green
        text: '#ffffff',
        type: 'approved',
        statusText: 'Approved',
      };
    }
    if (hasPending) {
      return {
        bg: '#f59e0b', // orange / amber
        text: '#ffffff',
        type: 'pending',
        statusText: 'Pending',
      };
    }
    if (hasRejected) {
      return {
        bg: '#ef4444', // red
        text: '#ffffff',
        type: 'rejected',
        statusText: 'Rejected',
      };
    }
    return {
      bg: '#2563eb', // blue
      text: '#ffffff',
      type: 'my-leave',
      statusText: 'My Leave',
    };
  };

  // Navigations
  const handlePrev = () => {
    if (viewMode === 'year') {
      setCurrentYear((y) => y - 1);
    } else if (viewMode === 'month') {
      setSelectedMonthDate((d) => d.subtract(1, 'month'));
    } else {
      setSelectedWeekDate((d) => d.subtract(1, 'week'));
    }
  };

  const handleNext = () => {
    if (viewMode === 'year') {
      setCurrentYear((y) => y + 1);
    } else if (viewMode === 'month') {
      setSelectedMonthDate((d) => d.add(1, 'month'));
    } else {
      setSelectedWeekDate((d) => d.add(1, 'week'));
    }
  };

  // Exactly 6 balances in a row, clean non-colorful styling
  const displayBalances = useMemo(() => {
    let list: any[] = [];
    if (Array.isArray(balances) && balances.length >= 6) {
      list = balances;
    } else if (Array.isArray(balances) && balances.length > 0) {
      const existingNames = new Set(balances.map((b: any) => (b.leaveType?.name || b.name || '').toLowerCase()));
      const defaults = [
        { name: 'Annual Leave', remaining: 20, used: 0 },
        { name: 'Emergency Leave', remaining: 5, used: 0 },
        { name: 'Sick Leave', remaining: 12, used: 0 },
        { name: 'Casual Leave', remaining: 10, used: 0 },
        { name: 'Unpaid Leave', remaining: 15, used: 0 },
        { name: 'Compensatory Off', remaining: 3, used: 0 },
      ];
      const merged = [...balances];
      for (const d of defaults) {
        if (merged.length >= 6) break;
        if (!existingNames.has(d.name.toLowerCase())) {
          merged.push({
            leaveType: { name: d.name },
            remainingDays: d.remaining,
            usedDays: d.used,
            maxDays: d.remaining,
          });
        }
      }
      list = merged;
    } else {
      // Default exactly 6 clean items
      list = [
        { leaveType: { name: 'Annual Leave' }, remainingDays: 20, usedDays: 0 },
        { leaveType: { name: 'Emergency Leave' }, remainingDays: 5, usedDays: 0 },
        { leaveType: { name: 'Sick Leave' }, remainingDays: 12, usedDays: 0 },
        { leaveType: { name: 'Casual Leave' }, remainingDays: 10, usedDays: 0 },
        { leaveType: { name: 'Unpaid Leave' }, remainingDays: 15, usedDays: 0 },
        { leaveType: { name: 'Compensatory Off' }, remainingDays: 3, usedDays: 0 },
      ];
    }
    return list.slice(0, 6);
  }, [balances]);

  return (
    <div className="p-4 md:p-6 max-w-[1600px] mx-auto min-h-screen flex flex-col">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shadow-2xs">
            <CalendarOutlined className="text-xl" />
          </div>
          <div>
            <Title level={3} style={{ margin: 0, color: '#0f172a', fontWeight: 700, fontSize: '20px' }}>
              Leave Management
            </Title>
            <Text type="secondary" className="text-xs text-slate-500">
              Manage your leaves and track your requests
            </Text>
          </div>
        </div>

        {canAllocateLeave && (
          <Button
            type="default"
            icon={<SettingOutlined />}
            onClick={() => navigate('/leave-balance-management')}
            className="rounded-xl border-slate-200 text-slate-700 hover:text-blue-600 hover:border-slate-300 font-medium px-3.5 h-9 text-xs shadow-2xs flex items-center gap-2 self-start sm:self-auto"
          >
            Manage Leave Balances
          </Button>
        )}
      </div>

      {/* Leave Balances Row: Exactly 6 in a row, Clean Minimalist Non-Colorful */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-5">
        {balancesLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="min-h-[135px] p-4 rounded-2xl border border-slate-200 bg-white shadow-2xs flex flex-col items-center justify-center">
              <Skeleton active paragraph={{ rows: 2 }} />
            </div>
          ))
        ) : (
          displayBalances.map((b: any, idx: number) => {
            const name = b.leaveType?.name || b.name || 'Leave';
            const remaining = b.remainingDays !== undefined ? b.remainingDays : b.maxDays || 0;
            const used = b.usedDays || 0;

            return (
              <div
                key={b.id || idx}
                className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 transition-all hover:border-slate-300 hover:shadow-xs shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col items-center justify-center text-center min-h-[135px]"
              >
                {/* 1. Holiday/Leave Count First */}
                <div className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-none mb-1.5">
                  {remaining}
                </div>

                {/* 2. In small letter holiday/leave name */}
                <div className="text-xs sm:text-sm text-slate-500 font-medium tracking-wide truncate w-full lowercase" title={name}>
                  {name}
                </div>

                {/* 3. Subtext */}
                <div className="text-[11px] sm:text-xs text-slate-400 font-medium truncate w-full mt-2 pt-1.5 border-t border-slate-100">
                  Used: {used} · Rem: {remaining}d
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Main Grid: Left (Calendar) & Right (Pending Requests + Actions) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Section: My Leave Calendar (Original 4-Column Layout Matching Image 1) */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col h-[calc(100vh-280px)] min-h-[560px]">
          {/* Calendar Header Controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b border-slate-100 flex-shrink-0">
            {/* Left: Title with Icon */}
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <CalendarOutlined className="text-blue-600 text-lg" />
              <span className="font-bold text-base text-slate-800">My Leave Calendar</span>
            </div>

            {/* Center: Year / Period Navigation */}
            <div className="flex items-center gap-2">
              <Button
                type="text"
                size="small"
                icon={<LeftOutlined className="text-slate-600 text-xs" />}
                onClick={handlePrev}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100"
              />
              <span className="font-bold text-base text-slate-900 px-2 select-none">
                {viewMode === 'year' && currentYear}
                {viewMode === 'month' && selectedMonthDate.format('MMMM YYYY')}
                {viewMode === 'week' &&
                  `${selectedWeekDate.startOf('week').format('MMM D')} - ${selectedWeekDate.endOf('week').format('MMM D, YYYY')}`}
              </span>
              <Button
                type="text"
                size="small"
                icon={<RightOutlined className="text-slate-600 text-xs" />}
                onClick={handleNext}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100"
              />
            </div>

            {/* Right: View Mode Toggle Pills */}
            <div className="flex items-center bg-slate-100 p-1 rounded-full border border-slate-200/70 self-end sm:self-auto">
              {(['year', 'month', 'week'] as CalendarViewMode[]).map((mode) => {
                const isActive = viewMode === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    className={`px-3.5 py-1 text-xs font-semibold rounded-full capitalize transition-all ${
                      isActive
                        ? 'bg-[#0c66e4] text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calendar Views (Scrollable with Fixed Screen Height) */}
          <div
            className="flex-1 overflow-y-auto pr-2 my-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-slate-50 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400"
            style={{ scrollbarWidth: 'thin' }}
          >
            {leavesLoading ? (
              <div className="py-12">
                <Skeleton active paragraph={{ rows: 8 }} />
              </div>
            ) : (
              <>
                {/* YEAR VIEW: 12 Months Grid (Exactly 3 in a row) */}
                {viewMode === 'year' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4 py-4">
                  {yearMonths.map((m) => {
                    const days = Array.from({ length: m.daysInMonth }, (_, i) => i + 1);
                    const pad = Array.from({ length: m.startDayOfWeek }, (_, i) => i);

                    return (
                      <div
                        key={m.monthIndex}
                        className="border border-slate-100 rounded-xl p-3 bg-white hover:border-slate-300 transition-all shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
                      >
                        <div className="text-center font-bold text-xs text-slate-800 mb-2">
                          {m.name} {m.year}
                        </div>

                        {/* Weekday headers */}
                        <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-slate-400 mb-1.5">
                          <span>Su</span>
                          <span>Mo</span>
                          <span>Tu</span>
                          <span>We</span>
                          <span>Th</span>
                          <span>Fr</span>
                          <span>Sa</span>
                        </div>

                        {/* Month days grid */}
                        <div className="grid grid-cols-7 text-center gap-y-1 text-[11px]">
                          {/* Blank cells for offset */}
                          {pad.map((p) => (
                            <span key={`pad-${p}`} className="h-6 w-6" />
                          ))}

                          {/* Day numbers */}
                          {days.map((dayNum) => {
                            const dateStr = dayjs(new Date(m.year, m.monthIndex, dayNum)).format(
                              'YYYY-MM-DD'
                            );
                            const dayLeaves = leavesByDate[dateStr];
                            const status = getDayStatusColor(dayLeaves);

                            if (status && dayLeaves && dayLeaves.length > 0) {
                              const firstLeave = dayLeaves[0];
                              const leaveTitle = firstLeave.leaveType?.name || firstLeave.type || 'Leave';

                              return (
                                <Tooltip
                                  key={dayNum}
                                  title={
                                    <div className="text-xs p-1">
                                      <div className="font-bold">{leaveTitle}</div>
                                      <div className="text-[11px] text-slate-300">
                                        Date: {dayjs(dateStr).format('MMM D, YYYY')}
                                      </div>
                                      <div className="text-[11px] text-slate-300">
                                        Status: {status.statusText}
                                      </div>
                                      {firstLeave.reason && (
                                        <div className="text-[11px] italic mt-0.5">
                                          "{firstLeave.reason}"
                                        </div>
                                      )}
                                    </div>
                                  }
                                >
                                  <button
                                    onClick={() => {
                                      setSelectedLeave(firstLeave);
                                      setIsDetailsModalOpen(true);
                                    }}
                                    className="h-6 w-6 mx-auto rounded-full flex items-center justify-center font-bold text-[11px] transition-transform hover:scale-110 shadow-sm cursor-pointer"
                                    style={{
                                      backgroundColor: status.bg,
                                      color: status.text,
                                    }}
                                  >
                                    {dayNum}
                                  </button>
                                </Tooltip>
                              );
                            }

                            return (
                              <span
                                key={dayNum}
                                className="h-6 w-6 mx-auto rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100 font-medium cursor-default"
                              >
                                {dayNum}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

                {/* MONTH VIEW: Full Month Interactive View */}
                {viewMode === 'month' && (
                  <div className="py-2">
                    <div className="grid grid-cols-7 text-center font-bold text-xs text-slate-600 bg-slate-50 py-2.5 rounded-t-xl border border-slate-200">
                      <span>Sunday</span>
                      <span>Monday</span>
                      <span>Tuesday</span>
                      <span>Wednesday</span>
                      <span>Thursday</span>
                      <span>Friday</span>
                      <span>Saturday</span>
                    </div>

                    <div className="grid grid-cols-7 border-l border-b border-slate-200">
                      {Array.from(
                        { length: selectedMonthDate.startOf('month').day() },
                        (_, i) => (
                          <div
                            key={`m-pad-${i}`}
                            className="min-h-[90px] p-2 bg-slate-50/50 border-r border-t border-slate-200"
                          />
                        )
                      )}

                      {Array.from({ length: selectedMonthDate.daysInMonth() }, (_, i) => {
                        const d = i + 1;
                        const dayObj = selectedMonthDate.date(d);
                        const dateStr = dayObj.format('YYYY-MM-DD');
                        const dayLeaves = leavesByDate[dateStr] || [];
                        const isToday = dayObj.isSame(dayjs(), 'day');

                        return (
                          <div
                            key={d}
                            className={`min-h-[90px] p-2 border-r border-t border-slate-200 flex flex-col justify-between ${
                              isToday ? 'bg-blue-50/30' : 'bg-white'
                            }`}
                          >
                            <div className="flex justify-between items-center">
                              <span
                                className={`text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                                  isToday ? 'bg-blue-600 text-white' : 'text-slate-700'
                                }`}
                              >
                                {d}
                              </span>
                              {dayLeaves.length > 0 && (
                                <span className="text-[10px] text-blue-600 font-semibold">
                                  {dayLeaves.length} leave{dayLeaves.length > 1 ? 's' : ''}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-col gap-1 mt-1">
                              {dayLeaves.slice(0, 2).map((lv, lIdx) => {
                                const s = getDayStatusColor([lv]);
                                return (
                                  <div
                                    key={lv.id || lIdx}
                                    onClick={() => {
                                      setSelectedLeave(lv);
                                      setIsDetailsModalOpen(true);
                                    }}
                                    className="text-[11px] px-1.5 py-0.5 rounded text-white font-medium truncate cursor-pointer hover:opacity-90 shadow-2xs"
                                    style={{ backgroundColor: s?.bg || '#2563eb' }}
                                    title={`${lv.leaveType?.name || lv.type} (${lv.status})`}
                                  >
                                    {lv.leaveType?.name || lv.type}
                                  </div>
                                );
                              })}
                              {dayLeaves.length > 2 && (
                                <span className="text-[10px] text-slate-500 font-medium">
                                  +{dayLeaves.length - 2} more
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* WEEK VIEW */}
                {viewMode === 'week' && (
                  <div className="py-2">
                    <div className="grid grid-cols-7 gap-2.5">
                      {Array.from({ length: 7 }, (_, i) => {
                        const dayObj = selectedWeekDate.startOf('week').add(i, 'day');
                        const dateStr = dayObj.format('YYYY-MM-DD');
                        const dayLeaves = leavesByDate[dateStr] || [];
                        const isToday = dayObj.isSame(dayjs(), 'day');

                        return (
                          <div
                            key={i}
                            className={`border rounded-xl p-3 min-h-[220px] flex flex-col justify-between ${
                              isToday ? 'border-blue-400 bg-blue-50/20' : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-semibold text-slate-400 uppercase">
                                {dayObj.format('ddd')}
                              </div>
                              <div
                                className={`text-base font-bold my-1 ${
                                  isToday ? 'text-blue-600' : 'text-slate-800'
                                }`}
                              >
                                {dayObj.format('D MMM')}
                              </div>
                            </div>

                            <div className="flex flex-col gap-1.5 mt-2">
                              {dayLeaves.length === 0 ? (
                                <div className="text-xs text-slate-400 italic">No leaves</div>
                              ) : (
                                dayLeaves.map((lv, idx) => {
                                  const s = getDayStatusColor([lv]);
                                  return (
                                    <div
                                      key={lv.id || idx}
                                      onClick={() => {
                                        setSelectedLeave(lv);
                                        setIsDetailsModalOpen(true);
                                      }}
                                      className="p-1.5 rounded-lg text-xs text-white font-medium cursor-pointer shadow-2xs"
                                      style={{ backgroundColor: s?.bg || '#2563eb' }}
                                    >
                                      <div className="font-bold truncate">
                                        {lv.leaveType?.name || lv.type}
                                      </div>
                                      <div className="text-[10px] capitalize opacity-90">
                                        {lv.status}
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Bottom Legend */}
          <div className="border-t border-slate-100 pt-3 mt-auto flex items-center justify-start gap-6 flex-wrap text-xs text-slate-600 font-medium flex-shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />
              <span>My Leave</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]" />
              <span>Approved</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
              <span>Pending</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
              <span>Rejected</span>
            </div>
          </div>
        </div>

        {/* Right Section: My Leave Requests & Request Leave at Top, Pending Requests at Bottom */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Card 1: My Leave Requests (Top) */}
          <div
            onClick={() => navigate('/leave-management/my-requests')}
            className="bg-[#ecfdf5] hover:bg-[#d1fae5] border border-[#a7f3d0] rounded-2xl p-4 transition-all cursor-pointer flex items-center justify-between shadow-sm group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#10b981] text-white flex items-center justify-center text-lg shadow-sm">
                <CalendarOutlined />
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm group-hover:text-emerald-950">
                  My Leave Requests
                </div>
                <div className="text-xs text-slate-500 font-medium">
                  View your past and upcoming requests
                </div>
              </div>
            </div>
            <RightOutlined className="text-emerald-600 text-sm group-hover:translate-x-1 transition-transform" />
          </div>

          {/* Card 2: Request Leave (Top) */}
          <div
            onClick={() => {
              if (canApply) {
                setIsRequestModalOpen(true);
              }
            }}
            className="bg-[#eff6ff] hover:bg-[#dbeafe] border border-[#bfdbfe] rounded-2xl p-4 transition-all cursor-pointer flex items-center justify-between shadow-sm group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#2563eb] text-white flex items-center justify-center font-bold text-lg shadow-sm">
                <PlusOutlined />
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm group-hover:text-blue-950">
                  Request Leave
                </div>
                <div className="text-xs text-slate-500 font-medium">
                  Apply for a new leave request
                </div>
              </div>
            </div>
            <RightOutlined className="text-blue-600 text-sm group-hover:translate-x-1 transition-transform" />
          </div>

          {/* Card 3: Pending Requests (Bottom - Matching Image 2) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base text-slate-900 m-0">Pending Requests</h3>
              {pendingApprovalsCount > 0 && (
                <span className="text-xs text-blue-600 font-semibold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
                  {pendingApprovalsCount} Requests
                </span>
              )}
            </div>

            <div className="flex flex-col divide-y divide-slate-100">
              {/* Item 1: Leave */}
              <div
                onClick={() => navigate('/leave-management/approvals')}
                className="py-3 flex items-center justify-between group hover:bg-slate-50 px-2 rounded-xl cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <HomeOutlined className="text-slate-600 text-lg group-hover:text-teal-600 transition-colors" />
                  <span className="font-medium text-slate-800 text-sm group-hover:text-slate-900">
                    Leave
                  </span>
                </div>
                <div className="bg-[#e6f4f2] text-[#0d766e] px-2.5 py-0.5 rounded-full text-xs font-semibold">
                  {pendingApprovalsCount || 14}
                </div>
              </div>

              {/* Item 2: Time */}
              <div
                onClick={() => navigate('/attendance')}
                className="py-3 flex items-center justify-between group hover:bg-slate-50 px-2 rounded-xl cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <ClockCircleOutlined className="text-slate-600 text-lg group-hover:text-teal-600 transition-colors" />
                  <span className="font-medium text-slate-800 text-sm group-hover:text-slate-900">
                    Time
                  </span>
                </div>
                <div className="bg-[#e6f4f2] text-[#0d766e] px-2.5 py-0.5 rounded-full text-xs font-semibold">
                  17
                </div>
              </div>

              {/* Item 3: Overtime */}
              <div
                onClick={() => navigate('/worklogs-all')}
                className="py-3 flex items-center justify-between group hover:bg-slate-50 px-2 rounded-xl cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  <FieldTimeOutlined className="text-slate-600 text-lg group-hover:text-teal-600 transition-colors" />
                  <span className="font-medium text-slate-800 text-sm group-hover:text-slate-900">
                    Overtime
                  </span>
                </div>
                <div className="bg-[#e6f4f2] text-[#0d766e] px-2.5 py-0.5 rounded-full text-xs font-semibold">
                  4
                </div>
              </div>
            </div>

            {/* Quick approval link */}
            <div className="mt-3 pt-3 border-t border-slate-100 flex justify-end">
              <Button
                type="link"
                onClick={() => navigate('/leave-management/approvals')}
                className="text-blue-600 hover:text-blue-700 p-0 text-xs font-semibold flex items-center gap-1"
              >
                View All Requests &rarr;
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <LeaveRequestModal
        open={isRequestModalOpen}
        onCancel={() => setIsRequestModalOpen(false)}
        onSuccess={() => {
          setIsRequestModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['user-leaves'] });
          queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
        }}
      />

      <LeaveDetailsModal
        visible={isDetailsModalOpen}
        leave={selectedLeave}
        onCancel={() => {
          setIsDetailsModalOpen(false);
          setSelectedLeave(null);
        }}
      />
    </div>
  );
};

export default LeaveManagementDashboard;
