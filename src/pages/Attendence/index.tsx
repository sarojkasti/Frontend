import { useEffect, useMemo, useState } from 'react';
import { Button, DatePicker, Input, Segmented, Select, Tooltip } from 'antd';
import {
  CloseOutlined,
  DownloadOutlined,
  SearchOutlined
} from '@ant-design/icons';
import AttendenceTable, {
  ALL_ATTENDANCE_TABLE_COLUMNS
} from '@/components/Attendence/AttendenceTable';
import { useColumnVisibility } from '@/components/Table';
import AttendanceExportPage from '@/components/Attendence/AttendanceExportPage';
import AttendanceAnalyticsPanel from '@/components/Attendence/AttendanceAnalyticsPanel';
import { useSession } from '@/context/SessionContext';
import { useUser } from '@/hooks/user/useUser';
import { useDateWiseAllUsersAttendence } from '@/hooks/attendence/useDateWiseAllUsersAttendence';
import { useTodayAllUsersAttendence } from '@/hooks/attendence/useTodayAllUsersAttendence';
import { useGetMyAttendence } from '@/hooks/attendence/useGetMyAttendence';
import { useIsMobile } from '@/hooks/useIsMobile';
import './Attendence.css';

type AttendanceViewMode = 'my' | 'all-today' | 'analytics' | 'date-wise' | 'by-user';

