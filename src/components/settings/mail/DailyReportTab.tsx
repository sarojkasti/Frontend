import { useState, useEffect } from "react";
import {
  Card,
  Form,
  Switch,
  Select,
  Button,
  Input,
  Checkbox,
  Tag,
  Table,
  Space,
  Row,
  Col,
  Statistic,
  message,
  Spin,
  Alert,
  Typography,
} from "antd";
import {
  SaveOutlined,
  SendOutlined,
  ReloadOutlined,
  MailOutlined,
  ClockCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import {
  DailyReportLogData,
  DailyReportSettingsData,
  DailyReportSummaryData,
  getDailyReportLogs,
  getDailyReportPreview,
  getDailyReportSettings,
  sendDailyReportNow,
  updateDailyReportSettings,
} from "../../../service/dailyReport.service";

const { Text } = Typography;

interface RoleItem {
  id: string;
  name: string;
  displayName?: string;
}

interface DailyReportTabProps {
  roles: RoleItem[];
}

const DAILY_CRON_PRESETS = [
  { label: "Weekdays at 6:00 PM (0 18 * * 1-5)", value: "0 18 * * 1-5" },
  { label: "Every day at 6:00 PM (0 18 * * *)", value: "0 18 * * *" },
  { label: "Every day at 8:00 PM (0 20 * * *)", value: "0 20 * * *" },
  { label: "Sun–Fri at 6:00 PM (0 18 * * 0-5)", value: "0 18 * * 0-5" },
];

const DailyReportTab = ({ roles }: DailyReportTabProps) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<DailyReportSummaryData | null>(null);
  const [logs, setLogs] = useState<DailyReportLogData[]>([]);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [settingsRes, previewRes, logsRes] = await Promise.all([
        getDailyReportSettings(),
        getDailyReportPreview(),
        getDailyReportLogs(15),
      ]);

      form.setFieldsValue({
        enabled: settingsRes.enabled,
        cronSchedule: settingsRes.cronSchedule || "0 18 * * 1-5",
        timezone: settingsRes.timezone || "Asia/Kathmandu",
        recipientRoles: settingsRes.recipientRoles || [],
        recipientEmails: settingsRes.recipientEmails || [],
        emailChannelEnabled: settingsRes.channels?.email !== false,
        sections: [
          ...(settingsRes.includeSections?.attendance !== false ? ["attendance"] : []),
          ...(settingsRes.includeSections?.projects !== false ? ["projects"] : []),
          ...(settingsRes.includeSections?.leaves !== false ? ["leaves"] : []),
          ...(settingsRes.includeSections?.tasks !== false ? ["tasks"] : []),
          ...(settingsRes.includeSections?.worklogs !== false ? ["worklogs"] : []),
        ],
      });
      setPreview(previewRes);
      setLogs(logsRes || []);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to load daily report settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const refreshPreview = async () => {
    try {
      setPreviewLoading(true);
      const res = await getDailyReportPreview();
      setPreview(res);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to refresh preview");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSave = async (values: any) => {
    try {
      setSaving(true);
      const selectedSections: string[] = values.sections || [];
      const payload: Partial<DailyReportSettingsData> = {
        enabled: Boolean(values.enabled),
        cronSchedule: values.cronSchedule,
        timezone: values.timezone || "Asia/Kathmandu",
        recipientRoles: values.recipientRoles || [],
        recipientEmails: values.recipientEmails || [],
        channels: {
          email: Boolean(values.emailChannelEnabled),
        },
        includeSections: {
          attendance: selectedSections.includes("attendance"),
          projects: selectedSections.includes("projects"),
          leaves: selectedSections.includes("leaves"),
          tasks: selectedSections.includes("tasks"),
          worklogs: selectedSections.includes("worklogs"),
        },
      };
      await updateDailyReportSettings(payload);
      message.success("Daily report settings saved");
      await refreshPreview();
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to save daily report settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSendNow = async () => {
    try {
      setSendingNow(true);
      const resultLogs = await sendDailyReportNow();
      const firstLog = resultLogs?.[0];
      if (firstLog?.status === "skipped") {
        message.info(firstLog.errorMessage || "Skipped on holiday");
      } else if (firstLog?.status === "success") {
        message.success(`Daily report sent to ${firstLog.recipients?.length || 0} recipient(s)`);
      } else if (firstLog?.status === "partial") {
        message.warning(`Daily report partially delivered: ${firstLog.errorMessage}`);
      } else {
        message.error(firstLog?.errorMessage || "Daily report delivery failed");
      }
      const updatedLogs = await getDailyReportLogs(15);
      setLogs(updatedLogs || []);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to send daily report");
    } finally {
      setSendingNow(false);
    }
  };

  const logColumns: ColumnsType<DailyReportLogData> = [
    {
      title: "Report Date",
      dataIndex: "reportDate",
      key: "reportDate",
      width: 115,
    },
    {
      title: "Channel",
      dataIndex: "channel",
      key: "channel",
      width: 95,
      render: (ch: string) => <Tag color="blue">{ch.toUpperCase()}</Tag>,
    },
    {
      title: "Trigger",
      dataIndex: "triggeredBy",
      key: "triggeredBy",
      width: 100,
      render: (t: string) => <Tag>{t}</Tag>,
    },
    {
      title: "Recipients",
      dataIndex: "recipients",
      key: "recipients",
      ellipsis: true,
      render: (list: string[]) => (list && list.length > 0 ? list.join(", ") : "—"),
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 100,
      render: (status: string) => {
        const color =
          status === "success"
            ? "green"
            : status === "partial"
              ? "orange"
              : status === "skipped"
                ? "default"
                : "red";
        return <Tag color={color}>{status.toUpperCase()}</Tag>;
      },
    },
    {
      title: "Details",
      dataIndex: "errorMessage",
      key: "errorMessage",
      ellipsis: true,
      render: (err: string | null) => err || "Delivered",
    },
  ];

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spin />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Form form={form} size="small" layout="vertical" onFinish={handleSave}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <Card size="small" title={<span className="text-[13px] font-semibold">Schedule &amp; Recipients</span>}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Form.Item
                name="enabled"
                label="Automated Daily Report"
                valuePropName="checked"
                className="mb-2"
              >
                <Switch size="small" checkedChildren="Enabled" unCheckedChildren="Disabled" />
              </Form.Item>

              <Form.Item label="Quick Schedule Preset" className="mb-2">
                <Select
                  placeholder="Choose preset..."
                  allowClear
                  options={DAILY_CRON_PRESETS}
                  onChange={(val) => {
                    if (val) form.setFieldValue("cronSchedule", val);
                  }}
                />
              </Form.Item>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Form.Item
                name="cronSchedule"
                label="Cron Schedule"
                className="mb-2"
                rules={[{ required: true, message: "Required" }]}
              >
                <Input prefix={<ClockCircleOutlined />} placeholder="0 18 * * 1-5" />
              </Form.Item>

              <Form.Item
                name="timezone"
                label="Timezone"
                className="mb-2"
                rules={[{ required: true, message: "Required" }]}
              >
                <Input placeholder="Asia/Kathmandu" />
              </Form.Item>
            </div>

            <Form.Item
              name="recipientRoles"
              label="Admin Recipient Roles"
              className="mb-2"
            >
              <Select
                mode="multiple"
                placeholder="Select admin roles"
                allowClear
                options={roles.map((r) => ({
                  value: r.name,
                  label: r.displayName || r.name,
                }))}
              />
            </Form.Item>

            <Form.Item
              name="recipientEmails"
              label="Additional Email Recipients"
              className="mb-0"
            >
              <Select mode="tags" tokenSeparators={[","]} placeholder="ceo@company.com" />
            </Form.Item>
          </Card>

          <Card size="small" title={<span className="text-[13px] font-semibold">Content &amp; Delivery Channels</span>}>
            <Form.Item name="sections" label="Summary Sections" className="mb-2.5">
              <Checkbox.Group
                options={[
                  { label: "Attendance", value: "attendance" },
                  { label: "Projects", value: "projects" },
                  { label: "Leaves", value: "leaves" },
                  { label: "Tasks", value: "tasks" },
                  { label: "Worklogs", value: "worklogs" },
                ]}
              />
            </Form.Item>

            <div className="p-2.5 rounded border border-gray-200 bg-gray-50 mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-gray-800">Delivery Channels</span>
                <Form.Item name="emailChannelEnabled" valuePropName="checked" className="mb-0">
                  <Switch size="small" checkedChildren="Email On" unCheckedChildren="Email Off" />
                </Form.Item>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag icon={<MailOutlined />} color="blue" className="text-[11px] m-0">
                  Email (Active)
                </Tag>
                <Tag color="default" className="text-[11px] m-0">WhatsApp (Soon)</Tag>
                <Tag color="default" className="text-[11px] m-0">Viber (Soon)</Tag>
                <Tag color="default" className="text-[11px] m-0">Messenger (Soon)</Tag>
              </div>
              <Text type="secondary" className="text-[11px] block mt-1.5">
                Uses the template assigned to &ldquo;Daily Admin Summary Report&rdquo;. Schedule changes reload live.
              </Text>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                size="small"
                icon={<SendOutlined />}
                onClick={handleSendNow}
                loading={sendingNow}
              >
                Send Report Now
              </Button>
              <Button size="small" type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>
                Save Settings
              </Button>
            </div>
          </Card>
        </div>
      </Form>

      {/* Live Preview */}
      <Card
        size="small"
        title={
          <span className="text-[13px] font-semibold">
            {preview
              ? `Today's Summary Preview (As of ${preview.asOfTime})`
              : "Today's Summary Preview"}
          </span>
        }
        extra={
          <Button size="small" type="text" icon={<ReloadOutlined />} onClick={refreshPreview} loading={previewLoading}>
            Refresh
          </Button>
        }
      >
        {preview?.isHoliday ? (
          <Alert
            type="warning"
            showIcon
            message={`Holiday: ${preview.holidayTitle}`}
            description="Daily operational summary is not shown or sent on holidays."
          />
        ) : preview ? (
          <Row gutter={[12, 8]}>
            <Col xs={12} sm={8} md={4}>
              <Statistic title={<span className="text-[11px]">Active Staff</span>} value={preview.totalActiveUsers} valueStyle={{ fontSize: 18 }} />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic
                title={<span className="text-[11px]">Present</span>}
                value={preview.presentCount}
                valueStyle={{ fontSize: 18, color: "#16a34a" }}
              />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title={<span className="text-[11px]">Projects Updated</span>} value={preview.projectsUpdatedTodayCount} valueStyle={{ fontSize: 18, color: "#2563eb" }} />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic
                title={<span className="text-[11px]">Pending Leaves</span>}
                value={preview.pendingLeaveApprovalsCount}
                valueStyle={{ fontSize: 18, color: "#d97706" }}
              />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title={<span className="text-[11px]">Tasks Done</span>} value={preview.tasksCompletedTodayCount} valueStyle={{ fontSize: 18 }} />
            </Col>
            <Col xs={12} sm={8} md={4}>
              <Statistic title={<span className="text-[11px]">Logged Hours</span>} value={`${preview.totalLoggedHours}h`} valueStyle={{ fontSize: 18 }} />
            </Col>
          </Row>
        ) : null}
      </Card>

      {/* Delivery Logs */}
      <Card size="small" title={<span className="text-[13px] font-semibold">Recent Delivery History</span>}>
        <Table
          rowKey="id"
          columns={logColumns}
          dataSource={logs}
          pagination={{ pageSize: 5, size: "small" }}
          size="small"
        />
      </Card>
    </div>
  );
};

export default DailyReportTab;
