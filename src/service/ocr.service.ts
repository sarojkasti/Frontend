import { directApiClient } from '@/utils/apiClient';
import {
  OcrApiKey,
  OcrBatch,
  OcrDocStatus,
  OcrDocType,
  OcrDocument
} from '@/types/ocr';

export const fetchOcrBatches = async (): Promise<OcrBatch[]> => {
  const res = await directApiClient.get<OcrBatch[]>('/ocr/batches');
  return res.data;
};

export const fetchOcrBatchById = async (id: string): Promise<OcrBatch> => {
  const res = await directApiClient.get<OcrBatch>(`/ocr/batches/${id}`);
  return res.data;
};

export const createOcrBatch = async (payload: {
  customerId?: string;
  title?: string;
  companyName: string;
  panVatNo: string;
}): Promise<OcrBatch> => {
  const res = await directApiClient.post<OcrBatch>('/ocr/batches', payload);
  return res.data;
};

export const deleteOcrBatch = async (id: string): Promise<{ success: boolean }> => {
  const res = await directApiClient.delete(`/ocr/batches/${id}`);
  return res.data;
};

export const retryFailedOcrBatch = async (
  id: string
): Promise<{ requeued: number }> => {
  const res = await directApiClient.post(`/ocr/batches/${id}/retry-failed`);
  return res.data;
};

export const uploadOcrDocuments = async (
  batchId: string,
  files: File[]
): Promise<OcrDocument[]> => {
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  const res = await directApiClient.post<OcrDocument[]>(
    `/ocr/batches/${batchId}/documents`,
    formData,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000
    }
  );
  return res.data;
};

export const updateOcrDocument = async (
  id: string,
  payload: {
    docType?: OcrDocType;
    status?: OcrDocStatus;
    verifiedJson?: Record<string, any>;
    mathValid?: boolean;
    confidenceNotes?: string;
  }
): Promise<OcrDocument> => {
  const res = await directApiClient.patch<OcrDocument>(
    `/ocr/documents/${id}`,
    payload
  );
  return res.data;
};

export const retryOcrDocument = async (id: string): Promise<OcrDocument> => {
  const res = await directApiClient.post<OcrDocument>(
    `/ocr/documents/${id}/retry`
  );
  return res.data;
};

export const deleteOcrDocument = async (
  id: string
): Promise<{ success: boolean }> => {
  const res = await directApiClient.delete(`/ocr/documents/${id}`);
  return res.data;
};

// ==================== API KEYS ====================

export const fetchOcrApiKeys = async (): Promise<OcrApiKey[]> => {
  const res = await directApiClient.get<OcrApiKey[]>('/ocr/api-keys');
  return res.data;
};

export const createOcrApiKey = async (payload: {
  label: string;
  ownerEmail?: string;
  apiKey: string;
  isActive?: boolean;
}): Promise<OcrApiKey> => {
  const res = await directApiClient.post<OcrApiKey>('/ocr/api-keys', payload);
  return res.data;
};

export const updateOcrApiKey = async (
  id: string,
  payload: {
    label?: string;
    ownerEmail?: string;
    isActive?: boolean;
    apiKey?: string;
    resetCooldown?: boolean;
  }
): Promise<OcrApiKey> => {
  const res = await directApiClient.patch<OcrApiKey>(
    `/ocr/api-keys/${id}`,
    payload
  );
  return res.data;
};

export const deleteOcrApiKey = async (
  id: string
): Promise<{ success: boolean }> => {
  const res = await directApiClient.delete(`/ocr/api-keys/${id}`);
  return res.data;
};
