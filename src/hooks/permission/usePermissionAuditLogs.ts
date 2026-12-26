import { useQuery } from '@tanstack/react-query';
import { fetchPermissionAuditLogs } from '@/service/permission.service';

export const usePermissionAuditLogs = (params: {
  targetType?: 'role' | 'user';
  targetId?: string;
  limit?: number;
}) => {
  return useQuery({
    queryKey: [
      'permission-audit-logs',
      params.targetType || 'all',
      params.targetId || 'all',
      params.limit || 50
    ],
    queryFn: () => fetchPermissionAuditLogs(params),
    enabled: !!params.targetId || !params.targetType
  });
};
