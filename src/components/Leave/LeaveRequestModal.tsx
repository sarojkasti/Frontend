import React, { useMemo, useState } from "react";
import {
  Modal,
  Form,
  Input,
  Select,
  DatePicker,
  Button,
  message,
  Tag,
  Divider,
  Alert,
  Segmented,
} from "antd";
import {
  CalendarOutlined,
} from "@ant-design/icons";
import moment from 'moment';
import dayjs from 'dayjs';
import { useCreateLeave } from "../../hooks/leave/useLeave";
import { useActiveLeaveTypes } from "../../hooks/useLeaveTypes";
import { useHolidays } from '../../hooks/holiday/useHoliday';
import { useApprovers } from "../../hooks/leave/useApprovers";
import { getLeaveCalendarView, fetchUserLeaves } from '../../service/leave.service';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';

const { RangePicker } = DatePicker;
const { TextArea } = Input;
interface LeaveRequestModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess?: () => void;
}
const LeaveRequestModal: React.FC<LeaveRequestModalProps> = ({
  open,
  onCancel,
  onSuccess,
}) => {
  const { profile } = useSession();
  const userRole = (profile as any)?.role?.name?.toLowerCase() || '';
  const isManagerOrAdmin = ['projectmanager', 'manager', 'admin', 'administrator', 'superuser'].includes(userRole);

  const [form] = Form.useForm();
  const [selectionMode, setSelectionMode] = useState<'single' | 'range'>('single');
  const createLeaveMutation = useCreateLeave();
  const { data: leaveTypes, isLoading: isLoadingLeaveTypes, error: leaveTypesError } = useActiveLeaveTypes();
  const { data: holidays = [] } = useHolidays();
  const { data: approvers = [], isLoading: isLoadingApprovers, error: approversError } = useApprovers();
  // Fetch user's existing leaves to check for conflicts
  const { data: existingLeaves = [] } = useQuery({
    queryKey: ['user-leaves', 'approved'],
    queryFn: () => fetchUserLeaves('approved'),
    enabled: open, // Only fetch when modal is open
  });
  // Ensure leaveTypes is always an array
  const validLeaveTypes = Array.isArray(leaveTypes) ? leaveTypes : [];
  // Memoize disabled dates for better performance
  const disabledDates = useMemo(() => {
    const disabledDateStrings = new Set<string>();
    // Add holidays to disabled dates
    if (Array.isArray(holidays)) {
      holidays.forEach((holiday: any) => {
        if (holiday.date) {
          disabledDateStrings.add(holiday.date);
        }
      });
    }
    // Add existing approved leave dates to disabled dates
    if (Array.isArray(existingLeaves)) {
      existingLeaves.forEach((leave: any) => {
        if (leave.status === 'approved') {
          // Handle both custom dates and date ranges for existing leaves
          if (leave.isCustomDates && Array.isArray(leave.customDates)) {
            // For existing leaves with custom dates
            leave.customDates.forEach((dateStr: string) => {
              disabledDateStrings.add(dateStr);
            });
          } else if (leave.startDate && leave.endDate) {
            // For existing leaves with date ranges
            const start = moment(leave.startDate);
            const end = moment(leave.endDate);
            const current = start.clone();
            while (current.isSameOrBefore(end)) {
              disabledDateStrings.add(current.format('YYYY-MM-DD'));
              current.add(1, 'day');
            }
          }
        }
      });
    }
    return disabledDateStrings;
  }, [holidays, existingLeaves]);
  const handleSubmit = async (values: any) => {
    try {
      let payload: any = {
        type: values.type,
        reason: values.reason || "",
        requestedManagerId: values.requestedManagerId,
      };

      let startDateStr = '';
      let endDateStr = '';

      if (selectionMode === 'single') {
        if (!values.singleDate) {
          message.error("Please select a date");
          return;
        }
        startDateStr = values.singleDate.format ? values.singleDate.format("YYYY-MM-DD") : moment(values.singleDate).format("YYYY-MM-DD");
        endDateStr = startDateStr;

        if (disabledDates.has(startDateStr)) {
          const holidayMatch = holidays.find((h: any) => h.date === startDateStr);
          if (holidayMatch) {
            message.error(`Cannot request leave on holiday: ${holidayMatch.title} (${moment(startDateStr).format('MMM DD, YYYY')})`);
            return;
          }
          const existingLeaveMatch = existingLeaves.find((leave: any) => {
            if (leave.status !== 'approved') return false;
            if (leave.isCustomDates && Array.isArray(leave.customDates)) {
              return leave.customDates.includes(startDateStr);
            } else if (leave.startDate && leave.endDate) {
              const leaveStart = moment(leave.startDate);
              const leaveEnd = moment(leave.endDate);
              const checkDate = moment(startDateStr);
              return checkDate.isBetween(leaveStart, leaveEnd, 'day', '[]');
            }
            return false;
          });
          if (existingLeaveMatch) {
            message.error(`Cannot request leave on ${moment(startDateStr).format('MMM DD, YYYY')} - overlaps with existing approved leave from ${moment(existingLeaveMatch.startDate).format('MMM DD, YYYY')} to ${moment(existingLeaveMatch.endDate).format('MMM DD, YYYY')}`);
            return;
          }
          message.error(`Cannot request leave on ${moment(startDateStr).format('MMM DD, YYYY')} - date is not available`);
          return;
        }
      } else {
        const [startObj, endObj] = values.dateRange || [];
        if (!startObj || !endObj) {
          message.error("Please select both start and end dates");
          return;
        }
        startDateStr = startObj.format ? startObj.format("YYYY-MM-DD") : moment(startObj).format("YYYY-MM-DD");
        endDateStr = endObj.format ? endObj.format("YYYY-MM-DD") : moment(endObj).format("YYYY-MM-DD");

        const cur = moment(startDateStr);
        const endM = moment(endDateStr);
        while (cur.isSameOrBefore(endM)) {
          const dateStr = cur.format("YYYY-MM-DD");
          if (disabledDates.has(dateStr)) {
            const holidayMatch = holidays.find((h: any) => h.date === dateStr);
            if (holidayMatch) {
              message.error(`Cannot request leave on holiday: ${holidayMatch.title} (${moment(dateStr).format('MMM DD, YYYY')})`);
              return;
            }
            const existingLeaveMatch = existingLeaves.find((leave: any) => {
              if (leave.status !== 'approved') return false;
              if (leave.isCustomDates && Array.isArray(leave.customDates)) {
                return leave.customDates.includes(dateStr);
              } else if (leave.startDate && leave.endDate) {
                const leaveStart = moment(leave.startDate);
                const leaveEnd = moment(leave.endDate);
                const checkDate = moment(dateStr);
                return checkDate.isBetween(leaveStart, leaveEnd, 'day', '[]');
              }
              return false;
            });
            if (existingLeaveMatch) {
              message.error(`Cannot request leave on ${moment(dateStr).format('MMM DD, YYYY')} - overlaps with existing approved leave from ${moment(existingLeaveMatch.startDate).format('MMM DD, YYYY')} to ${moment(existingLeaveMatch.endDate).format('MMM DD, YYYY')}`);
              return;
            }
            message.error(`Cannot request leave on ${moment(dateStr).format('MMM DD, YYYY')} - date is not available`);
            return;
          }
          cur.add(1, 'day');
        }
      }

      payload.startDate = startDateStr;
      payload.endDate = endDateStr;
      payload.isCustomDates = false;

      // Client-side: check for already approved leaves overlapping via calendar endpoint (approved leaves only)
      const calendarLeaves = await getLeaveCalendarView(payload.startDate, payload.endDate);
      if (Array.isArray(calendarLeaves) && calendarLeaves.length > 0) {
        message.error('Selected dates overlap with an already approved leave');
        return;
      }

      await createLeaveMutation.mutateAsync(payload);
      message.success("Leave request submitted successfully");
      form.resetFields();
      setSelectionMode('single');
      onSuccess?.();
      onCancel();
    } catch (error: any) {
      const errorMessage = error?.response?.data?.message || error?.message || "Failed to submit leave request";
      message.error(errorMessage);
    }
  };
  const handleCancel = () => {
    form.resetFields();
    setSelectionMode('single');
    onCancel();
  };
  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <CalendarOutlined className="text-blue-500" />
          <span>Request Leave</span>
        </div>
      }
      open={open}
      onCancel={handleCancel}
      footer={null}
      width={600}
      className="leave-request-modal"
      maskClosable={false}
      destroyOnClose={true}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        className="mt-4"
      >
        {leaveTypesError && (
          <Alert
            message="Error loading leave types"
            description="Please refresh the page or contact support if the issue persists."
            type="error"
            className="mb-4"
            showIcon
          />
        )}
        {!isLoadingLeaveTypes && validLeaveTypes.length === 0 && !leaveTypesError && (
          <Alert
            message="No leave types available"
            description="Please contact your administrator to set up leave types."
            type="warning"
            className="mb-4"
            showIcon
          />
        )}
        <Form.Item
          name="type"
          label="Leave Type"
          rules={[{ required: true, message: "Please select leave type" }]}
        >
          <Select
            placeholder="Select leave type"
            size="large"
            className="w-full"
            loading={isLoadingLeaveTypes}
            notFoundContent={leaveTypesError ? "Error loading leave types" : "No leave types available"}
          >
            {validLeaveTypes.map((type: any) => (
              <Select.Option
                key={type.id}
                value={type.name}
                disabled={!type.isActive}
              >
                <div className="flex justify-between items-center">
                  <span>{type.name}</span>
                  {type.maxDaysPerYear && (
                    <Tag color="blue" className="ml-2">
                      Max: {type.maxDaysPerYear} days/year
                    </Tag>
                  )}
                  {!type.isActive && (
                    <Tag color="red" className="ml-2">
                      Inactive
                    </Tag>
                  )}
                </div>
              </Select.Option>
            ))}
          </Select>
        </Form.Item>
        {/* Emergency Leave Warning */}
        <Form.Item dependencies={['type', 'singleDate', 'dateRange']} noStyle>
          {({ getFieldValue }) => {
            const selectedTypeName = getFieldValue('type');
            const selectedType = validLeaveTypes.find(
              (t: any) => t.name === selectedTypeName
            );
            const singleDate = getFieldValue('singleDate');
            const dateRange = getFieldValue('dateRange');
            const today = moment().startOf('day');

            const hasToday = selectionMode === 'single'
              ? singleDate && moment(singleDate).isSame(today, 'day')
              : dateRange && dateRange[0] && moment(dateRange[0]).isSame(today, 'day');

            if (selectedType && !selectedType.isEmergency && hasToday) {
              return (
                <Alert
                  message="Same-Day Leave Not Allowed"
                  description={`"${selectedType.name}" cannot be requested for today. Only emergency leave types can be requested for the same day. Please select a future date.`}
                  type="warning"
                  showIcon
                  className="mb-4"
                  style={{ marginBottom: '16px' }}
                />
              );
            }
            if (selectedType && selectedType.isEmergency) {
              return (
                <Alert
                  message="Emergency Leave"
                  description={`"${selectedType.name}" is an emergency leave type and can be requested for today.`}
                  type="info"
                  showIcon
                  className="mb-4"
                  style={{ marginBottom: '16px' }}
                />
              );
            }
            return null;
          }}
        </Form.Item>

        {/* Date Selection Header with Segmented Pill */}
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-slate-700">
            Leave Date(s) <span className="text-red-500">*</span>
          </label>
          <Segmented
            value={selectionMode}
            onChange={(val) => {
              const newMode = val as 'single' | 'range';
              setSelectionMode(newMode);
              if (newMode === 'range') {
                const s = form.getFieldValue('singleDate');
                if (s) {
                  form.setFieldsValue({ dateRange: [s, s] });
                }
              } else {
                const r = form.getFieldValue('dateRange');
                if (r && r[0]) {
                  form.setFieldsValue({ singleDate: r[0] });
                }
              }
            }}
            options={[
              { label: 'Single Date', value: 'single' },
              { label: 'Date Range', value: 'range' },
            ]}
            size="small"
            className="bg-slate-100 p-0.5 rounded-lg text-xs"
          />
        </div>

        {selectionMode === 'single' ? (
          <Form.Item
            name="singleDate"
            rules={[
              { required: true, message: "Please select leave date" },
              {
                validator: (_, value) => {
                  if (!value) {
                    return Promise.reject(new Error("Please select date"));
                  }
                  if (value.isBefore(new Date(), 'day')) {
                    return Promise.reject(new Error("Date cannot be in the past"));
                  }
                  const dateStr = value.format ? value.format('YYYY-MM-DD') : moment(value).format('YYYY-MM-DD');
                  if (disabledDates.has(dateStr)) {
                    const holidayMatch = holidays.find((h: any) => h.date === dateStr);
                    if (holidayMatch) {
                      return Promise.reject(new Error(`Cannot select holiday date: ${holidayMatch.title} (${dateStr})`));
                    } else {
                      return Promise.reject(new Error(`Cannot select date with existing approved leave: ${dateStr}`));
                    }
                  }
                  return Promise.resolve();
                }
              }
            ]}
          >
            <DatePicker
              size="large"
              className="w-full"
              format="YYYY-MM-DD"
              placeholder="Select date"
              disabledDate={(current) => {
                if (!current) return false;
                if (current.isBefore(new Date(), 'day')) return true;
                const dateStr = current.format('YYYY-MM-DD');
                return disabledDates.has(dateStr);
              }}
            />
          </Form.Item>
        ) : (
          <Form.Item
            name="dateRange"
            rules={[
              { required: true, message: "Please select date range" },
              {
                validator: (_, value) => {
                  if (!value || !value[0] || !value[1]) {
                    return Promise.reject(new Error("Please select both start and end dates"));
                  }
                  if (value[0].isBefore(new Date(), 'day')) {
                    return Promise.reject(new Error("Start date cannot be in the past"));
                  }
                  if (value[1].isBefore(value[0])) {
                    return Promise.reject(new Error("End date must be after start date"));
                  }
                  const start = moment(value[0]);
                  const end = moment(value[1]);
                  const current = start.clone();
                  while (current.isSameOrBefore(end)) {
                    const dateStr = current.format('YYYY-MM-DD');
                    if (disabledDates.has(dateStr)) {
                      const holidayMatch = holidays.find((h: any) => h.date === dateStr);
                      if (holidayMatch) {
                        return Promise.reject(new Error(`Cannot select holiday date: ${holidayMatch.title} (${dateStr})`));
                      } else {
                        return Promise.reject(new Error(`Cannot select date with existing approved leave: ${dateStr}`));
                      }
                    }
                    current.add(1, 'day');
                  }
                  return Promise.resolve();
                }
              }
            ]}
          >
            <RangePicker
              size="large"
              className="w-full"
              format="YYYY-MM-DD"
              placeholder={["Start Date", "End Date"]}
              disabledDate={(current) => {
                if (!current) return false;
                if (current.isBefore(new Date(), 'day')) return true;
                const dateStr = current.format('YYYY-MM-DD');
                return disabledDates.has(dateStr);
              }}
            />
          </Form.Item>
        )}

        {/* Selected Date Summary */}
        <Form.Item dependencies={['singleDate', 'dateRange']} noStyle>
          {({ getFieldValue }) => {
            if (selectionMode === 'single') {
              const single = getFieldValue('singleDate');
              if (!single) return null;
              return (
                <div className="mb-4 flex items-center gap-2">
                  <Tag color="blue" className="px-2 py-0.5 text-xs">
                    1 day selected ({moment(single).format('MMM DD, YYYY')})
                  </Tag>
                </div>
              );
            } else {
              const range = getFieldValue('dateRange');
              if (!range || !range[0] || !range[1]) return null;
              const diff = moment(range[1]).diff(moment(range[0]), 'days') + 1;
              return (
                <div className="mb-4 flex items-center gap-2">
                  <Tag color="blue" className="px-2 py-0.5 text-xs">
                    {diff} days selected ({moment(range[0]).format('MMM DD')} – {moment(range[1]).format('MMM DD, YYYY')})
                  </Tag>
                </div>
              );
            }
          }}
        </Form.Item>
        <Form.Item
          name="requestedManagerId"
          label={
            <div className="flex items-center gap-2">
              <span>Select Approver</span>
              {isManagerOrAdmin && (
                <span className="text-[11px] font-normal text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  Must be Admin or Superuser
                </span>
              )}
            </div>
          }
          rules={[{ required: true, message: "Please select an approver" }]}
          extra={
            isManagerOrAdmin ? (
              <div className="text-xs text-amber-600 font-medium mt-1">
                As a manager, your leave request must be approved by an Administrator or Superuser.
              </div>
            ) : undefined
          }
        >
          <Select
            placeholder="Select approver"
            size="large"
            className="w-full"
            loading={isLoadingApprovers}
            notFoundContent={approversError ? "Error loading approvers" : "No approvers available"}
            optionLabelProp="label"
            showSearch
            filterOption={(input, option) => {
              const label = option?.label;
              if (typeof label === 'string') {
                return label.toLowerCase().includes(input.toLowerCase());
              }
              return false;
            }}
            options={approvers.map((approver: any) => {
              const displayName = approver.name || `${approver.firstName || ''} ${approver.lastName || ''}`.trim() || approver.email;
              const roleDisplay = approver.role?.displayName || approver.role?.name || '';
              return {
                value: approver.id,
                label: displayName,
                role: roleDisplay,
                data: approver,
              };
            })}
            optionRender={(option) => {
              const isSuperOrAdmin = ['administrator', 'superuser', 'admin'].some(r =>
                (option.data.role || '').toLowerCase().includes(r)
              );
              return (
                <div className="flex items-center justify-between py-1">
                  <span className="font-medium text-slate-800">{option.data.label}</span>
                  {option.data.role && (
                    <Tag color={isSuperOrAdmin ? 'green' : 'default'} className="text-[11px] ml-2">
                      {option.data.role}
                    </Tag>
                  )}
                </div>
              );
            }}
          />
        </Form.Item>
        <Form.Item
          name="reason"
          label="Reason (Optional)"
        >
          <TextArea
            rows={4}
            placeholder="Please provide reason for leave request..."
            maxLength={500}
            showCount
          />
        </Form.Item>
        <Divider />
        <div className="flex justify-end gap-2">
          <Button onClick={handleCancel} size="large" disabled={createLeaveMutation.isPending}>
            Cancel
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            loading={createLeaveMutation.isPending}
            size="large"
            icon={<CalendarOutlined />}
            disabled={isLoadingLeaveTypes || validLeaveTypes.length === 0 || isLoadingApprovers}
          >
            {createLeaveMutation.isPending ? "Submitting..." : "Submit Request"}
          </Button>
        </div>
      </Form>
    </Modal>
  );
};
export default LeaveRequestModal;
