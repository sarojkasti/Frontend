import apiClient from "@/lib/apiClient";

export const fetchPermissions = async ({
  limit,
  page,
}: {
  limit: number;
  page: number;
}) => {
  const response = await apiClient.get(`/permissions?limit=${limit}&page=${page}`);
  return response.data;
};

export const createPermission = async (payload: any) => {
  const response = await apiClient.post(`/permissions`, payload);
  return response.data;
};

export const editPermission = async ({payload, id}:{payload: any, id: string}) => {
  const response = await apiClient.put(`/permissions/${id}`, payload);
  return response.data;
};

export const deletePermission = async (id: string) => {
  const response = await apiClient.delete(`/permissions/${id}`);
  return response.data;
};

export const syncPermissions = async () => {
  const response = await apiClient.post(`/permissions/sync`);
  return response.data;
};

export interface UserPermissionOverrideItem {
  permissionId: string;
  effect: 'allow' | 'deny';
  reason?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
}

export interface UserPermissionState {
  userId: string;
  userName: string;
  userEmail: string;
  role: {
    id: string;
    name: string;
    displayName: string;
  } | null;
  rolePermissionIds: string[];
  overrides: UserPermissionOverrideItem[];
  effectivePermissionIds: string[];
  roleAttributes: Record<string, Record<string, any>>;
  userAttributes: Record<string, Record<string, any>>;
  effectiveAttributes: Record<string, Record<string, any>>;
}

export const fetchUserPermissions = async (
  userId: string
): Promise<UserPermissionState> => {
  const response = await apiClient.get(`/permissions/users/${userId}`);
  return response.data;
};

export const updateUserPermissions = async ({
  userId,
  overrides,
  userAttributes
}: {
  userId: string;
  overrides?: UserPermissionOverrideItem[];
  userAttributes?: Record<string, Record<string, any>>;
}): Promise<UserPermissionState> => {
  const response = await apiClient.put(`/permissions/users/${userId}`, {
    overrides,
    userAttributes
  });
  return response.data;
};

export const resetUserPermissions = async (
  userId: string
): Promise<UserPermissionState> => {
  const response = await apiClient.delete(`/permissions/users/${userId}`);
  return response.data;
};

export const fetchRoleAttributes = async (
  roleId: string
): Promise<Record<string, Record<string, any>>> => {
  const response = await apiClient.get(
    `/permissions/roles/${roleId}/attributes`
  );
  return response.data;
};

export const updateRoleAttributes = async ({
  roleId,
  attributes
}: {
  roleId: string;
  attributes: Record<string, Record<string, any>>;
}): Promise<Record<string, Record<string, any>>> => {
  const response = await apiClient.put(
    `/permissions/roles/${roleId}/attributes`,
    { attributes }
  );
  return response.data;
};

export interface PermissionAuditLogItem {
  id: string;
  targetType: 'role' | 'user';
  targetId: string;
  targetName?: string | null;
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  summary: string;
  changes?: Record<string, any>;
  createdAt: string;
}

export const fetchPermissionAuditLogs = async (params: {
  targetType?: 'role' | 'user';
  targetId?: string;
  limit?: number;
}): Promise<PermissionAuditLogItem[]> => {
  const response = await apiClient.get('/permissions/audit-logs', { params });
  return response.data;
};

