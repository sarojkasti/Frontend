import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocket } from '@/context/SocketContext';
import {
  createOcrApiKey,
  createOcrBatch,
  deleteOcrApiKey,
  deleteOcrBatch,
  deleteOcrDocument,
  fetchOcrApiKeys,
  fetchOcrBatchById,
  fetchOcrBatches,
  retryFailedOcrBatch,
  retryOcrDocument,
  updateOcrApiKey,
  updateOcrDocument,
  uploadOcrDocuments
} from '@/service/ocr.service';
import { OcrDocStatus, OcrDocType } from '@/types/ocr';

export const OCR_KEYS = {
  batches: ['ocr', 'batches'] as const,
  batch: (id: string) => ['ocr', 'batch', id] as const,
  apiKeys: ['ocr', 'api-keys'] as const
};

export const useOcrBatches = () => {
  const qc = useQueryClient();
  const { socket, isConnected } = useSocket();

  useEffect(() => {
    if (!socket) return;
    const onOcrUpdate = () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
      qc.invalidateQueries({ queryKey: OCR_KEYS.apiKeys });
    };
    socket.on('ocr:update', onOcrUpdate);
    return () => {
      socket.off('ocr:update', onOcrUpdate);
    };
  }, [socket, qc]);

  return useQuery({
    queryKey: OCR_KEYS.batches,
    queryFn: fetchOcrBatches,
    refetchInterval: (query) => {
      if (isConnected) return false;
      const data = query.state.data;
      if (!data) return false;
      const hasActive = data.some(
        (b) => b.status === 'QUEUED' || b.status === 'PROCESSING'
      );
      return hasActive ? 15000 : false;
    }
  });
};

export const useOcrBatch = (batchId?: string) => {
  const qc = useQueryClient();
  const { socket, isConnected } = useSocket();

  useEffect(() => {
    if (!socket || !batchId) return;
    const onOcrUpdate = (payload: { batchId?: string }) => {
      if (!payload?.batchId || payload.batchId === batchId) {
        qc.invalidateQueries({ queryKey: OCR_KEYS.batch(batchId) });
      }
    };
    socket.on('ocr:update', onOcrUpdate);
    return () => {
      socket.off('ocr:update', onOcrUpdate);
    };
  }, [socket, batchId, qc]);

  return useQuery({
    queryKey: OCR_KEYS.batch(batchId || ''),
    queryFn: () => fetchOcrBatchById(batchId!),
    enabled: Boolean(batchId),
    refetchInterval: (query) => {
      if (isConnected) return false;
      const data = query.state.data;
      if (!data?.documents) return false;
      const hasActive = data.documents.some(
        (d) => d.status === 'QUEUED' || d.status === 'PROCESSING'
      );
      return hasActive ? 15000 : false;
    }
  });
};

export const useCreateOcrBatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createOcrBatch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
    }
  });
};

export const useUploadOcrDocuments = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ batchId, files }: { batchId: string; files: File[] }) =>
      uploadOcrDocuments(batchId, files),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
      qc.invalidateQueries({ queryKey: OCR_KEYS.batch(vars.batchId) });
    }
  });
};

export const useUpdateOcrDocument = (batchId?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: {
        docType?: OcrDocType;
        status?: OcrDocStatus;
        verifiedJson?: Record<string, any>;
        mathValid?: boolean;
        confidenceNotes?: string;
      };
    }) => updateOcrDocument(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
      if (batchId) {
        qc.invalidateQueries({ queryKey: OCR_KEYS.batch(batchId) });
      }
    }
  });
};

export const useRetryOcrDocument = (batchId?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: retryOcrDocument,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
      if (batchId) {
        qc.invalidateQueries({ queryKey: OCR_KEYS.batch(batchId) });
      }
    }
  });
};

export const useRetryFailedOcrBatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: retryFailedOcrBatch,
    onSuccess: (_data, batchId) => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
      qc.invalidateQueries({ queryKey: OCR_KEYS.batch(batchId) });
    }
  });
};

export const useDeleteOcrDocument = (batchId?: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteOcrDocument,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
      if (batchId) {
        qc.invalidateQueries({ queryKey: OCR_KEYS.batch(batchId) });
      }
    }
  });
};

export const useDeleteOcrBatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteOcrBatch,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.batches });
    }
  });
};

// ==================== API KEYS ====================

export const useOcrApiKeys = (enabled = true) => {
  return useQuery({
    queryKey: OCR_KEYS.apiKeys,
    queryFn: fetchOcrApiKeys,
    enabled
  });
};

export const useCreateOcrApiKey = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createOcrApiKey,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.apiKeys });
    }
  });
};

export const useUpdateOcrApiKey = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload
    }: {
      id: string;
      payload: Parameters<typeof updateOcrApiKey>[1];
    }) => updateOcrApiKey(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.apiKeys });
    }
  });
};

export const useDeleteOcrApiKey = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteOcrApiKey,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: OCR_KEYS.apiKeys });
    }
  });
};
