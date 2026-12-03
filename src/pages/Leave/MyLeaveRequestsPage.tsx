import React, { useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Button,
  Tag,
  Space,
  Typography,
  Input,
  Select,
  Popconfirm,
  Tooltip,
  message,
  Modal,
  Row,
  Col,
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  CalendarOutlined,
  MessageOutlined,
  CloseOutlined,
  DownOutlined,
  UpOutlined,
} from '@ant-design/icons';
import Highlighter from 'react-highlight-words';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import moment from 'moment';
import { useSession } from '../../context/SessionContext';
import {
  fetchUserLeaves,
  fetchLeavesForUser,
  rejectLeave,
  respondLeaveClarification,
} from '../../service/leave.service';
import { useDeleteLeave } from '../../hooks/leave';
import LeaveRequestModal from '../../components/Leave/LeaveRequestModal';
import LeaveDetailsModal from '../../components/Leave/LeaveDetailsModal';
import EditLeaveModal from '../../components/Leave/EditLeaveModal';
import { LeaveType } from '../../types/leave';
import { getLeaveStatusColor, getLeaveStatusText } from '../../utils/leaveHelpers';
import { canApplyForLeave as checkCanApplyForLeave } from '../../utils/permissionHelpers';
import { PowerTable, PowerTableColumn, useColumnVisibility } from '@/components/Table';
import { useIsMobile } from '@/hooks/useIsMobile';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface MyLeaveRequestsPageProps {
  userId?: string;
}

const MY_LEAVE_COLUMNS = [
  { key: 'type', label: 'Leave Type', required: true },
  { key: 'period', label: 'Period' },
  { key: 'days', label: 'Days' },
  { key: 'reason', label: 'Reason' },
  { key: 'status', label: 'Status' },
  { key: 'approver', label: 'Approvers' },
  { key: 'actions', label: 'Actions', required: true },
];