const extractRows = (data: any): any[] => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const Attendence = () => {
  const { profile, permissionChecker } = useSession();
  const { isMobile } = useIsMobile();
  const { visibleColumnKeys, columnCustomizer } = useColumnVisibility({
    persistenceKey: 'attendance_table',
    columns: ALL_ATTENDANCE_TABLE_COLUMNS
  });

  const isSuperUser = useMemo(() => {
    const roleName = String(profile?.role?.name || '').toLowerCase();
    const isAdminRole =
      permissionChecker.isSuperAdmin() ||
      roleName.includes('projectmanager') ||
      roleName.includes('manager');
    if (isAdminRole) return true;
    const perms = permissionChecker as any;
    return typeof perms?.hasResourceAccess === 'function'
      ? perms.hasResourceAccess('attendance', 'get') && roleName !== 'auditjunior'
      : false;
  }, [permissionChecker, profile]);

  const [viewMode, setViewMode] = useState<AttendanceViewMode>('my');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [isExportViewOpen, setIsExportViewOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (profile && !initialized) {
      setViewMode(isSuperUser ? 'all-today' : 'my');
      setInitialized(true);
    }
  }, [profile, isSuperUser, initialized]);

  const { data: usersData } = useUser({
    status: 'active',
    limit: 200,
    page: 1,
    keywords: ''
  });

  const sortedUsers = useMemo(() => {
    const list = extractRows(usersData);
    return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [usersData]);

  const { data: todayData } = useTodayAllUsersAttendence();
  const { data: myData } = useGetMyAttendence();
  const { data: dateWiseAttendance, isPending: dateWisePending } =
    useDateWiseAllUsersAttendence(
      selectedDate,
      !!selectedDate && viewMode === 'date-wise'
    );

  const summaryCards = useMemo(() => {
    if (viewMode === 'all-today' || (viewMode === 'date-wise' && selectedDate)) {
      const rows =
        viewMode === 'all-today'
          ? extractRows(todayData)
          : extractRows(dateWiseAttendance);
      const totalStaff = sortedUsers.length || rows.length;
      const present = rows.filter((r: any) => !!r?.clockIn).length;
      const checkedOut = rows.filter((r: any) => !!r?.clockOut).length;
      const stillActive = Math.max(0, present - checkedOut);
      const absent = Math.max(0, totalStaff - present);

      return [
        { label: 'Present', value: present, sub: `of ${totalStaff} active staff` },
        { label: 'Still Active', value: stillActive, sub: 'Currently clocked in' },
        { label: 'Checked Out', value: checkedOut, sub: 'Completed shift' },
        { label: 'Not Checked In', value: absent, sub: viewMode === 'all-today' ? 'Today' : selectedDate }
      ];
    }

    const myRows = extractRows(myData);
    const completed = myRows.filter((r: any) => !!r?.clockIn && !!r?.clockOut).length;
    const missingOut = myRows.filter((r: any) => !!r?.clockIn && !r?.clockOut).length;
    const latest = myRows[0]?.date || '—';

    return [
      { label: 'Days Logged', value: myRows.length, sub: 'Recorded entries' },
      { label: 'Completed Shifts', value: completed, sub: 'Clocked in & out' },
      { label: 'Missing Check-out', value: missingOut, sub: 'Needs review' },
      { label: 'Latest Entry', value: latest, sub: 'Most recent date' }
    ];
  }, [viewMode, selectedDate, todayData, dateWiseAttendance, myData, sortedUsers.length]);

  const handleDateChange = (_date: any, dateString: string | string[]) => {
    setSelectedDate(Array.isArray(dateString) ? dateString[0] : dateString || '');
  };

  if (isExportViewOpen) {
    return (
      <AttendanceExportPage
        onBack={() => setIsExportViewOpen(false)}
        initialDate={selectedDate || undefined}
        initialUserId={viewMode === 'by-user' && selectedUserId ? selectedUserId : undefined}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Minimal 4-Card Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-slate-200 bg-white p-4"
          >
            <div className="text-xs text-slate-500">{card.label}</div>
            <div className="text-2xl font-semibold text-[#111827] mt-1 truncate">
              {card.value}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 truncate">
              {card.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Main Card with Single-Row Toolbar (No Redundant Title) */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {isSuperUser && (
              <Segmented
                value={viewMode}
                onChange={(val) => {
                  const next = val as AttendanceViewMode;
                  setViewMode(next);
                  if (next === 'by-user' && !selectedUserId && sortedUsers[0]?.id) {
                    setSelectedUserId(sortedUsers[0].id);
                  }
                }}
                options={[
                  { value: 'all-today', label: 'Today' },
                  { value: 'analytics', label: 'Analytics' },
                  { value: 'date-wise', label: 'By Date' },
                  { value: 'by-user', label: 'By Staff' },
                  { value: 'my', label: 'My Logs' }
                ]}
              />
            )}

            {viewMode === 'date-wise' && isSuperUser && (
              <DatePicker
                onChange={handleDateChange}
                placeholder="Select date"
                format="YYYY-MM-DD"
                allowClear
                className="w-40"
              />
            )}

            {viewMode === 'by-user' && isSuperUser && (
              <Select
                showSearch
                placeholder="Select staff member"
                optionFilterProp="label"
                value={selectedUserId || undefined}
                onChange={setSelectedUserId}
                className="w-60"
                options={sortedUsers.map((u: any) => ({
                  value: u.id,
                  label: `${u.name} (${u.email})`
                }))}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode !== 'analytics' && (
              <Input
                allowClear
                prefix={<SearchOutlined className="text-slate-400" />}
                placeholder="Search staff, date, or remark..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-56"
                aria-label="Search attendance"
              />
            )}
            <Button
              icon={<DownloadOutlined />}
              onClick={() => setIsExportViewOpen(true)}
            >
              Export
            </Button>
            {columnCustomizer}
          </div>
        </div>

        <div className="p-4 overflow-x-auto">
          {viewMode === 'analytics' && isSuperUser ? (
            <AttendanceAnalyticsPanel
              attendanceRows={
                selectedDate ? extractRows(dateWiseAttendance) : extractRows(todayData)
              }
              activeUsers={sortedUsers}
              dateLabel={selectedDate || 'Today'}
            />
          ) : viewMode === 'all-today' && isSuperUser ? (
            <AttendenceTable
              viewType="today-all"
              searchQuery={searchQuery}
              visibleColumnKeys={visibleColumnKeys}
            />
          ) : viewMode === 'date-wise' && isSuperUser ? (
            selectedDate ? (
              <AttendenceTable
                viewType="date-wise"
                selectedDate={selectedDate}
                dateWiseData={dateWiseAttendance}
                isPending={dateWisePending}
                searchQuery={searchQuery}
                visibleColumnKeys={visibleColumnKeys}
              />
            ) : (
              <div className="py-12 text-center text-sm text-slate-500">
                Choose a date above to view attendance for all staff.
              </div>
            )
          ) : viewMode === 'by-user' && isSuperUser && selectedUserId ? (
            <AttendenceTable
              viewType="by-user"
              selectedUserId={selectedUserId}
              searchQuery={searchQuery}
              visibleColumnKeys={visibleColumnKeys}
            />
          ) : (
            <AttendenceTable
              viewType="my"
              searchQuery={searchQuery}
              visibleColumnKeys={visibleColumnKeys}
            />
          )}
        </div>
      </div>

      {/* Mobile Search Toggle */}
      {isMobile && showMobileSearch && (
        <div className="fixed inset-x-3 bottom-20 z-40 rounded-lg border border-slate-200 bg-white p-2 shadow-lg">
          <Input.Search
            placeholder="Search attendance..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            allowClear
            autoFocus
          />
        </div>
      )}

      {isMobile && (
        <div className="fixed bottom-5 right-4 z-40 flex flex-col gap-2">
          <Tooltip title="Search" placement="left">
            <Button
              type="primary"
              shape="circle"
              size="large"
              icon={showMobileSearch ? <CloseOutlined /> : <SearchOutlined />}
              onClick={() => setShowMobileSearch((prev) => !prev)}
              aria-label="Search attendance"
            />
          </Tooltip>
        </div>
      )}
    </div>
  );
};

export default Attendence;
