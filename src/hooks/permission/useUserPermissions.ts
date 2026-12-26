import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchUserPermissions,
  resetUserPermissions,
  updateUserPermissions,
  UserPermissionOverrideItem
} from '@/service/permission.service';

export const useUserPermissions = (userId?: string) => {
  return useQuery({
    queryKey: ['user-permissions', userId],
    queryFn: () => fetchUserPermissions(userId as string),
    enabled: !!userId
  });
};

export const useUpdateUserPermissions = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      userId: string;
      overrides?: UserPermissionOverrideItem[];
      userAttributes?: Record<string, Record<string, any>>;
    }) => updateUserPermissions(payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['user-permissions', vars.userId] });
      queryClient.invalidateQueries({ queryKey: ['permission-audit-logs'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['user', vars.userId] });
    }
  });
};

export const useResetUserPermissions = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => resetUserPermissions(userId),
    onSuccess: (_data, userId) => {
      queryClient.invalidateQueries({ queryKey: ['user-permissions', userId] });
      queryClient.invalidateQueries({ queryKey: ['permission-audit-logs'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['user', userId] });
    }
  });
};
