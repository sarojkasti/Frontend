
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/apiClient';
import { useSession } from '../../context/SessionContext';

export interface Approver {
  id: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: {
    name: string;
    displayName?: string;
  };
}

const fetchManagersAndAdmins = async (
  role: string
): Promise<Approver[]> => {
  if (!role || !role.trim()) {
    return [];
  }
  try {
    const usersResponse = await apiClient.get(`/users/role/${role}`);

    return usersResponse.data.results || usersResponse.data || [];
  } catch (error) {
    console.error('Failed to fetch approvers:', error);
    return [];
  }
};

export const useApprovers = () => {
  const { profile } = useSession();

  const userRole =
    (profile as any)?.role?.name?.toLowerCase() || '';

  const currentUserId = (profile as any)?.id;

  let adminrole = 'superuser';

  if (['auditjunior', 'auditsenior'].includes(userRole)) {
    adminrole = 'projectmanager';
  } else if (userRole === 'projectmanager') {
    adminrole = 'admin';
  } else if (userRole === 'admin') {
    adminrole = 'superuser';
  } else if (userRole === 'administrator') {
    adminrole = 'superuser';
  } else if (userRole === 'superuser') {
    adminrole = 'superuser';
  }

  return useQuery({
    queryKey: ['all-approvers', adminrole, userRole, currentUserId],

    queryFn: () => fetchManagersAndAdmins(adminrole),

    enabled: !!userRole && !!adminrole,

    staleTime: 5 * 60 * 1000,

    select: (data) => {
      let filteredUsers: Approver[] = data;

      if (['administrator', 'admin'].includes(userRole)) {
        filteredUsers = data.filter((user) => {
          const r = user.role?.name?.toLowerCase();
          return ['superuser', 'administrator', 'admin'].includes(r);
        });
      } else if (
        ['projectmanager', 'manager'].includes(userRole)
      ) {
        filteredUsers = data.filter((user) => {
          const r = user.role?.name?.toLowerCase();
          return ['administrator', 'admin', 'superuser'].includes(r);
        });
      }

      if (currentUserId) {
        filteredUsers = filteredUsers.filter(
          (user) => user.id !== currentUserId
        );
      }

      return filteredUsers.length > 0
        ? filteredUsers
        : data.filter((user) => user.id !== currentUserId);
    },
  });
};
