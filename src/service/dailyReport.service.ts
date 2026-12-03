import axios from "axios";

axios.defaults.withCredentials = true;
const backendURI = import.meta.env.VITE_BACKEND_URI;

export interface DailyReportChannels {
  email: boolean;
  [key: string]: boolean;
}

export interface DailyReportSections {
  attendance: boolean;
  projects?: boolean;
  leaves: boolean;
  tasks: boolean;
  worklogs: boolean;
}

export interface DailyReportSettingsData {
  id?: string;
  enabled: boolean;
  cronSchedule: string;
  timezone: string;
  channels: DailyReportChannels;
  recipientRoles: string[];
  recipientEmails: string[];
  includeSections: DailyReportSections;
  lastRunAt?: string | null;
  lastModifiedAt?: string | null;
}

export interface UserWorkHourItem {
  userId: string;
  name: string;
  hours: string;
  entries: number;
}

export interface DailyReportSummaryData {
  date: string;
  tillTime: string;
  asOfTime: string;
  isHoliday: boolean;
  holidayTitle?: string | null;
  holidayType?: string | null;
  totalActiveUsers: number;
  presentCount: number;
  clockedOutCount: number;
  absentCount: number;
  onLeaveTodayCount: number;
  pendingLeaveApprovalsCount: number;
  newLeaveRequestsTodayCount: number;
  projectsCreatedTodayCount: number;
  projectsStartedTodayCount: number;
  projectsCompletedTodayCount: number;
  projectsUpdatedTodayCount: number;
  activeProjectsCount: number;
  tasksCompletedTodayCount: number;
  overdueTasksCount: number;
  openTasksCount: number;
  worklogsCount: number;
  activeWorklogUsersCount: number;
  totalLoggedHours: string;
  userWorkHours: UserWorkHourItem[];
  summaryHtml: string;
}

export interface DailyReportLogData {
  id: string;
  reportDate: string;
  channel: string;
  recipients: string[];
  status: "success" | "partial" | "failed" | "skipped";
  summarySnapshot?: Record<string, any>;
  errorMessage?: string | null;
  triggeredBy: "scheduler" | "manual";
  createdAt: string;
}

export const getDailyReportSettings = async (): Promise<DailyReportSettingsData> => {
  const response = await axios.get(`${backendURI}/daily-report/settings`);
  return response.data;
};

export const updateDailyReportSettings = async (
  payload: Partial<DailyReportSettingsData>,
): Promise<DailyReportSettingsData> => {
  const response = await axios.put(`${backendURI}/daily-report/settings`, payload);
  return response.data;
};

export const getDailyReportPreview = async (
  date?: string,
): Promise<DailyReportSummaryData> => {
  const response = await axios.get(`${backendURI}/daily-report/preview`, {
    params: date ? { date } : undefined,
  });
  return response.data;
};

export const sendDailyReportNow = async (date?: string): Promise<DailyReportLogData[]> => {
  const response = await axios.post(`${backendURI}/daily-report/send-now`, date ? { date } : {});
  return response.data;
};

export const getDailyReportLogs = async (limit = 20): Promise<DailyReportLogData[]> => {
  const response = await axios.get(`${backendURI}/daily-report/logs`, {
    params: { limit },
  });
  return response.data;
};
