import axios from "axios";

const getBackendURI = () =>
  import.meta.env.VITE_BACKEND_URI || "http://localhost:7777";

axios.defaults.withCredentials = true;

export interface McpScopeDefinition {
  scope: string;
  label: string;
  description: string;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  requiredScope: string;
  inputSchema: Record<string, any>;
}

export interface McpStatusResponse {
  enabled: boolean;
  serverName: string;
  version: string;
  protocolVersion: string;
  mcpEndpoint: string;
  oauthDiscoveryUrl: string;
  protectedResourceUrl: string;
  stats: {
    apiKeyCount: number;
    activeApiKeyCount: number;
    oauthClientCount: number;
    auditCount: number;
  };
  scopes: McpScopeDefinition[];
  grantTypes: string[];
  tools: McpToolDefinition[];
}

export interface McpApiKeyRecord {
  id: string;
  name: string;
  description?: string | null;
  keyPrefix: string;
  keyId: string;
  scopes: string[];
  isActive: boolean;
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  createdAt: string;
}

export interface McpOAuthClientRecord {
  id: string;
  name: string;
  description?: string | null;
  clientId: string;
  redirectUris: string[];
  allowedScopes: string[];
  grantTypes: string[];
  isActive: boolean;
  createdAt: string;
}

export interface McpAuditLogRecord {
  id: string;
  authType: "api_key" | "oauth";
  actorId: string;
  actorName: string;
  method: string;
  toolName?: string | null;
  arguments?: Record<string, any> | null;
  status: "success" | "error" | "denied";
  errorMessage?: string | null;
  durationMs: number;
  ipAddress?: string | null;
  createdAt: string;
}

export const mcpService = {
  async getStatus(): Promise<McpStatusResponse> {
    const { data } = await axios.get(`${getBackendURI()}/mcp/admin/status`);
    return data;
  },
  async listApiKeys(): Promise<McpApiKeyRecord[]> {
    const { data } = await axios.get(`${getBackendURI()}/mcp/admin/api-keys`);
    return data;
  },
  async createApiKey(payload: {
    name: string;
    description?: string;
    scopes: string[];
    expiresAt?: string;
  }) {
    const { data } = await axios.post(
      `${getBackendURI()}/mcp/admin/api-keys`,
      payload
    );
    return data;
  },
  async updateApiKey(
    id: string,
    payload: Partial<{
      name: string;
      description: string;
      scopes: string[];
      isActive: boolean;
      expiresAt: string | null;
    }>
  ) {
    const { data } = await axios.patch(
      `${getBackendURI()}/mcp/admin/api-keys/${id}`,
      payload
    );
    return data;
  },
  async deleteApiKey(id: string) {
    const { data } = await axios.delete(
      `${getBackendURI()}/mcp/admin/api-keys/${id}`
    );
    return data;
  },
  async listOAuthClients(): Promise<McpOAuthClientRecord[]> {
    const { data } = await axios.get(
      `${getBackendURI()}/mcp/admin/oauth-clients`
    );
    return data;
  },
  async createOAuthClient(payload: {
    name: string;
    description?: string;
    redirectUris: string[];
    allowedScopes: string[];
    grantTypes: string[];
  }) {
    const { data } = await axios.post(
      `${getBackendURI()}/mcp/admin/oauth-clients`,
      payload
    );
    return data;
  },
  async updateOAuthClient(
    id: string,
    payload: Partial<{ isActive: boolean; name: string; allowedScopes: string[] }>
  ) {
    const { data } = await axios.patch(
      `${getBackendURI()}/mcp/admin/oauth-clients/${id}`,
      payload
    );
    return data;
  },
  async rotateOAuthClientSecret(id: string) {
    const { data } = await axios.post(
      `${getBackendURI()}/mcp/admin/oauth-clients/${id}/rotate-secret`
    );
    return data;
  },
  async deleteOAuthClient(id: string) {
    const { data } = await axios.delete(
      `${getBackendURI()}/mcp/admin/oauth-clients/${id}`
    );
    return data;
  },
  async getAuditLogs(params?: {
    authType?: string;
    status?: string;
    toolName?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: McpAuditLogRecord[]; total: number; page: number; limit: number }> {
    const { data } = await axios.get(
      `${getBackendURI()}/mcp/admin/audit-logs`,
      { params }
    );
    return data;
  },
};
