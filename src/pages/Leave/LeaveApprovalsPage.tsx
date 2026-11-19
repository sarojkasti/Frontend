import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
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
  Avatar,
  Form,
  Row,
  Col,
} from 'antd';
import {
  ArrowLeftOutlined,
  EyeOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  QuestionCircleOutlined,
  SearchOutlined,
  UserOutlined,
  ClockCircleOutlined,
  DownOutlined,
  UpOutlined,
} from '@ant-design/icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import moment from 'moment';
import { useSession } from '../../context/SessionContext';
import {
  approveLeave,
  rejectLeave,
  requestLeaveClarification,
} from '../../service/leave.service';
import { usePendingApprovals } from '../../hooks/leave/usePendingApprovals';
import LeaveDetailsModal from '../../components/Leave/LeaveDetailsModal';
import { LeaveType } from '../../types/leave';
import { getLeaveStatusColor, getLeaveStatusText } from '../../utils/leaveHelpers';
import { PowerTable, PowerTableColumn, useColumnVisibility } from '@/components/Table';
import { useIsMobile } from '@/hooks/useIsMobile';

const { Title, Text } = Typography;
const { TextArea } = Input;

const APPROVAL_COLUMNS = [
  { key: 'user', label: 'Employee', required: true },
  { key: 'type', label: 'Type' },
  { key: 'period', label: 'Period' },
  { key: 'days', label: 'Days' },
  { key: 'reason', label: 'Reason' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Actions', required: true },
];

export const LeaveApprovalsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile } = useSession();
  const { isMobile } = useIsMobile();
  const userId = (profile as any)?.id;

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Modals state
  const [selectedLeave, setSelectedLeave] = useState<LeaveType | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  // Admin notification selection modal state (for managers)
  const [selectedAdmins, setSelectedAdmins] = useState<string[]>([]);
  const [showAdminSelection, setShowAdminSelection] = useState<boolean>(false);
  const [currentLeaveId, setCurrentLeaveId] = useState<string | null>(null);

  // Clarification request modal state
  const [clarificationTarget, setClarificationTarget] = useState<LeaveType | null>(null);
  const [clarificationNotes, setClarificationNotes] = useState<string>('');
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
    persistenceKey: 'leave_approvals_page_table',
    columns: APPROVAL_COLUMNS,
    size: 'middle',
  });

  // Query pending approvals
  const { data: pendingApprovals = [], isLoading: approvalsLoading } = usePendingApprovals();

  // Query admins for manager notification step
  const { data: adminUsers = [], isLoading: adminsLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      try {
        const response = await axios.get(`${import.meta.env.VITE_BACKEND_URI}/users`, {
          params: { role: 'admin', status: 'active', limit: 50, page: 1 },
        });
        return response.data.results || [];
      } catch (error) {
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  // Mutations
  const approveMutation = useMutation({
    mutationFn: ({ leaveId, notifyAdmins }: { leaveId: string; notifyAdmins?: string[] }) => {
      return approveLeave(leaveId, notifyAdmins);
    },
    onSuccess: () => {
      message.success('Leave approved successfully');
      queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['user-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Failed to approve leave');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ leaveId }: { leaveId: string }) => {
      return rejectLeave(leaveId, userId);
    },
    onSuccess: () => {
      message.success('Leave rejected');
      queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['user-leaves'] });
      queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
    },
    onError: (error: any) => {
      message.error(error?.response?.data?.message || 'Failed to reject leave');
    },
  });

  const handleApprove = (leaveId: string) => {
    const isManager =
      (profile as any)?.role?.name === 'manager' ||
      (profile as any)?.role?.name === 'project_manager' ||
      (profile as any)?.role?.name === 'projectmanager';

    if (isManager) {
      setCurrentLeaveId(leaveId);
      setShowAdminSelection(true);
    } else {
      approveMutation.mutate({ leaveId });
    }
  };

  const handleFinalizeApproval = async () => {
    if (currentLeaveId) {
      if (selectedAdmins.length === 0) {
        message.error('Please select at least one admin to notify');
        return;
      }
      try {
        await approveMutation.mutateAsync({
          leaveId: currentLeaveId,
          notifyAdmins: selectedAdmins,
        });
        setShowAdminSelection(false);
        setCurrentLeaveId(null);
        setSelectedAdmins([]);
      } catch (error) {
        // Handled in mutation onError
      }
    }
  };

  const handleSendClarification = async () => {
    if (!clarificationTarget || !clarificationNotes.trim()) {
      message.error('Please provide questions or notes for the applicant');
      return;
    }
    try {
      setIsSubmittingClarification(true);
      await requestLeaveClarification(clarificationTarget.id, clarificationNotes.trim());
      message.success('Clarification request sent to applicant');
      setClarificationTarget(null);
      setClarificationNotes('');
      queryClient.invalidateQueries({ queryKey: ['pending-approvals'] });
    } catch (err: any) {
      message.error(err?.response?.data?.message || 'Failed to send clarification request');
    } finally {
      setIsSubmittingClarification(false);
    }
  };

  // Filter approvals
  const filteredApprovals = useMemo(() => {
    if (!Array.isArray(pendingApprovals)) return [];
    let list = pendingApprovals;

    if (statusFilter !== 'all') {
      list = list.filter((l: any) => l.status === statusFilter);
    }

    if (typeFilter !== 'all') {
      list = list.filter((l: any) => (l.leaveType?.name || l.type) === typeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((l: any) => {
        const userName = (l.user?.name || '').toLowerCase();
        const userEmail = (l.user?.email || '').toLowerCase();
        const type = (l.leaveType?.name || l.type || '').toLowerCase();
        const reason = (l.reason || '').toLowerCase();
        return (
          userName.includes(q) ||
          userEmail.includes(q) ||
          type.includes(q) ||
          reason.includes(q)
        );
      });
    }

    return list;
  }, [pendingApprovals, statusFilter, typeFilter, searchQuery]);

  // Unique leave types
  const uniqueLeaveTypes = useMemo(() => {
    if (!Array.isArray(pendingApprovals)) return [];
    const set = new Set<string>();
    pendingApprovals.forEach((l: any) => {
      const name = l.leaveType?.name || l.type;
      if (name) set.add(name);
    });
    return Array.from(set);
  }, [pendingApprovals]);

  // Summary counts
  const summaryCounts = useMemo(() => {
    if (!Array.isArray(pendingApprovals))
      return { total: 0, pending: 0, managerApproved: 0, clarification: 0 };
    return {
      total: pendingApprovals.length,
      pending: pendingApprovals.filter((l: any) => l.status === 'pending').length,
      managerApproved: pendingApprovals.filter(
        (l: any) => l.status === 'approved_by_manager'
      ).length,
      clarification: pendingApprovals.filter(
        (l: any) => l.status === 'clarification_requested'
      ).length,
    };
  }, [pendingApprovals]);

  // Approvals columns
  const approvalsColumns: PowerTableColumn<LeaveType>[] = [
    {
      title: 'Employee',
      key: 'user',
      defaultWidth: 200,
      sorter: (a: LeaveType, b: LeaveType) =>
        (a.user?.name || '').localeCompare(b.user?.name || ''),
      render: (record: LeaveType) => (
        <div className="flex items-center gap-2.5">
          <Avatar
            style={{ backgroundColor: '#1677ff' }}
            icon={<UserOutlined />}
            size="small"
          >
            {record.user?.name?.charAt(0).toUpperCase()}
          </Avatar>
          <div className="min-w-0">
            <div className="font-semibold text-slate-800 text-xs truncate">
              {record.user?.name || 'Unknown'}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {record.user?.role?.displayName || record.user?.role?.name || record.user?.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      defaultWidth: 150,
      key: 'type',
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
      defaultWidth: 190,
      sorter: (a: LeaveType, b: LeaveType) => moment(a.startDate).diff(moment(b.startDate)),
      render: (record: LeaveType) => {
        if (record.isCustomDates && record.customDates) {
          const sorted = [...record.customDates].sort();
          return (
            <div>
              <div className="font-semibold text-slate-800 text-xs">Custom Dates</div>
              <Text type="secondary" style={{ fontSize: '11px' }}>
                {sorted.length <= 2
                  ? sorted.map((d) => moment(d).format('MMM DD')).join(', ')
                  : `${sorted.slice(0, 2).map((d) => moment(d).format('MMM DD')).join(', ')} +${sorted.length - 2} more`}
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
              <div className="text-[11px] text-slate-500">
                {record.startTime} - {record.endTime}
              </div>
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
        if (record.isFractional) return `${record.fractionalDuration || 0.5} day`;
        if (record.isCustomDates && record.customDates)
          return `${record.customDates.length} days`;
        const days = moment(record.endDate).diff(moment(record.startDate), 'days') + 1;
        return `${days} ${days === 1 ? 'day' : 'days'}`;
      },
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      defaultWidth: 180,
      render: (reason: string) => (
        <span className="text-slate-600 text-xs line-clamp-2" title={reason || 'No reason'}>
          {reason || '—'}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      defaultWidth: 150,
      key: 'status',
      render: (status: string) => (
        <Tag color={getLeaveStatusColor(status)} className="font-semibold px-2 py-0.5 rounded-full">
          {getLeaveStatusText(status)}
        </Tag>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 160,
      defaultWidth: 160,
      required: true,
      fixed: 'right',
      render: (record: LeaveType) => (
        <Space size={4}>
          <Tooltip title="View Details">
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

          <Tooltip title="Request Clarification">
            <Button
              type="text"
              size="small"
              icon={<QuestionCircleOutlined className="text-amber-500" />}
              onClick={() => {
                setClarificationTarget(record);
                setClarificationNotes(record.clarificationNotes || '');
              }}
            />
          </Tooltip>

          <Tooltip title="Approve Request">
            <Button
              type="text"
              size="small"
              icon={<CheckCircleOutlined className="text-green-600" />}
              onClick={() => handleApprove(record.id)}
              loading={approveMutation.isPending && currentLeaveId === record.id}
            />
          </Tooltip>

          <Popconfirm
            title="Reject this leave request?"
            description="Are you sure you want to reject this request?"
            onConfirm={() => rejectMutation.mutate({ leaveId: record.id })}
            okText="Reject"
            cancelText="Cancel"
            okButtonProps={{ danger: true }}
          >
            <Tooltip title="Reject Request">
              <Button
                type="text"
                size="small"
                danger
                icon={<CloseCircleOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // Mobile card renderer
  const renderApprovalCard = (record: LeaveType) => {
    const isExpanded = expandedCardIds.includes(String(record.id));
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 mb-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Avatar size="small" style={{ backgroundColor: '#1677ff' }}>
              {record.user?.name?.charAt(0).toUpperCase()}
            </Avatar>
            <div>
              <div className="font-bold text-slate-800 text-xs">
                {record.user?.name}
              </div>
              <div className="text-[11px] text-slate-400">
                {record.leaveType?.name || record.type}
              </div>
            </div>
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
            <Button
              type="primary"
              size="small"
              className="bg-green-600 hover:bg-green-700"
              icon={<CheckCircleOutlined />}
              onClick={() => handleApprove(record.id)}
            >
              Approve
            </Button>
            <Popconfirm
              title="Reject request?"
              onConfirm={() => rejectMutation.mutate({ leaveId: record.id })}
              okButtonProps={{ danger: true }}
            >
              <Button type="text" size="small" danger icon={<CloseCircleOutlined />}>
                Reject
              </Button>
            </Popconfirm>
          </Space>
        </div>

        {isExpanded && (
          <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500 flex flex-col gap-1">
            <div>
              Dates: {moment(record.startDate).format('MMM DD, YYYY')} -{' '}
              {moment(record.endDate).format('MMM DD, YYYY')}
            </div>
            <div>Applied on: {moment(record.createdAt).format('MMM DD, YYYY')}</div>
            <div>Employee Email: {record.user?.email}</div>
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
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600 shadow-sm">
            <ClockCircleOutlined className="text-2xl" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <Title level={3} style={{ margin: 0, fontWeight: 700, color: '#0f172a' }}>
                Incoming Request Approvals
              </Title>
              {summaryCounts.total > 0 && (
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                  {summaryCounts.total} Pending
                </span>
              )}
            </div>
            <Text type="secondary" className="text-xs sm:text-sm text-slate-500">
              Review and take action on employee leave requests requiring your approval
            </Text>
          </div>
        </div>

        {!isMobile && columnCustomizer}
      </div>

      {/* KPI Summary Cards */}
      <Row gutter={[12, 12]} className="mb-5">
        <Col xs={12} sm={6}>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-2xs">
            <div className="text-xs font-semibold text-slate-500">Total In Queue</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">
              {summaryCounts.total}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div className="bg-[#fffbeb] border border-[#fde68a] rounded-2xl p-4 shadow-2xs">
            <div className="text-xs font-semibold text-[#d97706]">Pending Manager</div>
            <div className="text-2xl font-bold text-[#b45309] mt-1">
              {summaryCounts.pending}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-2xl p-4 shadow-2xs">
            <div className="text-xs font-semibold text-[#2563eb]">Approved by Manager</div>
            <div className="text-2xl font-bold text-[#1d4ed8] mt-1">
              {summaryCounts.managerApproved}
            </div>
          </div>
        </Col>
        <Col xs={12} sm={6}>
          <div className="bg-[#fff7ed] border border-[#ffedd5] rounded-2xl p-4 shadow-2xs">
            <div className="text-xs font-semibold text-[#ea580c]">Clarification Needed</div>
            <div className="text-2xl font-bold text-[#c2410c] mt-1">
              {summaryCounts.clarification}
            </div>
          </div>
        </Col>
      </Row>

      {/* Search & Filter Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 mb-4 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <Input.Search
          placeholder="Search by employee, leave type, or reason..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          allowClear
          className="w-full md:w-80"
        />

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <Select
            value={statusFilter}
            onChange={(v) => setStatusFilter(v)}
            style={{ width: 170 }}
            options={[
              { label: 'All Statuses', value: 'all' },
              { label: 'Pending Manager', value: 'pending' },
              { label: 'Approved by Manager', value: 'approved_by_manager' },
              { label: 'Clarification Needed', value: 'clarification_requested' },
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
          columns={approvalsColumns}
          dataSource={filteredApprovals}
          loading={approvalsLoading}
          rowKey="id"
          enableResize
          enableColumnSearch
          visibleColumnKeys={visibleColumnKeys}
          showToolbar={false}
          persistenceKey="leave_incoming_approvals"
          pagination={{ pageSize: 10, showSizeChanger: true }}
          locale={{ emptyText: 'No pending leave approvals found' }}
          renderMobileCard={renderApprovalCard}
        />
      </Card>

      {/* Details Modal */}
      <LeaveDetailsModal
        visible={isDetailsModalOpen}
        leave={selectedLeave}
        onCancel={() => {
          setIsDetailsModalOpen(false);
          setSelectedLeave(null);
        }}
      />

      {/* Manager -> Admin Selection Modal */}
      <Modal
        title="Select Admins to Notify"
        open={showAdminSelection}
        onCancel={() => {
          setShowAdminSelection(false);
          setCurrentLeaveId(null);
          setSelectedAdmins([]);
        }}
        onOk={handleFinalizeApproval}
        confirmLoading={approveMutation.isPending}
        okButtonProps={{ disabled: selectedAdmins.length === 0 }}
      >
        <Form layout="vertical">
          <Form.Item
            label="Select Admins to be notified:"
            required
            validateStatus={selectedAdmins.length === 0 ? 'error' : 'success'}
            help={selectedAdmins.length === 0 ? 'Please select at least one admin' : ''}
          >
            <Select
              mode="multiple"
              style={{ width: '100%' }}
              placeholder="Select admins to notify (required)"
              value={selectedAdmins}
              onChange={(values) => setSelectedAdmins(values)}
              loading={adminsLoading}
              optionFilterProp="children"
            >
              {adminUsers.map((user: any) => (
                <Select.Option key={user.id} value={user.id}>
                  {user.name} ({user.email})
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <div className="text-xs text-slate-500">
            Selected admins will be notified immediately and will provide final approval.
          </div>
        </Form>
      </Modal>

      {/* Request Clarification Modal */}
      <Modal
        title="Request Clarification"
        open={!!clarificationTarget}
        onCancel={() => {
          setClarificationTarget(null);
          setClarificationNotes('');
        }}
        onOk={handleSendClarification}
        confirmLoading={isSubmittingClarification}
      >
        {clarificationTarget && (
          <div className="flex flex-col gap-3 py-2">
            <div className="text-xs text-slate-600">
              Requesting clarification from{' '}
              <span className="font-semibold">{clarificationTarget.user?.name}</span> for{' '}
              <span className="font-semibold">{clarificationTarget.leaveType?.name || clarificationTarget.type}</span>.
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Questions or Details Needed:
              </label>
              <TextArea
                rows={4}
                value={clarificationNotes}
                onChange={(e) => setClarificationNotes(e.target.value)}
                placeholder="Specify what information or documentation is needed..."
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default LeaveApprovalsPage;
