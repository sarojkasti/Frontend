import axios from "axios";

axios.defaults.withCredentials = true;
const backendURI = import.meta.env.VITE_BACKEND_URI;

export const fetchPermissions = async ({
  limit,
  page,
}: {
  limit: number;
  page: number;
}) => {
  const response = await axios.get(
    `${backendURI}/permissions?limit=${limit}&page=${page}`
  );
  return response.data;
};

export const createPermission = async (payload: any) => {
  const response = await axios.post(`${backendURI}/permissions`, payload);
  return response.data;
};

export const editPermission = async ({payload, id}:{payload: any, id: string}) => {
  const response = await axios.put(`${backendURI}/permissions/${id}`, payload);
  return response.data;
};

export const deletePermission = async (id: string) => {
  const response = await axios.delete(`${backendURI}/permissions/${id}`);
  return response.data;
};

export const syncPermissions = async () => {
  const response = await axios.post(`${backendURI}/permissions/sync`);
  return response.data;
};

export interface UserPermissionOverrideItem {
  permissionId: string;
  effect: 'allow' | 'deny';
  reason?: string | null;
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
  const response = await axios.get(`${backendURI}/permissions/users/${userId}`);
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
  const response = await axios.put(`${backendURI}/permissions/users/${userId}`, {
    overrides,
    userAttributes
  });
  return response.data;
};

export const resetUserPermissions = async (
  userId: string
): Promise<UserPermissionState> => {
  const response = await axios.delete(`${backendURI}/permissions/users/${userId}`);
  return response.data;
};

export const fetchRoleAttributes = async (
  roleId: string
): Promise<Record<string, Record<string, any>>> => {
  const response = await axios.get(
    `${backendURI}/permissions/roles/${roleId}/attributes`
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
  const response = await axios.put(
    `${backendURI}/permissions/roles/${roleId}/attributes`,
    { attributes }
  );
  return response.data;
};

