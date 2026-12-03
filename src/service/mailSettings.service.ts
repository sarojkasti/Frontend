import axios from "axios";

axios.defaults.withCredentials = true;
const backendURI = import.meta.env.VITE_BACKEND_URI;

export interface MailSettingsData {
  enabled: boolean;
  clockInRemindersEnabled: boolean;
  clockOutRemindersEnabled: boolean;
  gracePeriodMinutes: number;
  cronSchedule: string;
  excludedRoles: string[];
}

export interface EmailTemplateSummary {
  id: string;
  title: string;
  slug: string;
  sender: string;
  subject: string;
  body: string;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmailTemplateAssignmentData {
  id: string;
  eventKey: string;
  eventLabel: string;
  category: string;
  description?: string;
  defaultSlug: string;
  templateId: string | null;
  template?: EmailTemplateSummary | null;
  availableVariables?: string[];
  isActive: boolean;
  lastModifiedAt?: string;
}

export const getMailSettings = async () => {
  const response = await axios.get(`${backendURI}/mail-settings`);
  return response.data;
};

export const updateMailSettings = async (data: MailSettingsData) => {
  const response = await axios.put(`${backendURI}/mail-settings`, data);
  return response.data;
};

export const getTemplateAssignments = async (): Promise<EmailTemplateAssignmentData[]> => {
  const response = await axios.get(`${backendURI}/mail-settings/template-assignments`);
  return response.data;
};

export const updateTemplateAssignment = async (
  eventKey: string,
  payload: { templateId?: string | null; isActive?: boolean },
): Promise<EmailTemplateAssignmentData> => {
  const response = await axios.put(
    `${backendURI}/mail-settings/template-assignments/${eventKey}`,
    payload,
  );
  return response.data;
};

export const sendTestTemplateEmail = async (payload: {
  templateId: string;
  to: string;
  context?: Record<string, any>;
}): Promise<{ success: boolean; message: string }> => {
  const response = await axios.post(`${backendURI}/mail-settings/test-template`, payload);
  return response.data;
};
