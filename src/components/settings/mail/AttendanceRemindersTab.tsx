import { useState, useEffect } from "react";
import { Card, Form, Switch, InputNumber, Select, Button, message, Spin, Input, Alert } from "antd";
import { SaveOutlined } from "@ant-design/icons";
import {
  getMailSettings,
  updateMailSettings,
  MailSettingsData,
} from "../../../service/mailSettings.service";

const { Option } = Select;

interface RoleItem {
  id: string;
  name: string;
  displayName?: string;
}

interface AttendanceRemindersTabProps {
  roles: RoleItem[];
}

const CRON_PRESETS = [
  { label: "Every 5 minutes (*/5 * * * *)", value: "*/5 * * * *" },
  { label: "Every 15 minutes (*/15 * * * *)", value: "*/15 * * * *" },
  { label: "Every 30 minutes (*/30 * * * *)", value: "*/30 * * * *" },
  { label: "Every hour (0 * * * *)", value: "0 * * * *" },
  { label: "9 AM & 5 PM daily (0 9,17 * * *)", value: "0 9,17 * * *" },
];

const AttendanceRemindersTab = ({ roles }: AttendanceRemindersTabProps) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<MailSettingsData | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const response = await getMailSettings();
        setSettings(response);
        form.setFieldsValue(response);
      } catch (error: any) {
        message.error(error.response?.data?.message || "Failed to load attendance mail settings");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [form]);

  const handleSave = async (values: MailSettingsData) => {
    try {
      setSaving(true);
      await updateMailSettings(values);
      message.success("Attendance reminder settings updated");
      setSettings(values);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to update settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spin />
      </div>
    );
  }

  return (
    <Form
      form={form}
      size="small"
      layout="vertical"
      onFinish={handleSave}
      initialValues={settings || undefined}
      className="space-y-3"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card size="small" title={<span className="text-[13px] font-semibold">General &amp; Triggers</span>}>
          <Form.Item
            name="enabled"
            label="Master Control"
            valuePropName="checked"
            className="mb-2.5"
            extra={<span className="text-[11px]">Enable or disable all attendance reminder emails</span>}
          >
            <Switch size="small" checkedChildren="Enabled" unCheckedChildren="Disabled" />
          </Form.Item>

          <Form.Item
            name="clockInRemindersEnabled"
            label="Clock-In Reminders"
            valuePropName="checked"
            className="mb-2.5"
            extra={<span className="text-[11px]">Email staff if not clocked in after grace period</span>}
          >
            <Switch size="small" checkedChildren="Enabled" unCheckedChildren="Disabled" />
          </Form.Item>

          <Form.Item
            name="clockOutRemindersEnabled"
            label="Clock-Out Reminders"
            valuePropName="checked"
            className="mb-0"
            extra={<span className="text-[11px]">Email staff if not clocked out after grace period</span>}
          >
            <Switch size="small" checkedChildren="Enabled" unCheckedChildren="Disabled" />
          </Form.Item>
        </Card>

        <Card size="small" title={<span className="text-[13px] font-semibold">Schedule &amp; Exclusions</span>}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Form.Item
              name="gracePeriodMinutes"
              label="Grace Period (min)"
              className="mb-2.5"
              rules={[
                { required: true, message: "Required" },
                { type: "number", min: 1, max: 480, message: "1–480 min" },
              ]}
            >
              <InputNumber min={1} max={480} className="w-full" addonAfter="min" />
            </Form.Item>

            <Form.Item label="Quick Preset" className="mb-2.5">
              <Select
                placeholder="Choose preset..."
                allowClear
                options={CRON_PRESETS}
                onChange={(val) => {
                  if (val) form.setFieldValue("cronSchedule", val);
                }}
              />
            </Form.Item>
          </div>

          <Form.Item
            name="cronSchedule"
            label="Cron Expression"
            className="mb-2.5"
            rules={[{ required: true, message: "Please enter cron schedule" }]}
            extra={<span className="text-[11px]">Cron schedule changes require a backend server restart.</span>}
          >
            <Input placeholder="*/15 * * * *" />
          </Form.Item>

          <Form.Item
            name="excludedRoles"
            label="Excluded Roles"
            className="mb-0"
            extra={<span className="text-[11px]">Users with these roles never receive reminder emails</span>}
          >
            <Select
              mode="multiple"
              placeholder="Select roles to exclude"
              allowClear
              showSearch
              filterOption={(input, option) =>
                (option?.children?.toString().toLowerCase() ?? "").includes(input.toLowerCase())
              }
            >
              {roles.map((role) => (
                <Option key={role.name} value={role.name}>
                  {role.displayName || role.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-xs text-gray-500">
          Max 1 clock-in and 1 clock-out reminder per working day (skipped on holidays &amp; approved leaves).
        </span>
        <Button type="primary" size="small" htmlType="submit" icon={<SaveOutlined />} loading={saving}>
          Save Attendance Settings
        </Button>
      </div>
    </Form>
  );
};

export default AttendanceRemindersTab;
