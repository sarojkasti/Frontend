import { useQuery } from "@tanstack/react-query";
import { getPendingApprovals, getApprovedByMe, getAllApprovals } from "../../service/leave.service";
import { useSession } from "../../context/SessionContext";
import { LeaveType } from "../../types/leave";

const ACTIONABLE_QUEUE_STATUSES = ['pending', 'approved_by_manager', 'clarification_requested'];

/**
 * Custom hook to fetch pending leave approvals in the queue.
 * Ensures finalized leaves (approved/rejected) and the user's own leaves are excluded from the queue.
 *
 * @returns Query result with leave approvals data
 */
export function usePendingApprovals() {
  const { profile, permissions } = useSession();
  const userId = profile?.id;
  return useQuery({
    queryKey: ['pending-approvals', userId, permissions?.length],
    queryFn: async () => {
      const data = await getPendingApprovals();
      if (!Array.isArray(data)) return [];
      // Filter out the current user's own leave requests and any already-finalized requests
      return data.filter(
        (leave: LeaveType) =>
          leave.user?.id !== userId && ACTIONABLE_QUEUE_STATUSES.includes(leave.status)
      );
    },
    enabled: !!userId,
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000
  });
}

/**
 * Custom hook to fetch leave requests already approved by the current user.
 */
export function useApprovedByMe() {
  const { profile } = useSession();
  const userId = profile?.id;
  return useQuery({
    queryKey: ['approved-by-me', userId],
    queryFn: async () => {
      const data = await getApprovedByMe();
      return Array.isArray(data) ? (data as LeaveType[]) : [];
    },
    enabled: !!userId,
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000
  });
}

/**
 * Custom hook to fetch all leave requests across statuses for approvers.
 */
export function useAllApprovals() {
  const { profile } = useSession();
  const userId = profile?.id;
  return useQuery({
    queryKey: ['all-approvals', userId],
    queryFn: async () => {
      const data = await getAllApprovals();
      return Array.isArray(data) ? (data as LeaveType[]) : [];
    },
    enabled: !!userId,
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000
  });
}
