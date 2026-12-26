import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchRoleAttributes,
  updateRoleAttributes
} from '@/service/permission.service';

export const useRolePermissionAttributes = (roleId?: string) => {
  return useQuery({
    queryKey: ['role-attributes', roleId],
    queryFn: () => fetchRoleAttributes(roleId as string),
    enabled: !!roleId
  });
};

export const useUpdateRolePermissionAttributes = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      roleId: string;
      attributes: Record<string, Record<string, any>>;
    }) => updateRoleAttributes(payload),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['role-attributes', vars.roleId] });
      queryClient.invalidateQueries({ queryKey: ['user-permissions'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    }
  });
};