export const MyLeaveRequestsPage: React.FC<MyLeaveRequestsPageProps> = ({
  userId: propUserId,
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, permissions } = useSession();
  const { isMobile } = useIsMobile();
  const userId = propUserId || (profile as any)?.id;

  const permissionsArr = permissions || [];
  const canApply = permissionsArr.length > 0 ? checkCanApplyForLeave(permissionsArr) : false;

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  // Column search state
  const [searchText, setSearchText] = useState('');
  const [searchedColumn, setSearchedColumn] = useState('');
  const searchInput = useRef<any>(null);

  // Modals state
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [selectedLeave, setSelectedLeave] = useState<LeaveType | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [leaveToEdit, setLeaveToEdit] = useState<LeaveType | null>(null);

  // Clarification response modal
  const [clarifyTarget, setClarifyTarget] = useState<LeaveType | null>(null);
  const [clarifyResponseText, setClarifyResponseText] = useState('');
  const [isSubmittingClarification, setIsSubmittingClarification] = useState(false);

  // Mobile card expand state
  const [expandedCardIds, setExpandedCardIds] = useState<string[]>([]);
  const toggleExpandCard = (id: string | number) => {
    const strId = String(id);
    setExpandedCardIds((prev) =>
      prev.includes(strId) ? prev.filter((i) => i !== strId) : [...prev, strId]
    );
  };

  // Column visibility
  const { visibleColumnKeys, columnCustomizer } = useColumnVisibility({
    persistenceKey: 'my_leave_requests_page_table',
    columns: MY_LEAVE_COLUMNS,
    size: 'middle',
  });

  // Query leaves
  const { data: userLeaves = [], isLoading: leavesLoading } = useQuery({
    queryKey: ['user-leaves', userId],
    queryFn: () => (propUserId ? fetchLeavesForUser(userId) : fetchUserLeaves()),
    enabled: !!userId,
  });

  // Delete mutation
  const deleteLeaveMutation = useDeleteLeave();
  const handleDeleteLeave = async (leaveId: string) => {
    try {
      await deleteLeaveMutation.mutateAsync(leaveId);
      message.success('Leave request deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['user-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
    } catch (error: any) {
      message.error(error?.response?.data?.message || 'Failed to delete leave request');
    }
  };

  // Reject / Cancel mutation
  const rejectMutation = useMutation({
    mutationFn: ({ leaveId }: { leaveId: string }) => rejectLeave(leaveId, userId),
    onSuccess: () => {
      message.success('Leave request cancelled');
      queryClient.invalidateQueries({ queryKey: ['user-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Failed to cancel leave');
    },
  });

  const handleCancelLeave = async (leaveId: string) => {
    await rejectMutation.mutateAsync({ leaveId });
  };

  const handleEditLeave = (leave: LeaveType) => {
    setLeaveToEdit(leave);
    setIsEditMode(true);
  };

  const handleRespondClarification = async () => {
    if (!clarifyTarget || !clarifyResponseText.trim()) {
      message.error('Please enter your clarification response');
      return;
    }
    try {
      setIsSubmittingClarification(true);
      await respondLeaveClarification(clarifyTarget.id, clarifyResponseText.trim());
      message.success('Response submitted to approver');
      setClarifyTarget(null);
      setClarifyResponseText('');
      queryClient.invalidateQueries({ queryKey: ['user-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Failed to submit response');
    } finally {
      setIsSubmittingClarification(false);
    }
  };

  // Filter leaves
  const filteredUserLeaves = useMemo(() => {
    if (!Array.isArray(userLeaves)) return [];
    let list = userLeaves;

    if (statusFilter !== 'all') {
      list = list.filter((l: any) => {
        if (statusFilter === 'pending') {
          return ['pending', 'approved_by_manager', 'clarification_requested'].includes(l.status);
        }
        return l.status === statusFilter;
      });
    }

    if (typeFilter !== 'all') {
      list = list.filter((l: any) => (l.leaveType?.name || l.type) === typeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((l: any) => {
        const type = (l.leaveType?.name || l.type || '').toLowerCase();
        const reason = (l.reason || '').toLowerCase();
        const status = (l.status || '').toLowerCase();
        return type.includes(q) || reason.includes(q) || status.includes(q);
      });
    }

    return list;
  }, [userLeaves, statusFilter, typeFilter, searchQuery]);

  // Unique leave types for filter dropdown
  const uniqueLeaveTypes = useMemo(() => {
    if (!Array.isArray(userLeaves)) return [];
    const set = new Set<string>();
    userLeaves.forEach((l: any) => {
      const name = l.leaveType?.name || l.type;
      if (name) set.add(name);
    });
    return Array.from(set);
  }, [userLeaves]);

  // Summary counts
  const summaryCounts = useMemo(() => {
    if (!Array.isArray(userLeaves)) return { total: 0, approved: 0, pending: 0, rejected: 0 };
    return {
      total: userLeaves.length,
      approved: userLeaves.filter((l: any) => l.status === 'approved').length,
      pending: userLeaves.filter((l: any) =>
        ['pending', 'approved_by_manager', 'clarification_requested'].includes(l.status)
      ).length,
      rejected: userLeaves.filter((l: any) => l.status === 'rejected').length,
    };
  }, [userLeaves]);

  // Table Columns
  const myLeavesColumns: PowerTableColumn<LeaveType>[] = [
    {
      title: 'Type',
      dataIndex: 'type',
      defaultWidth: 150,
      key: 'type',
      sorter: (a: LeaveType, b: LeaveType) => {
        const typeA = a.leaveType?.name || a.type;
        const typeB = b.leaveType?.name || b.type;
        return typeA.localeCompare(typeB);
      },
      render: (type: string, record: LeaveType) => (
        <Space size={6} wrap>
          <Tag color="blue" className="font-medium">
            {record.leaveType?.name || type}
          </Tag>
          {record.isFractional && (
            <Tag color="cyan">
              {record.fractionalType === 'first_half'
                ? '1st Half'
                : record.fractionalType === 'second_half'
                ? '2nd Half'
                : 'Half Day'}
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: 'Period',
      key: 'period',
      defaultWidth: 200,
      sorter: (a: LeaveType, b: LeaveType) => moment(a.startDate).diff(moment(b.startDate)),
      render: (record: LeaveType) => {
        if (record.isCustomDates && record.customDates) {
          const sortedDates = [...record.customDates].sort();
          return (
            <div>
              <div className="font-semibold text-slate-800 text-xs">Custom Dates</div>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                {sortedDates.length <= 3
                  ? sortedDates.map((date) => moment(date).format('MMM DD, YYYY')).join(', ')
                  : `${sortedDates
                      .slice(0, 2)
                      .map((date) => moment(date).format('MMM DD'))
                      .join(', ')} +${sortedDates.length - 2} more`}
              </Text>
            </div>
          );
        }
        return (
          <div>
            <div className="font-semibold text-slate-800 text-xs">
              {moment(record.startDate).format('MMM DD, YYYY')} -{' '}
              {moment(record.endDate).format('MMM DD, YYYY')}
            </div>
            {record.isFractional && record.startTime && record.endTime && (
              <Text type="secondary" style={{ fontSize: '11px' }}>
                {record.startTime} - {record.endTime}
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: 'Days',
      key: 'days',
      defaultWidth: 100,
      render: (record: LeaveType) => {
        if (record.isFractional) {
          return `${record.fractionalDuration || 0.5} day`;
        }
        if (record.isCustomDates && record.customDates) {
          return `${record.customDates.length} days`;
        }
        const start = moment(record.startDate);
        const end = moment(record.endDate);
        const days = end.diff(start, 'days') + 1;
        return `${days} ${days === 1 ? 'day' : 'days'}`;
      },
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      defaultWidth: 200,
      render: (reason: string) => (
        <span className="text-slate-600 text-xs line-clamp-2" title={reason || 'No reason provided'}>
          {reason || '—'}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      defaultWidth: 140,
      key: 'status',
      render: (status: string) => {
        const color = getLeaveStatusColor(status);
        const text = getLeaveStatusText(status);
        return (
          <Tag color={color} className="font-semibold px-2 py-0.5 rounded-full">
            {text}
          </Tag>
        );
      },
    },
    {
      title: 'Approvers',
      key: 'approver',
      defaultWidth: 170,
      render: (record: LeaveType) => {
        const hasSeparateManagerApproval =
          !!record.managerApproverId && record.managerApproverId !== record.adminApproverId;
        const adminRole = record.adminApprover?.role?.name?.toLowerCase() || '';
        const adminTagLabel = ['superuser', 'superadmin'].includes(adminRole)
          ? 'Superuser Approved'
          : 'Admin Approved';

        return (
          <div className="flex flex-col gap-1 text-xs">
            {hasSeparateManagerApproval && (
              <Tooltip
                title={`Approved by: ${record.managerApprover?.name || 'Manager'} at ${
                  record.managerApprovalTime
                    ? moment(record.managerApprovalTime).format('MMM DD, YYYY HH:mm')
                    : ''
                }`}
              >
                <Tag color="cyan">Manager Approved</Tag>
              </Tooltip>
            )}
            {record.adminApproverId && (
              <Tooltip
                title={`Approved by: ${record.adminApprover?.name || 'Admin'} at ${
                  record.adminApprovalTime
                    ? moment(record.adminApprovalTime).format('MMM DD, YYYY HH:mm')
                    : ''
                }`}
              >
                <Tag color="purple">{adminTagLabel}</Tag>
              </Tooltip>
            )}
            {!hasSeparateManagerApproval && !record.adminApproverId && (
              <Text type="secondary" style={{ fontSize: '11px' }}>
                Pending review
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 130,
      defaultWidth: 130,
      required: true,
      fixed: 'right',
      render: (record: LeaveType) => {
        const isOwnLeave = record.user?.id === userId || !propUserId;
        const canEdit =
          isOwnLeave &&
          (record.status === 'pending' || record.status === 'approved_by_manager');
        const canDelete = isOwnLeave && record.status === 'pending';

        return (
          <Space size="small">
            <Tooltip title="View details">
              <Button
                type="text"
                size="small"
                icon={<EyeOutlined className="text-blue-600" />}
                onClick={() => {
                  setSelectedLeave(record);
                  setIsDetailsModalOpen(true);
                }}
              />
            </Tooltip>

            {record.status === 'clarification_requested' && (
              <Tooltip title="Respond to clarification">
                <Button
                  type="text"
                  size="small"
                  icon={<MessageOutlined className="text-orange-500" />}
                  onClick={() => {
                    setClarifyTarget(record);
                    setClarifyResponseText('');
                  }}
                />
              </Tooltip>
            )}

            {canEdit && (
              <Tooltip title="Edit request">
                <Button
                  type="text"
                  size="small"
                  icon={<EditOutlined className="text-slate-600" />}
                  onClick={() => handleEditLeave(record)}
                />
              </Tooltip>
            )}

            {canDelete && (
              <Popconfirm
                title="Delete this leave request?"
                description="This action cannot be undone."
                onConfirm={() => handleDeleteLeave(record.id)}
                okText="Yes"
                cancelText="No"
                okButtonProps={{ danger: true }}
              >
                <Tooltip title="Delete request">
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                  />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  // Mobile card renderer
  const renderMyLeaveCard = (record: LeaveType) => {
    const isExpanded = expandedCardIds.includes(String(record.id));
    const isOwnLeave = record.user?.id === userId || !propUserId;
    const canEdit =
      isOwnLeave &&
      (record.status === 'pending' || record.status === 'approved_by_manager');
    const canDelete = isOwnLeave && record.status === 'pending';

    let periodText = '';
    if (record.isCustomDates && record.customDates) {
      periodText = `${record.customDates.length} custom days`;
    } else {
      periodText = `${moment(record.startDate).format('MMM DD')} - ${moment(record.endDate).format('MMM DD, YYYY')}`;
    }

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 mb-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="font-bold text-slate-800 text-sm">
              {record.leaveType?.name || record.type}
            </div>
            <div className="text-xs text-slate-500">{periodText}</div>
          </div>
          <Tag color={getLeaveStatusColor(record.status)} className="m-0 font-medium">
            {getLeaveStatusText(record.status)}
          </Tag>
        </div>

        {record.reason && (
          <div className="text-xs text-slate-600 italic mt-2 bg-slate-50 p-2 rounded-lg">
            "{record.reason}"
          </div>
        )}

        <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
          <Button
            type="link"
            size="small"
            onClick={() => toggleExpandCard(record.id)}
            className="p-0 text-xs text-slate-500"
          >
            {isExpanded ? 'Less' : 'More'}{' '}
            {isExpanded ? <UpOutlined className="text-[10px]" /> : <DownOutlined className="text-[10px]" />}
          </Button>

          <Space size="small">
            <Button
              type="text"
              size="small"
              icon={<EyeOutlined className="text-blue-600" />}
              onClick={() => {
                setSelectedLeave(record);
                setIsDetailsModalOpen(true);
              }}
            >
              Details
            </Button>
            {canEdit && (
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => handleEditLeave(record)}
              >
                Edit
              </Button>
            )}
            {canDelete && (
              <Popconfirm
                title="Delete leave request?"
                onConfirm={() => handleDeleteLeave(record.id)}
                okButtonProps={{ danger: true }}
              >
                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            )}
          </Space>
        </div>

        {isExpanded && (
          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 flex flex-col gap-1">
            <div>
              Applied on: {moment(record.createdAt).format('MMM DD, YYYY HH:mm')}
            </div>
            {record.managerApprover && record.managerApproverId !== record.adminApproverId && (
              <div>Manager Approver: {record.managerApprover.name}</div>
            )}
            {record.adminApprover && (
              <div>
                {['superuser', 'superadmin'].includes(
                  record.adminApprover?.role?.name?.toLowerCase() || ''
                )
                  ? 'Superuser Approver'
                  : 'Admin Approver'}
                : {record.adminApprover.name}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 max-w-[1560px] mx-auto min-h-screen">
      {/* Top Navigation Back */}
      <div className="mb-4">
        <Button
          type="link"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/leave-management')}
          className="p-0 text-slate-600 hover:text-blue-600 font-semibold flex items-center gap-1.5"
        >
          Back to Leave Management
        </Button>
      </div>

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#0f172a' }}>
            My Leave Requests
          </Title>
          <Text type="secondary" className="text-xs sm:text-sm text-slate-500">
            View, track, and manage all your leave applications
          </Text>
        </div>

        <Space size="middle">
          {!isMobile && columnCustomizer}
          {canApply && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsRequestModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 rounded-xl h-10 px-4 font-semibold shadow-sm"
            >
              Request Leave
            </Button>
          )}
        </Space>
      </div>

      {/* Summary KPI Badges (clickable filters) */}
      <Row gutter={[12, 12]} className="mb-5">
        <Col xs={12} sm={6}>
          <div
            onClick={() => setStatusFilter('all')}
            className={`bg-gradient-to-br from-white to-slate-50/70 rounded-2xl p-4 cursor-pointer transition-all duration-150 border-2 shadow-2xs hover:-translate-y-0.5 hover:shadow-sm ${
              statusFilter === 'all'
                ? 'border-slate-600'
                : 'border-slate-200/90 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">Total Requests</span>
              <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center text-xs">
                <CalendarOutlined />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {summaryCounts.total}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div
            onClick={() => setStatusFilter('approved')}
            className={`bg-gradient-to-br from-white to-emerald-50/60 rounded-2xl p-4 cursor-pointer transition-all duration-150 border-2 shadow-2xs hover:-translate-y-0.5 hover:shadow-sm ${
              statusFilter === 'approved'
                ? 'border-emerald-500'
                : 'border-emerald-200/80 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-700">Approved</span>
              <span className="w-7 h-7 rounded-lg bg-emerald-100/80 text-emerald-600 flex items-center justify-center text-xs">
                <CheckCircleOutlined />
              </span>
            </div>
            <div className="text-2xl font-bold text-emerald-900 mt-2">
              {summaryCounts.approved}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div
            onClick={() => setStatusFilter('pending')}
            className={`bg-gradient-to-br from-white to-amber-50/60 rounded-2xl p-4 cursor-pointer transition-all duration-150 border-2 shadow-2xs hover:-translate-y-0.5 hover:shadow-sm ${
              statusFilter === 'pending'
                ? 'border-amber-500'
                : 'border-amber-200/80 hover:border-amber-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-700">Pending</span>
              <span className="w-7 h-7 rounded-lg bg-amber-100/80 text-amber-600 flex items-center justify-center text-xs">
                <ClockCircleOutlined />
              </span>
            </div>
            <div className="text-2xl font-bold text-amber-900 mt-2">
              {summaryCounts.pending}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div
            onClick={() => setStatusFilter('rejected')}
            className={`bg-gradient-to-br from-white to-rose-50/60 rounded-2xl p-4 cursor-pointer transition-all duration-150 border-2 shadow-2xs hover:-translate-y-0.5 hover:shadow-sm ${
              statusFilter === 'rejected'
                ? 'border-rose-500'
                : 'border-rose-200/80 hover:border-rose-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-rose-700">Rejected</span>
              <span className="w-7 h-7 rounded-lg bg-rose-100/80 text-rose-600 flex items-center justify-center text-xs">
                <CloseCircleOutlined />
              </span>
            </div>
            <div className="text-2xl font-bold text-rose-900 mt-2">
              {summaryCounts.rejected}
            </div>
          </div>
        </Col>
      </Row>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 mb-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <Input.Search
          placeholder="Search requests by type, reason, or status..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          allowClear
          className="w-full md:w-80"
        />

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <Select
            value={statusFilter}
            onChange={(v) => setStatusFilter(v)}
            style={{ width: 140 }}
            options={[
              { label: 'All Statuses', value: 'all' },
              { label: 'Pending', value: 'pending' },
              { label: 'Approved', value: 'approved' },
              { label: 'Rejected', value: 'rejected' },
            ]}
          />

          <Select
            value={typeFilter}
            onChange={(v) => setTypeFilter(v)}
            style={{ width: 160 }}
            options={[
              { label: 'All Types', value: 'all' },
              ...uniqueLeaveTypes.map((t) => ({ label: t, value: t })),
            ]}
          />
        </div>
      </div>

      {/* PowerTable Container */}
      <Card
        className="rounded-2xl border border-slate-200/80 shadow-sm"
        styles={{ body: { padding: isMobile ? '8px' : '16px' } }}
      >
        <PowerTable<LeaveType>
          columns={myLeavesColumns}
          dataSource={filteredUserLeaves}
          loading={leavesLoading}
          rowKey="id"
          enableResize
          enableColumnSearch
          visibleColumnKeys={visibleColumnKeys}
          showToolbar={false}
          persistenceKey="leave_my_requests"
          pagination={{ pageSize: 10, showSizeChanger: true }}
          locale={{ emptyText: 'No leave requests found' }}
          renderMobileCard={renderMyLeaveCard}
        />
      </Card>

      {/* Modals */}
      <LeaveRequestModal
        open={isRequestModalOpen && !isEditMode}
        onCancel={() => {
          setIsRequestModalOpen(false);
          setIsEditMode(false);
          setLeaveToEdit(null);
        }}
        onSuccess={() => {
          setIsRequestModalOpen(false);
          setIsEditMode(false);
          setLeaveToEdit(null);
          queryClient.invalidateQueries({ queryKey: ['user-leaves'] });
          queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
        }}
      />

      <EditLeaveModal
        open={isEditMode && leaveToEdit !== null}
        leave={leaveToEdit}
        onCancel={() => {
          setIsEditMode(false);
          setLeaveToEdit(null);
        }}
        onSuccess={() => {
          setIsEditMode(false);
          setLeaveToEdit(null);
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

      {/* Clarification Response Modal */}
      <Modal
        title="Respond to Clarification Request"
        open={!!clarifyTarget}
        onCancel={() => {
          setClarifyTarget(null);
          setClarifyResponseText('');
        }}
        onOk={handleRespondClarification}
        confirmLoading={isSubmittingClarification}
      >
        {clarifyTarget && (
          <div className="flex flex-col gap-3 py-2">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
              <span className="font-bold">Approver Note: </span>
              {clarifyTarget.clarificationNotes || 'Please provide additional details regarding your leave request.'}
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Your Response:
              </label>
              <TextArea
                rows={4}
                value={clarifyResponseText}
                onChange={(e) => setClarifyResponseText(e.target.value)}
                placeholder="Type your response here..."
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default MyLeaveRequestsPage;
