import { useState, useEffect, useMemo } from "react";
import {
  Table,
  Button,
  Input,
  Space,
  Tag,
  Modal,
  Form,
  Switch,
  message,
  Popconfirm,
  Tabs,
  Tooltip,
  Typography,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  SendOutlined,
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { EmailTemplateSummary, sendTestTemplateEmail } from "../../../service/mailSettings.service";
import {
  getEmailTemplates,
  createEmailTemplate,
  updateEmailTemplate,
  deleteEmailTemplate,
} from "../../../service/emailTemplate.service";

const { Text } = Typography;
const { TextArea } = Input;

const COMMON_VARIABLES = [
  "name",
  "username",
  "date",
  "expectedTime",
  "gracePeriod",
  "noticeTitle",
  "noticeDescription",
  "link",
  "code",
  "totalActiveUsers",
  "presentCount",
  "absentCount",
  "onLeaveTodayCount",
  "summaryHtml",
];

interface EmailTemplatesTabProps {
  searchText?: string;
  refreshSignal?: number;
  openCreateSignal?: number;
  onTemplatesChanged?: () => void;
}

const EmailTemplatesTab = ({
  searchText = "",
  refreshSignal = 0,
  openCreateSignal = 0,
  onTemplatesChanged,
}: EmailTemplatesTabProps) => {
  const [templates, setTemplates] = useState<EmailTemplateSummary[]>([]);
  const [loading, setLoading] = useState(false);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplateSummary | null>(null);
  const [saving, setSaving] = useState(false);
  const [editorTab, setEditorTab] = useState<string>("edit");
  const [previewBody, setPreviewBody] = useState<string>("");
  const [form] = Form.useForm();

  // Preview-only modal state
  const [previewModalTemplate, setPreviewModalTemplate] = useState<EmailTemplateSummary | null>(null);

  // Test email modal state
  const [testModalTemplate, setTestModalTemplate] = useState<EmailTemplateSummary | null>(null);
  const [testEmail, setTestEmail] = useState("");
  const [sendingTest, setSendingTest] = useState(false);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const res = await getEmailTemplates({ limit: 200, page: 1 });
      setTemplates(res.results || []);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to load email templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, [refreshSignal]);

  useEffect(() => {
    if (openCreateSignal > 0) {
      openCreateModal();
    }
  }, [openCreateSignal]);

  const filteredTemplates = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.title?.toLowerCase().includes(q) ||
        t.slug?.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q) ||
        t.sender?.toLowerCase().includes(q),
    );
  }, [templates, searchText]);

  const openCreateModal = () => {
    setEditingTemplate(null);
    setEditorTab("edit");
    const defaultBody = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #1677ff;">Hello {{name}},</h2>
  <p>Write your email content here.</p>
  <p style="color: #6b7280; font-size: 12px;">Regards,<br/>Artha Team</p>
</div>`;
    form.setFieldsValue({
      title: "",
      sender: "noreply@artha.com",
      subject: "",
      body: defaultBody,
      isDefault: false,
    });
    setPreviewBody(defaultBody);
    setEditorOpen(true);
  };

  const openEditModal = (record: EmailTemplateSummary) => {
    setEditingTemplate(record);
    setEditorTab("edit");
    form.setFieldsValue({
      title: record.title,
      sender: record.sender,
      subject: record.subject,
      body: record.body,
      isDefault: record.isDefault,
    });
    setPreviewBody(record.body || "");
    setEditorOpen(true);
  };

  const insertVariable = (variable: string) => {
    const currentBody = form.getFieldValue("body") || "";
    const updated = `${currentBody}{{${variable}}}`;
    form.setFieldValue("body", updated);
    setPreviewBody(updated);
  };

  const handleSaveTemplate = async (values: any) => {
    try {
      setSaving(true);
      if (editingTemplate) {
        await updateEmailTemplate(editingTemplate.id, values);
        message.success("Email template updated");
      } else {
        await createEmailTemplate(values);
        message.success("Email template created");
      }
      setEditorOpen(false);
      await loadTemplates();
      onTemplatesChanged?.();
    } catch (error: any) {
      const apiMsg = error.response?.data?.message;
      message.error(Array.isArray(apiMsg) ? apiMsg.join(", ") : apiMsg || "Failed to save template");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteEmailTemplate(id);
      message.success("Email template deleted");
      await loadTemplates();
      onTemplatesChanged?.();
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to delete template");
    }
  };

  const handleSendTest = async () => {
    if (!testModalTemplate) return;
    if (!testEmail.trim()) {
      message.warning("Please enter a recipient email address");
      return;
    }
    try {
      setSendingTest(true);
      const res = await sendTestTemplateEmail({
        templateId: testModalTemplate.id,
        to: testEmail.trim(),
      });
      if (res.success) {
        message.success(res.message);
        setTestModalTemplate(null);
        setTestEmail("");
      } else {
        message.error(res.message || "Failed to send test email");
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to send test email");
    } finally {
      setSendingTest(false);
    }
  };

  const columns: ColumnsType<EmailTemplateSummary> = [
    {
      title: "Template",
      dataIndex: "title",
      key: "title",
      render: (title: string) => (
        <span className="font-medium text-gray-900">{title}</span>
      ),
    },
    {
      title: "Slug",
      dataIndex: "slug",
      key: "slug",
      width: 220,
      render: (slug: string) => (
        <Tag color="blue" className="text-[11px] m-0">
          {slug}
        </Tag>
      ),
    },
    {
      title: "Subject",
      dataIndex: "subject",
      key: "subject",
      ellipsis: true,
    },
    {
      title: "Sender",
      dataIndex: "sender",
      key: "sender",
      width: 220,
      ellipsis: true,
    },
    {
      title: "Type",
      dataIndex: "isDefault",
      key: "isDefault",
      width: 95,
      render: (isDefault: boolean) =>
        isDefault ? (
          <Tag color="blue" className="m-0">
            Default
          </Tag>
        ) : (
          <Tag color="green" className="m-0">
            Custom
          </Tag>
        ),
    },
    {
      title: "Actions",
      key: "actions",
      width: 140,
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title="Preview">
            <Button
              size="small"
              type="text"
              icon={<EyeOutlined />}
              onClick={() => setPreviewModalTemplate(record)}
            />
          </Tooltip>
          <Tooltip title="Edit Template">
            <Button
              size="small"
              type="text"
              icon={<EditOutlined />}
              onClick={() => openEditModal(record)}
            />
          </Tooltip>
          <Tooltip title="Send Test Email">
            <Button
              size="small"
              type="text"
              icon={<SendOutlined />}
              onClick={() => {
                setTestModalTemplate(record);
                setTestEmail("");
              }}
            />
          </Tooltip>
          {!record.isDefault && (
            <Popconfirm
              title="Delete this email template?"
              description="Any event assigned to it will fall back to its default template."
              onConfirm={() => handleDelete(record.id)}
              okText="Delete"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Delete">
                <Button size="small" type="text" danger icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={filteredTemplates}
        loading={loading}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
        }}
        size="middle"
      />

      {/* Create / Edit Modal */}
      <Modal
        title={editingTemplate ? `Edit Template: ${editingTemplate.title}` : "Create Email Template"}
        open={editorOpen}
        onCancel={() => setEditorOpen(false)}
        width={860}
        footer={null}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSaveTemplate}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Form.Item
              name="title"
              label="Template Title"
              rules={[
                { required: true, message: "Please enter a template title" },
                { max: 100, message: "Max 100 characters" },
              ]}
            >
              <Input placeholder="e.g., Leave Approved Notification" />
            </Form.Item>

            <Form.Item
              name="sender"
              label="Sender (Name <email> or email)"
              rules={[{ required: true, message: "Please enter a sender name or email" }]}
              extra='Example: "Artha System <noreply.ksc.khec@gmail.com>"'
            >
              <Input placeholder="Artha System <noreply@artha.com>" />
            </Form.Item>
          </div>

          <Form.Item
            name="subject"
            label="Email Subject"
            rules={[{ required: true, message: "Please enter an email subject" }]}
          >
            <Input placeholder="e.g., Daily Report - {{date}}" />
          </Form.Item>

          <div className="mb-2">
            <Text type="secondary" className="text-xs block mb-1">
              Click a variable to append it to the template body:
            </Text>
            <div className="flex flex-wrap gap-1">
              {COMMON_VARIABLES.map((v) => (
                <Tag
                  key={v}
                  className="cursor-pointer select-none"
                  color="geekblue"
                  onClick={() => insertVariable(v)}
                >
                  {`{{${v}}}`}
                </Tag>
              ))}
            </div>
          </div>

          <Tabs
            activeKey={editorTab}
            onChange={setEditorTab}
            items={[
              {
                key: "edit",
                label: "HTML Body",
                children: (
                  <Form.Item
                    name="body"
                    rules={[
                      { required: true, message: "Please enter the email body" },
                      { min: 50, message: "Body must be at least 50 characters" },
                    ]}
                  >
                    <TextArea
                      rows={12}
                      className="font-mono text-xs"
                      onChange={(e) => setPreviewBody(e.target.value)}
                      placeholder="Enter HTML email body..."
                    />
                  </Form.Item>
                ),
              },
              {
                key: "preview",
                label: "Live Preview",
                children: (
                  <div className="border border-gray-200 rounded bg-gray-50 p-2">
                    <iframe
                      title="Email Template Preview"
                      srcDoc={previewBody}
                      sandbox=""
                      className="w-full h-80 bg-white border-0 rounded"
                    />
                  </div>
                ),
              },
            ]}
          />

          <Form.Item name="isDefault" label="System Default Template" valuePropName="checked">
            <Switch disabled={Boolean(editingTemplate?.isDefault)} />
          </Form.Item>

          <div className="flex justify-end gap-2 mt-4">
            <Button onClick={() => setEditorOpen(false)}>Cancel</Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              {editingTemplate ? "Save Changes" : "Create Template"}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Preview Only Modal */}
      <Modal
        title={previewModalTemplate ? `Preview: ${previewModalTemplate.title}` : "Preview"}
        open={Boolean(previewModalTemplate)}
        onCancel={() => setPreviewModalTemplate(null)}
        footer={null}
        width={760}
      >
        {previewModalTemplate && (
          <div>
            <div className="mb-3 p-3 bg-gray-50 rounded border border-gray-200 text-sm space-y-1">
              <div>
                <strong>Subject:</strong> {previewModalTemplate.subject}
              </div>
              <div>
                <strong>From:</strong> {previewModalTemplate.sender}
              </div>
              <div>
                <strong>Slug:</strong> <code>{previewModalTemplate.slug}</code>
              </div>
            </div>
            <iframe
              title="Template Preview"
              srcDoc={previewModalTemplate.body}
              sandbox=""
              className="w-full h-96 border border-gray-200 rounded bg-white"
            />
          </div>
        )}
      </Modal>

      {/* Test Email Modal */}
      <Modal
        title={
          testModalTemplate ? `Send Test Email: ${testModalTemplate.title}` : "Send Test Email"
        }
        open={Boolean(testModalTemplate)}
        onCancel={() => setTestModalTemplate(null)}
        onOk={handleSendTest}
        okText="Send Test"
        confirmLoading={sendingTest}
      >
        <p className="text-sm text-gray-600 mb-3">
          Enter an email address to send a test email with sample placeholder values.
        </p>
        <Input
          type="email"
          placeholder="admin@company.com"
          value={testEmail}
          onChange={(e) => setTestEmail(e.target.value)}
          onPressEnter={handleSendTest}
        />
      </Modal>
    </div>
  );
};

export default EmailTemplatesTab;
