import axios from "axios";
import { EmailTemplateSummary } from "./mailSettings.service";

axios.defaults.withCredentials = true;
const backendURI = import.meta.env.VITE_BACKEND_URI;

export interface CreateEmailTemplatePayload {
  title: string;
  sender: string;
  subject: string;
  body: string;
  isDefault?: boolean;
}

export interface UpdateEmailTemplatePayload {
  title?: string;
  sender?: string;
  subject?: string;
  body?: string;
  isDefault?: boolean;
}

export interface PaginatedEmailTemplates {
  results: EmailTemplateSummary[];
  currentPage: number;
  pageSize: number;
  totalItems: number;
  total?: number;
}

export const getEmailTemplates = async (params?: {
  keywords?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedEmailTemplates> => {
  const response = await axios.get(`${backendURI}/email-templates`, {
    params: {
      page: params?.page ?? 1,
      limit: params?.limit ?? 100,
      ...(params?.keywords ? { keywords: params.keywords } : {}),
    },
  });
  return response.data;
};

export const getEmailTemplateById = async (id: string): Promise<EmailTemplateSummary> => {
  const response = await axios.get(`${backendURI}/email-templates/${id}`);
  return response.data;
};

export const createEmailTemplate = async (
  payload: CreateEmailTemplatePayload,
): Promise<EmailTemplateSummary> => {
  const response = await axios.post(`${backendURI}/email-templates`, payload);
  return response.data;
};

export const updateEmailTemplate = async (
  id: string,
  payload: UpdateEmailTemplatePayload,
): Promise<EmailTemplateSummary> => {
  const response = await axios.put(`${backendURI}/email-templates/${id}`, payload);
  return response.data;
};

export const deleteEmailTemplate = async (id: string): Promise<void> => {
  await axios.delete(`${backendURI}/email-templates/${id}`);
};
