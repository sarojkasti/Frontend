import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FileText,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { fetchClients } from '@/service/client.service';
import { useCreateOcrBatch, useUploadOcrDocuments } from '@/hooks/ocr/useOcr';
import { prepareFilesForOcr, PdfSplitProgress } from '@/utils/pdfToImages';
import { handleApiError } from '@/utils/apiClient';

interface UploadBatchModalProps {
  open: boolean;
  onClose: () => void;
  onBatchCreated?: (batchId: string) => void;
}

export const UploadBatchModal: React.FC<UploadBatchModalProps> = ({
  open,
  onClose,
  onBatchCreated
}) => {
  const [customerId, setCustomerId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [panVatNo, setPanVatNo] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [splitProgress, setSplitProgress] = useState<PdfSplitProgress | null>(
    null
  );
  const [stage, setStage] = useState<'idle' | 'splitting' | 'uploading'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: clientsData } = useQuery({
    queryKey: ['clients', 'active'],
    queryFn: () => fetchClients('active'),
    enabled: open
  });

  const clients: Array<{ id: string; name: string; panNo: string }> =
    useMemo(() => {
      if (Array.isArray(clientsData)) return clientsData;
      if (Array.isArray(clientsData?.data)) return clientsData.data;
      if (Array.isArray(clientsData?.results)) return clientsData.results;
      return [];
    }, [clientsData]);

  const createBatchMutation = useCreateOcrBatch();
  const uploadDocsMutation = useUploadOcrDocuments();

  if (!open) return null;

  const handleClientChange = (selectedId: string) => {
    setCustomerId(selectedId);
    const found = clients.find((c) => c.id === selectedId);
    if (found) {
      setCompanyName(found.name || '');
      setPanVatNo(found.panNo || '');
    }
  };

  const appendFiles = (incoming: FileList | File[]) => {
    const valid = Array.from(incoming).filter(
      (f) =>
        f.type === 'application/pdf' ||
        f.name.toLowerCase().endsWith('.pdf') ||
        f.type.startsWith('image/')
    );
    setSelectedFiles((prev) => [...prev, ...valid]);
    setErrorMsg(null);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const resetAndClose = () => {
    if (stage !== 'idle') return;
    setCustomerId('');
    setTitle('');
    setCompanyName('');
    setPanVatNo('');
    setSelectedFiles([]);
    setSplitProgress(null);
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!companyName.trim() || !panVatNo.trim()) {
      setErrorMsg('Company Name and PAN/VAT No are required.');
      return;
    }
    if (selectedFiles.length > 0) {
      // optional upfront upload
    }

    try {
      let jpegPages: File[] = [];
      if (selectedFiles.length > 0) {
        setStage('splitting');
        jpegPages = await prepareFilesForOcr(selectedFiles, (prog) => {
          setSplitProgress(prog);
        });
      }

      setStage('uploading');
      const batch = await createBatchMutation.mutateAsync({
        customerId: customerId || undefined,
        title: title.trim() || undefined,
        companyName: companyName.trim(),
        panVatNo: panVatNo.trim()
      });

      if (jpegPages.length > 0) {
        await uploadDocsMutation.mutateAsync({
          batchId: batch.id,
          files: jpegPages
        });
      }

      setStage('idle');
      setSplitProgress(null);
      setSelectedFiles([]);
      onClose();
      onBatchCreated?.(batch.id);
    } catch (err) {
      setStage('idle');
      setErrorMsg(handleApiError(err));
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              New OCR Extraction Batch
            </h2>
            <p className="text-xs text-slate-500">
              PDFs are split and compressed in your browser before uploading.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            disabled={stage !== 'idle'}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Link Existing Client (Optional)
              </label>
              <select
                value={customerId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">-- Enter Company & PAN Manually --</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.panNo})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Client Company Name *
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Himalayan Traders Pvt. Ltd."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Client PAN / VAT No *
              </label>
              <input
                type="text"
                required
                value={panVatNo}
                onChange={(e) => setPanVatNo(e.target.value)}
                placeholder="9-digit PAN (e.g. 601234567)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Auto-detects Purchase vs Sales invoices
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Batch Label (Optional)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Shrawan 2082 VAT Bills & Nabil Bank Statement"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files) appendFiles(e.dataTransfer.files);
            }}
            className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-300 bg-slate-50 hover:border-slate-400'
            }`}
          >
            <Upload className="h-8 w-8 text-slate-400 mb-2" />
            <p className="text-sm font-medium text-slate-700">
              Drag & drop multi-page PDFs or bill images (JPG/PNG)
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Pages are rendered at up to 1600px JPEG in your browser
            </p>
            <input
              type="file"
              multiple
              accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => e.target.files && appendFiles(e.target.files)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </div>

          {selectedFiles.length > 0 && (
            <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-44 overflow-y-auto">
              {selectedFiles.map((file, idx) => {
                const isPdf = file.name.toLowerCase().endsWith('.pdf');
                return (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isPdf ? (
                        <FileText className="h-4 w-4 shrink-0 text-red-500" />
                      ) : (
                        <ImageIcon className="h-4 w-4 shrink-0 text-blue-500" />
                      )}
                      <span className="truncate text-slate-700">{file.name}</span>
                      <span className="text-xs text-slate-400 shrink-0">
                        ({(file.size / 1024).toFixed(0)} KB)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      disabled={stage !== 'idle'}
                      aria-label="Remove file"
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {stage !== 'idle' && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 flex items-center gap-3">
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              <div>
                {stage === 'splitting' ? (
                  <span>
                    Splitting & compressing pages in browser:{' '}
                    <strong>{splitProgress?.currentFile}</strong> (
                    {splitProgress?.processedPages || 0} pages prepared)
                  </span>
                ) : (
                  <span>Uploading compressed pages to OCR queue...</span>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={resetAndClose}
              disabled={stage !== 'idle'}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={stage !== 'idle'}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {stage !== 'idle' && <Loader2 className="h-4 w-4 animate-spin" />}
              {selectedFiles.length > 0 ? 'Create Batch & Start OCR' : 'Create Batch Folder'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
