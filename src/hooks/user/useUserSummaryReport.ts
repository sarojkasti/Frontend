import { useQuery } from '@tanstack/react-query';
import apiClient from '@/lib/apiClient';

export interface UserSummaryReport {
  user: {
    id: string;
    name: string;
    email: string;
    status: string;
    joinedDate?: string | null;
    hourlyRate?: number | null;
    role: string;
    department?: string | null;
  };
  periodDays: number | null;
  generatedAt: string;
  projects: {
    total: number;
    active: number;
    completed: number;
    leadCount: number;
    items: Array<{
      id: string;
      name: string;
      status: string;
      dueDate?: string | null;
    }>;
  };
  tasks: {
    total: number;
    completed: number;
    inProgress: number;
    open: number;
    overdue: number;
    completionRate: number;
    items: Array<{
      id: string;
      name: string;
      status: string;
      dueDate?: string | null;
      projectName?: string | null;
    }>;
  };
  worklogs: {
    entryCount: number;
    totalHours: number;
    approvedHours: number;
    pendingHours: number;
    rejectedCount: number;
    items: Array<{
      id: string;
      date?: string | null;
      hours: number;
      status: string;
      description: string;
      projectName?: string | null;
      taskName?: string | null;
    }>;
  };
  attendance: {
    daysLogged: number;
    lastCheckIn?: string | null;
  };
  leave: {
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    totalApprovedDays: number;
    items: Array<{
      id: string;
      type: string;
      startDate?: string | null;
      endDate?: string | null;
      status: string;
      days: number;
    }>;
  };
}

export const useUserSummaryReport = (userId?: string, days?: number) => {
  return useQuery<UserSummaryReport>({
    queryKey: ['user-summary-report', userId, days || 'all'],
    queryFn: async () => {
      const { data } = await apiClient.get(`/users/${userId}/summary-report`, {
        params: days ? { days } : undefined
      });
      return data;
    },
    enabled: !!userId
  });
};
