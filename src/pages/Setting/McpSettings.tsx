import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import {
  ApiOutlined,
  ArrowLeftOutlined,
  CopyOutlined,
  DeleteOutlined,
  KeyOutlined,
  LockOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import {
  McpApiKeyRecord,
  McpAuditLogRecord,
  McpOAuthClientRecord,
  McpStatusResponse,
  mcpService,
} from "@/service/mcp.service";

const { Title, Text, Paragraph } = Typography;

const McpSettings: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<McpStatusResponse | null>(null);
  const [apiKeys, setApiKeys] = useState<McpApiKeyRecord[]>([]);
  const [oauthClients, setOauthClients] = useState<McpOAuthClientRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<McpAuditLogRecord[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditFilter, setAuditFilter] = useState<{ authType?: string; status?: string }>({});

  const [apiKeyModalOpen, setApiKeyModalOpen] = useState(false);
  const [oauthModalOpen, setOauthModalOpen] = useState(false);
  const [secretReveal, setSecretReveal] = useState<{
    title: string;
    fields: Array<{ label: string; value: string }>;
  } | null>(null);

  const [apiKeyForm] = Form.useForm();
  const [oauthForm] = Form.useForm();

  const loadAll = async () => {
    setLoading(true);
    try {
      const [statusData, keysData, clientsData, logsData] = await Promise.all([
        mcpService.getStatus(),
        mcpService.listApiKeys(),
        mcpService.listOAuthClients(),
        mcpService.getAuditLogs({ ...auditFilter, limit: 25 }),
      ]);
      setStatus(statusData);
      setApiKeys(keysData);
      setOauthClients(clientsData);
      setAuditLogs(logsData.items);
      setAuditTotal(logsData.total);
    } catch (err: any) {
      message.error(
        err?.response?.data?.message || "Failed to load MCP server settings."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [auditFilter.authType, auditFilter.status]);

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      message.success(`${label} copied`);
    } catch {
      message.warning(`Could not copy ${label} automatically`);
    }
  };

  const handleCreateApiKey = async (values: any) => {
    try {
      const res = await mcpService.createApiKey({
        name: values.name,
        description: values.description,
        scopes: values.scopes,
        expiresAt: values.expiresAt ? values.expiresAt.toISOString() : undefined,
      });
      setApiKeyModalOpen(false);
      apiKeyForm.resetFields();
      setSecretReveal({
        title: "MCP API Key Created — Copy Now",
        fields: [
          { label: "API Key ID (X-MCP-API-Key)", value: res.credentials.keyId },
          { label: "API Secret (X-MCP-API-Secret)", value: res.credentials.secret },
          { label: "Combined Bearer Token", value: res.credentials.bearerToken },
        ],
      });
      loadAll();
    } catch (err: any) {
      message.error(err?.response?.data?.message || "Failed to create API key");
    }
  };

  const handleCreateOAuthClient = async (values: any) => {
    try {
      const redirectUris = String(values.redirectUris || "")
        .split(/\r?\n|,/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await mcpService.createOAuthClient({
        name: values.name,
        description: values.description,
        redirectUris,
        allowedScopes: values.allowedScopes,
        grantTypes: values.grantTypes,
      });
      setOauthModalOpen(false);
      oauthForm.resetFields();
      setSecretReveal({
        title: "OAuth 2.1 Client Created — Copy Secret Now",
        fields: [
          { label: "Client ID", value: res.credentials.clientId },
          { label: "Client Secret", value: res.credentials.clientSecret },
        ],
      });
      loadAll();
    } catch (err: any) {
      message.error(
        err?.response?.data?.message || "Failed to create OAuth client"
      );
    }
  };

  const sampleConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        artha: {
          url: status?.mcpEndpoint || "http://localhost:7777/mcp",
          headers: {
            "X-MCP-API-Key": "<your-key-id>",
            "X-MCP-API-Secret": "<your-secret>",
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="p-6 w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Space align="center">
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate("/settings")}
              aria-label="Back to settings"
            />
            <div>
              <Title level={3} style={{ margin: 0, fontWeight: 700 }}>
                MCP Server Settings
              </Title>
              <Paragraph className="text-gray-500 !mb-0">
                Super Admin only: connect external AI clients via API Key/Secret or OAuth 2.1 with full auditability.
              </Paragraph>
            </div>
          </Space>
        </div>
        <Space>
          <Tag color="blue" icon={<SafetyCertificateOutlined />}>
            Super Admin Exclusive
          </Tag>
          <Button icon={<ReloadOutlined />} onClick={loadAll} loading={loading}>
            Refresh
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="Active API Keys"
              value={status?.stats.activeApiKeyCount ?? 0}
              suffix={`/ ${status?.stats.apiKeyCount ?? 0}`}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="OAuth 2.1 Clients"
              value={status?.stats.oauthClientCount ?? 0}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Available Tools" value={status?.tools.length ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Audited MCP Calls" value={status?.stats.auditCount ?? 0} />
          </Card>
        </Col>
      </Row>

      <Card>
        <Tabs
          defaultActiveKey="overview"
          items={[
            {
              key: "overview",
              label: (
                <span>
                  <ApiOutlined /> Overview & Connect
                </span>
              ),
              children: (
                <div className="space-y-4">
                  <Alert
                    type="info"
                    showIcon
                    message="How External AI Clients Connect"
                    description="Clients may authenticate using either an API Key + Secret (X-MCP-API-Key & X-MCP-API-Secret or Bearer keyId:secret) or OAuth 2.1 (PKCE S256 / client_credentials). Every call is logged with redacted parameters."
                  />
                  <Row gutter={[16, 16]}>
                    <Col xs={24} md={12}>
                      <Card size="small" title="Endpoints">
                        <div className="space-y-2 text-sm">
                          <div className="flex items-center justify-between gap-2">
                            <Text strong>MCP Endpoint:</Text>
                            <Space>
                              <Text code>{status?.mcpEndpoint || "—"}</Text>
                              {status?.mcpEndpoint && (
                                <Button
                                  size="small"
                                  icon={<CopyOutlined />}
                                  aria-label="Copy MCP endpoint"
                                  onClick={() => copyText(status.mcpEndpoint, "MCP endpoint")}
                                />
                              )}
                            </Space>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <Text strong>OAuth Discovery:</Text>
                            <Text code className="truncate max-w-xs">
                              {status?.oauthDiscoveryUrl || "—"}
                            </Text>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <Text strong>Protected Resource:</Text>
                            <Text code className="truncate max-w-xs">
                              {status?.protectedResourceUrl || "—"}
                            </Text>
                          </div>
                        </div>
                      </Card>
                    </Col>
                    <Col xs={24} md={12}>
                      <Card
                        size="small"
                        title="Client Config Snippet (JSON)"
                        extra={
                          <Button
                            size="small"
                            icon={<CopyOutlined />}
                            onClick={() => copyText(sampleConfigSnippet, "Config snippet")}
                          >
                            Copy
                          </Button>
                        }
                      >
                        <pre className="text-xs bg-gray-50 p-3 rounded overflow-x-auto m-0">
                          {sampleConfigSnippet}
                        </pre>
                      </Card>
                    </Col>
                  </Row>
                  <Table
                    size="small"
                    rowKey="name"
                    pagination={false}
                    dataSource={status?.tools || []}
                    columns={[
                      { title: "Tool Name", dataIndex: "name", render: (v) => <Text code>{v}</Text> },
                      { title: "Description", dataIndex: "description" },
                      {
                        title: "Required Scope",
                        dataIndex: "requiredScope",
                        render: (v) => <Tag color="blue">{v}</Tag>,
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: "api-keys",
              label: (
                <span>
                  <KeyOutlined /> API Keys & Secrets
                </span>
              ),
              children: (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setApiKeyModalOpen(true)}
                    >
                      Create API Key
                    </Button>
                  </div>
                  <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={apiKeys}
                    columns={[
                      { title: "Name", dataIndex: "name" },
                      { title: "Key ID", dataIndex: "keyId", render: (v) => <Text code>{v}</Text> },
                      {
                        title: "Scopes",
                        dataIndex: "scopes",
                        render: (scopes: string[]) => (
                          <Space size={[4, 4]} wrap>
                            {scopes?.map((s) => (
                              <Tag key={s}>{s}</Tag>
                            ))}
                          </Space>
                        ),
                      },
                      {
                        title: "Active",
                        dataIndex: "isActive",
                        render: (active: boolean, rec) => (
                          <Switch
                            checked={active}
                            aria-label={`Toggle API key ${rec.name}`}
                            onChange={async (checked) => {
                              await mcpService.updateApiKey(rec.id, { isActive: checked });
                              message.success("API key updated");
                              loadAll();
                            }}
                          />
                        ),
                      },
                      {
                        title: "Last Used",
                        dataIndex: "lastUsedAt",
                        render: (v) => (v ? new Date(v).toLocaleString() : "Never"),
                      },
                      {
                        title: "Actions",
                        render: (_, rec) => (
                          <Popconfirm
                            title="Delete this API key permanently?"
                            onConfirm={async () => {
                              await mcpService.deleteApiKey(rec.id);
                              message.success("API key deleted");
                              loadAll();
                            }}
                          >
                            <Button
                              danger
                              size="small"
                              icon={<DeleteOutlined />}
                              aria-label={`Delete API key ${rec.name}`}
                            />
                          </Popconfirm>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: "oauth",
              label: (
                <span>
                  <LockOutlined /> OAuth 2.1 Clients
                </span>
              ),
              children: (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setOauthModalOpen(true)}
                    >
                      Create OAuth Client
                    </Button>
                  </div>
                  <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={oauthClients}
                    columns={[
                      { title: "Name", dataIndex: "name" },
                      {
                        title: "Client ID",
                        dataIndex: "clientId",
                        render: (v) => <Text code>{v}</Text>,
                      },
                      {
                        title: "Grant Types",
                        dataIndex: "grantTypes",
                        render: (grants: string[]) => (
                          <Space size={[4, 4]} wrap>
                            {grants?.map((g) => (
                              <Tag key={g} color="purple">
                                {g}
                              </Tag>
                            ))}
                          </Space>
                        ),
                      },
                      {
                        title: "Scopes",
                        dataIndex: "allowedScopes",
                        render: (scopes: string[]) => (
                          <Space size={[4, 4]} wrap>
                            {scopes?.map((s) => (
                              <Tag key={s}>{s}</Tag>
                            ))}
                          </Space>
                        ),
                      },
                      {
                        title: "Active",
                        dataIndex: "isActive",
                        render: (active: boolean, rec) => (
                          <Switch
                            checked={active}
                            aria-label={`Toggle OAuth client ${rec.name}`}
                            onChange={async (checked) => {
                              await mcpService.updateOAuthClient(rec.id, {
                                isActive: checked,
                              });
                              message.success("OAuth client updated");
                              loadAll();
                            }}
                          />
                        ),
                      },
                      {
                        title: "Actions",
                        render: (_, rec) => (
                          <Space>
                            <Button
                              size="small"
                              onClick={async () => {
                                const res = await mcpService.rotateOAuthClientSecret(
                                  rec.id
                                );
                                setSecretReveal({
                                  title: "OAuth Client Secret Rotated",
                                  fields: [
                                    { label: "Client ID", value: res.clientId },
                                    {
                                      label: "New Client Secret",
                                      value: res.clientSecret,
                                    },
                                  ],
                                });
                              }}
                            >
                              Rotate Secret
                            </Button>
                            <Popconfirm
                              title="Delete this OAuth client and revoke its tokens?"
                              onConfirm={async () => {
                                await mcpService.deleteOAuthClient(rec.id);
                                message.success("OAuth client deleted");
                                loadAll();
                              }}
                            >
                              <Button
                                danger
                                size="small"
                                icon={<DeleteOutlined />}
                                aria-label={`Delete OAuth client ${rec.name}`}
                              />
                            </Popconfirm>
                          </Space>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: "audit",
              label: "AI & MCP Audit Logs",
              children: (
                <div className="space-y-4">
                  <Space wrap>
                    <Select
                      allowClear
                      placeholder="Auth Type"
                      style={{ width: 160 }}
                      onChange={(val) =>
                        setAuditFilter((prev) => ({ ...prev, authType: val }))
                      }
                      options={[
                        { label: "API Key", value: "api_key" },
                        { label: "OAuth 2.1", value: "oauth" },
                      ]}
                    />
                    <Select
                      allowClear
                      placeholder="Status"
                      style={{ width: 160 }}
                      onChange={(val) =>
                        setAuditFilter((prev) => ({ ...prev, status: val }))
                      }
                      options={[
                        { label: "Success", value: "success" },
                        { label: "Denied", value: "denied" },
                        { label: "Error", value: "error" },
                      ]}
                    />
                    <Text type="secondary">Total: {auditTotal}</Text>
                  </Space>
                  <Table
                    rowKey="id"
                    size="small"
                    loading={loading}
                    dataSource={auditLogs}
                    expandable={{
                      expandedRowRender: (rec) => (
                        <pre className="text-xs bg-gray-50 p-2 rounded m-0 overflow-x-auto">
                          {JSON.stringify(
                            {
                              arguments: rec.arguments,
                              errorMessage: rec.errorMessage,
                              ipAddress: rec.ipAddress,
                            },
                            null,
                            2
                          )}
                        </pre>
                      ),
                    }}
                    columns={[
                      {
                        title: "Time",
                        dataIndex: "createdAt",
                        render: (v) => new Date(v).toLocaleString(),
                      },
                      {
                        title: "Auth",
                        dataIndex: "authType",
                        render: (v) => <Tag>{v}</Tag>,
                      },
                      { title: "Actor", dataIndex: "actorName" },
                      { title: "Method", dataIndex: "method" },
                      {
                        title: "Tool",
                        dataIndex: "toolName",
                        render: (v) => (v ? <Text code>{v}</Text> : "—"),
                      },
                      {
                        title: "Status",
                        dataIndex: "status",
                        render: (v) => (
                          <Tag
                            color={
                              v === "success"
                                ? "green"
                                : v === "denied"
                                ? "orange"
                                : "red"
                            }
                          >
                            {v}
                          </Tag>
                        ),
                      },
                      {
                        title: "Duration",
                        dataIndex: "durationMs",
                        render: (v) => `${v ?? 0} ms`,
                      },
                    ]}
                  />
                </div>
              ),
            },
          ]}
        />
      </Card>

      {/* Create API Key Modal */}
      <Modal
        title="Create MCP API Key"
        open={apiKeyModalOpen}
        onCancel={() => setApiKeyModalOpen(false)}
        onOk={() => apiKeyForm.submit()}
        okText="Generate Key & Secret"
      >
        <Form
          form={apiKeyForm}
          layout="vertical"
          onFinish={handleCreateApiKey}
          initialValues={{ scopes: ["projects:read", "tasks:read", "audit:read"] }}
        >
          <Form.Item name="name" label="Key Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. Internal AI Auditor" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} placeholder="Purpose of this integration" />
          </Form.Item>
          <Form.Item name="scopes" label="Scopes" rules={[{ required: true }]}>
            <Checkbox.Group
              options={(status?.scopes || []).map((s) => ({
                label: `${s.label} (${s.scope})`,
                value: s.scope,
              }))}
            />
          </Form.Item>
          <Form.Item name="expiresAt" label="Expiration (optional)">
            <DatePicker className="w-full" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Create OAuth Client Modal */}
      <Modal
        title="Create OAuth 2.1 MCP Client"
        open={oauthModalOpen}
        onCancel={() => setOauthModalOpen(false)}
        onOk={() => oauthForm.submit()}
        okText="Create Client"
      >
        <Form
          form={oauthForm}
          layout="vertical"
          onFinish={handleCreateOAuthClient}
          initialValues={{
            grantTypes: ["authorization_code", "client_credentials", "refresh_token"],
            allowedScopes: ["projects:read", "tasks:read", "audit:read"],
          }}
        >
          <Form.Item name="name" label="Client Name" rules={[{ required: true }]}>
            <Input placeholder="e.g. External AI Assistant" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item
            name="redirectUris"
            label="Redirect URIs (one per line)"
            rules={[{ required: true }]}
          >
            <Input.TextArea
              rows={3}
              placeholder="http://localhost:3000/oauth/callback"
            />
          </Form.Item>
          <Form.Item name="grantTypes" label="Grant Types" rules={[{ required: true }]}>
            <Checkbox.Group
              options={[
                { label: "Authorization Code (PKCE S256)", value: "authorization_code" },
                { label: "Client Credentials", value: "client_credentials" },
                { label: "Refresh Token", value: "refresh_token" },
              ]}
            />
          </Form.Item>
          <Form.Item name="allowedScopes" label="Allowed Scopes" rules={[{ required: true }]}>
            <Checkbox.Group
              options={(status?.scopes || []).map((s) => ({
                label: `${s.label} (${s.scope})`,
                value: s.scope,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* One-time Secret Reveal Modal */}
      <Modal
        title={secretReveal?.title}
        open={Boolean(secretReveal)}
        onCancel={() => setSecretReveal(null)}
        footer={[
          <Button key="close" type="primary" onClick={() => setSecretReveal(null)}>
            I have saved these credentials
          </Button>,
        ]}
      >
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          message="These secrets are shown only once. Store them securely in a vault or environment variables."
        />
        <div className="space-y-3">
          {secretReveal?.fields.map((f) => (
            <div key={f.label}>
              <Text strong className="block mb-1">
                {f.label}
              </Text>
              <Input.Group compact className="flex">
                <Input readOnly value={f.value} className="font-mono text-xs" />
                <Button
                  icon={<CopyOutlined />}
                  onClick={() => copyText(f.value, f.label)}
                  aria-label={`Copy ${f.label}`}
                />
              </Input.Group>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};

export default McpSettings;
