import React, { useState, useEffect } from "react";
import {
  Card,
  Button,
  DatePicker,
  Row,
  Col,
  Statistic,
  Table,
  Tag,
  Alert,
  Space,
  Spin,
  Tooltip,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  ReloadOutlined,
  SendOutlined,
  ClockCircleOutlined,
  CalendarOutlined,
  ProjectOutlined,
  UserOutlined,
  CheckSquareOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type { ColumnsType } from "antd/es/table";
import {
  DailyReportSummaryData,
  UserWorkHourItem,
  getDailyReportPreview,
  sendDailyReportNow,
} from "@/service/dailyReport.service";

interface DailySummaryReportProps {
  onBack: () => void;
}

const DailySummaryReport: React.FC<DailySummaryReportProps> = ({ onBack }) => {
  const [selectedDate, setSelectedDate] = useState<string>(dayjs().format("YYYY-MM-DD"));
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [summary, setSummary] = useState<DailyReportSummaryData | null>(null);

  const loadSummary = async (dateStr: string) => {
    try {
      setLoading(true);
      const data = await getDailyReportPreview(dateStr);
      setSummary(data);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to load daily summary");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary(selectedDate);
  }, [selectedDate]);

  const handleSendToAdmins = async () => {
    try {
      setSending(true);
      const logs = await sendDailyReportNow(selectedDate);
      const first = logs?.[0];
      if (first?.status === "skipped") {
        message.info(first.errorMessage || "Skipped on holiday");
      } else if (first?.status === "success") {
        message.success(
          `Daily summary (as of ${summary?.tillTime || "now"}) sent to ${first.recipients?.length || 0} admin(s)`,
        );
      } else if (first?.status === "partial") {
        message.warning(first.errorMessage || "Partially delivered");
      } else {
        message.error(first?.errorMessage || "Failed to send daily summary");
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to send daily summary");
    } finally {
      setSending(false);
    }
  };

  const workHourColumns: ColumnsType<UserWorkHourItem> = [
    {
      title: "Staff Member",
      dataIndex: "name",
      key: "name",
      render: (name: string) => <span className="font-medium text-gray-900">{name}</span>,
    },
    {
      title: "Worklog Entries",
      dataIndex: "entries",
      key: "entries",
      width: 140,
      align: "right",
    },
    {
      title: "Logged Hours",
      dataIndex: "hours",
      key: "hours",
      width: 140,
      align: "right",
      render: (hours: string) => (
        <Tag color="blue" className="m-0 font-medium">
          {hours} hrs
        </Tag>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Tooltip title="Back to Reports">
            <Button
              type="text"
              size="small"
              icon={<ArrowLeftOutlined />}
              onClick={onBack}
            />
          </Tooltip>
          <h1 className="text-base font-semibold text-gray-900 m-0">
            Daily Operational Summary
          </h1>
          {summary && (
            <Tag icon={<ClockCircleOutlined />} color="processing" className="m-0">
              As of {summary.asOfTime}
            </Tag>
          )}
        </div>

        <Space size={8}>
          <DatePicker
            size="small"
            value={dayjs(selectedDate)}
            allowClear={false}
            onChange={(d) => {
              if (d) setSelectedDate(d.format("YYYY-MM-DD"));
            }}
          />
          <Button
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => loadSummary(selectedDate)}
            loading={loading}
          >
            Refresh
          </Button>
          <Button
            size="small"
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSendToAdmins}
            loading={sending}
            disabled={Boolean(summary?.isHoliday)}
          >
            Send to Admins
          </Button>
        </Space>
      </div>

      {loading && !summary ? (
        <div className="flex justify-center py-12">
          <Spin />
        </div>
      ) : summary?.isHoliday ? (
        <Card styles={{ body: { padding: 16 } }} className="shadow-xs border-slate-200">
          <Alert
            type="warning"
            showIcon
            icon={<CalendarOutlined />}
            message={`Holiday: ${summary.holidayTitle || "Public / Company Holiday"}`}
            description={`No daily operational summary is generated or sent on holidays (${summary.date}).`}
          />
        </Card>
      ) : summary ? (
        <>
          <Row gutter={[12, 12]}>
            {/* Attendance */}
            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={
                  <span className="text-[13px] font-semibold">
                    <UserOutlined className="mr-1.5 text-blue-600" />
                    Attendance
                  </span>
                }
                className="h-full shadow-xs border-slate-200"
              >
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Active Staff</span>}
                      value={summary.totalActiveUsers}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Present</span>}
                      value={summary.presentCount}
                      valueStyle={{ fontSize: 18, color: "#16a34a" }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Clocked Out</span>}
                      value={summary.clockedOutCount}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Absent</span>}
                      value={summary.absentCount}
                      valueStyle={{ fontSize: 18, color: "#dc2626" }}
                    />
                  </Col>
                </Row>
              </Card>
            </Col>

            {/* Projects */}
            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={
                  <span className="text-[13px] font-semibold">
                    <ProjectOutlined className="mr-1.5 text-indigo-600" />
                    Projects
                  </span>
                }
                className="h-full shadow-xs border-slate-200"
              >
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Created</span>}
                      value={summary.projectsCreatedTodayCount}
                      valueStyle={{ fontSize: 18, color: "#2563eb" }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Started</span>}
                      value={summary.projectsStartedTodayCount}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Updated</span>}
                      value={summary.projectsUpdatedTodayCount}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Completed</span>}
                      value={summary.projectsCompletedTodayCount}
                      valueStyle={{ fontSize: 18, color: "#16a34a" }}
                    />
                  </Col>
                </Row>
              </Card>
            </Col>

            {/* Leaves */}
            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={
                  <span className="text-[13px] font-semibold">
                    <CalendarOutlined className="mr-1.5 text-amber-600" />
                    Leaves
                  </span>
                }
                className="h-full shadow-xs border-slate-200"
              >
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">On Leave</span>}
                      value={summary.onLeaveTodayCount}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Pending</span>}
                      value={summary.pendingLeaveApprovalsCount}
                      valueStyle={{ fontSize: 18, color: "#d97706" }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">New Requests</span>}
                      value={summary.newLeaveRequestsTodayCount}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Active Projects</span>}
                      value={summary.activeProjectsCount}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                </Row>
              </Card>
            </Col>

            {/* Tasks & Worklogs */}
            <Col xs={24} md={12} lg={6}>
              <Card
                size="small"
                title={
                  <span className="text-[13px] font-semibold">
                    <CheckSquareOutlined className="mr-1.5 text-emerald-600" />
                    Tasks &amp; Worklogs
                  </span>
                }
                className="h-full shadow-xs border-slate-200"
              >
                <Row gutter={[8, 8]}>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Tasks Done</span>}
                      value={summary.tasksCompletedTodayCount}
                      valueStyle={{ fontSize: 18, color: "#16a34a" }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Overdue Tasks</span>}
                      value={summary.overdueTasksCount}
                      valueStyle={{ fontSize: 18, color: "#dc2626" }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Worklogs</span>}
                      value={summary.worklogsCount}
                      valueStyle={{ fontSize: 18 }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title={<span className="text-[11px]">Logged Hours</span>}
                      value={`${summary.totalLoggedHours}h`}
                      valueStyle={{ fontSize: 18, color: "#2563eb" }}
                    />
                  </Col>
                </Row>
              </Card>
            </Col>
          </Row>

          {/* User Work Hours Breakdown */}
          <Card
            size="small"
            title={
              <span className="text-[13px] font-semibold">
                User Work Hours Breakdown ({summary.activeWorklogUsersCount} staff logged work till{" "}
                {summary.tillTime})
              </span>
            }
            className="shadow-xs border-slate-200"
          >
            <Table
              rowKey="userId"
              columns={workHourColumns}
              dataSource={summary.userWorkHours || []}
              size="small"
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
              }}
            />
          </Card>
        </>
      ) : null}
    </div>
  );
};

export default DailySummaryReport;
