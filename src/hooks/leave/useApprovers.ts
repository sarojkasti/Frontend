import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useSession } from '../../context/SessionContext';

const backendURI = import.meta.env.VITE_BACKEND_URI;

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

const fetchManagersAndAdmins = async (): Promise<Approver[]> => {
  try {
    const usersResponse = await axios.get(`${backendURI}/users`);
    const users = usersResponse.data.results || usersResponse.data || [];
    
    // Filter users with relevant management/admin roles
    const approvers = users.filter((user: any) => {
      const roleName = user.role?.name?.toLowerCase();
      return (
        roleName === 'projectmanager' || 
        roleName === 'manager' ||
        roleName === 'administrator' || 
        roleName === 'admin' ||
        roleName === 'superuser'
      );
    });
    return approvers;
  } catch (error) {
    return [];
  }
};

export const useApprovers = () => {
  const { profile } = useSession();
  const userRole = (profile as any)?.role?.name?.toLowerCase() || '';
  const currentUserId = (profile as any)?.id;

  return useQuery({
    queryKey: ['all-approvers', userRole, currentUserId],
    queryFn: fetchManagersAndAdmins,
    staleTime: 5 * 60 * 1000, // 5 minutes
    select: (data) => {
      const isManagerOrAdmin = ['projectmanager', 'manager', 'admin', 'administrator', 'superuser'].includes(userRole);

      let filteredUsers: Approver[] = [];

      if (userRole === 'administrator' || userRole === 'admin') {
        // Administrators must request to superusers (or other administrators)
        filteredUsers = data.filter((user) => {
          const r = user.role?.name?.toLowerCase();
          return r === 'superuser' || r === 'administrator' || r === 'admin';
        });
      } else if (isManagerOrAdmin) {
        // Managers/ProjectManagers MUST request leave approval from admin or superuser
        filteredUsers = data.filter((user) => {
          const r = user.role?.name?.toLowerCase();
          return r === 'administrator' || r === 'admin' || r === 'superuser';
        });
      } else {
        // Regular employees can request to project manager, manager, or admin
        filteredUsers = data.filter((user) => {
          const r = user.role?.name?.toLowerCase();
          return ['projectmanager', 'manager', 'administrator', 'admin', 'superuser'].includes(r);
        });
      }

      // Exclude current user from being their own approver
      if (currentUserId) {
        filteredUsers = filteredUsers.filter((u) => u.id !== currentUserId);
      }

      // Fallback: If no strict match (e.g., in development without separate superuser), fallback to other users
      if (filteredUsers.length === 0) {
        return data.filter((u) => u.id !== currentUserId);
      }

      return filteredUsers;
    },
  });
};