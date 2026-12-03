import { useState, useEffect } from "react";
import { Table, Select, Switch, Tag, Space, Button, Modal, Typography, message, Tooltip } from "antd";
import { EyeOutlined, ReloadOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import {
  EmailTemplateAssignmentData,
  EmailTemplateSummary,
  getTemplateAssignments,
  updateTemplateAssignment,
} from "../../../service/mailSettings.service";
import { getEmailTemplates } from "../../../service/emailTemplate.service";

const { Text } = Typography;

interface TemplateAssignmentsTabProps {
  refreshSignal?: number;
}

const CATEGORY_COLORS: Record<string, string> = {
  Attendance: "blue",
  Authentication: "purple",
  Communication: "cyan",
  "Client Portal": "orange",
  Reports: "green",
};

const TemplateAssignmentsTab = ({ refreshSignal }: TemplateAssignmentsTabProps) => {
  const [assignments, setAssignments] = useState<EmailTemplateAssignmentData[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<EmailTemplateSummary | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [assignRes, tplRes] = await Promise.all([
        getTemplateAssignments(),
        getEmailTemplates({ limit: 200, page: 1 }),
      ]);
      setAssignments(assignRes || []);
      setTemplates(tplRes.results || []);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to load template assignments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [refreshSignal]);

  const handleAssignTemplate = async (eventKey: string, templateId: string | null) => {
    try {
      setUpdatingKey(eventKey);
      const updated = await updateTemplateAssignment(eventKey, { templateId });
      setAssignments((prev) =>
        prev.map((item) => (item.eventKey === eventKey ? updated : item)),
      );
      message.success("Template assignment updated");
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to update assignment");
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleToggleActive = async (eventKey: string, isActive: boolean) => {
    try {
      setUpdatingKey(eventKey);
      const updated = await updateTemplateAssignment(eventKey, { isActive });
      setAssignments((prev) =>
        prev.map((item) => (item.eventKey === eventKey ? updated : item)),
      );
      message.success(`Event email ${isActive ? "enabled" : "disabled"}`);
    } catch (error: any) {
      message.error(error.response?.data?.message || "Failed to toggle event");
    } finally {
      setUpdatingKey(null);
    }
  };

  const columns: ColumnsType<EmailTemplateAssignmentData> = [
    {
      title: "Category",
      dataIndex: "category",
      key: "category",
      width: 120,
      render: (cat: string) => (
        <Tag color={CATEGORY_COLORS[cat] || "default"} className="text-[11px] m-0">
          {cat}
        </Tag>
      ),
    },
    {
      title: "System Event",
      dataIndex: "eventLabel",
      key: "eventLabel",
      render: (label, record) => {
        const vars = record.availableVariables || [];
        const visibleVars = vars.slice(0, 4);
        const hiddenVars = vars.slice(4);
        return (
          <div className="leading-tight">
            <div className="text-[13px] font-medium text-gray-900">{label}</div>
            {record.description && (
              <div className="text-[11px] text-gray-500 mt-0.5">{record.description}</div>
            )}
            {vars.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {visibleVars.map((v) => (
                  <Tag key={v} className="text-[10px] leading-4 px-1.5 m-0">
                    {`{{${v}}}`}
                  </Tag>
                ))}
                {hiddenVars.length > 0 && (
                  <Tooltip title={hiddenVars.map((v) => `{{${v}}}`).join(", ")}>
                    <Tag className="text-[10px] leading-4 px-1.5 m-0 cursor-help">
                      +{hiddenVars.length} more
                    </Tag>
                  </Tooltip>
                )}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "Assigned Email Template",
      key: "templateId",
      width: 300,
      render: (_, record) => (
        <Space size={4} className="w-full">
          <Select
            size="small"
            style={{ width: 245 }}
            placeholder={`Default (${record.defaultSlug})`}
            value={record.templateId || undefined}
            allowClear
            showSearch
            loading={updatingKey === record.eventKey}
            optionFilterProp="label"
            onChange={(val) => handleAssignTemplate(record.eventKey, val ?? null)}
            options={templates.map((t) => ({
              value: t.id,
              label: `${t.title} (${t.slug})`,
            }))}
          />
          {record.template && (
            <Tooltip title="Preview assigned template">
              <Button
                size="small"
                type="text"
                icon={<EyeOutlined />}
                onClick={() => setPreviewTemplate(record.template || null)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: "Active",
      dataIndex: "isActive",
      key: "isActive",
      width: 75,
      render: (isActive: boolean, record) => (
        <Switch
          size="small"
          checked={isActive}
          loading={updatingKey === record.eventKey}
          onChange={(checked) => handleToggleActive(record.eventKey, checked)}
        />
      ),
    },
  ];

  return (
    <div>
      <Table
        rowKey="eventKey"
        columns={columns}
        dataSource={assignments}
        loading={loading}
        pagination={false}
        size="middle"
      />

      <Modal
        title={previewTemplate ? `Preview: ${previewTemplate.title}` : "Preview"}
        open={Boolean(previewTemplate)}
        onCancel={() => setPreviewTemplate(null)}
        footer={null}
        width={740}
      >
        {previewTemplate && (
          <div>
            <div className="mb-3 p-3 bg-gray-50 rounded border border-gray-200 text-sm">
              <strong>Subject:</strong> {previewTemplate.subject}
            </div>
            <iframe
              title="Assigned Template Preview"
              srcDoc={previewTemplate.body}
              sandbox=""
              className="w-full h-96 border border-gray-200 rounded bg-white"
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default TemplateAssignmentsTab;
