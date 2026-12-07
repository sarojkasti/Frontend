import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  Key,
  Plus,
  RefreshCw,
  ScanText,
  Trash2,
  Eye,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ImagePlus
} from 'lucide-react';
import { useSession } from '@/context/SessionContext';
import {
  useDeleteOcrBatch,
  useOcrBatches,
  useRetryFailedOcrBatch
} from '@/hooks/ocr/useOcr';
import { fetchOcrBatchById } from '@/service/ocr.service';
import { UploadBatchModal } from '@/components/Ocr/UploadBatchModal';
import { ApiKeyManagerModal } from '@/components/Ocr/ApiKeyManagerModal';
import { AddPagesModal } from '@/components/Ocr/AddPagesModal';
import { UserAvatarBadge } from '@/components/Ocr/UserAvatarBadge';
import { exportBatchToBusyExcel } from '@/utils/busyExcelExport';
import { handleApiError } from '@/utils/apiClient';

const STATUS_BADGE: Record<string, string> = {
  QUEUED: 'bg-slate-100 text-slate-700',
  PROCESSING: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  PARTIAL_FAILURE: 'bg-amber-100 text-amber-800'
};

export default function OcrPage() {
  const navigate = useNavigate();
  const { permissionChecker } = useSession();
  const isAdmin = permissionChecker.isSuperAdmin();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [addPagesTarget, setAddPagesTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const { data: batches = [], isLoading } = useOcrBatches();
  const deleteBatch = useDeleteOcrBatch();
  const retryFailed = useRetryFailedOcrBatch();

  const stats = useMemo(() => {
    return batches.reduce(
      (acc, b) => {
        const c = b.counts;
        acc.batches += 1;
        acc.pages += c?.total || 0;
        acc.needsReview += c?.needsReview || 0;
        acc.verified += c?.verified || 0;
        return acc;
      },
      { batches: 0, pages: 0, needsReview: 0, verified: 0 }
    );
  }, [batches]);

  const handleExportBusy = async (batchId: string) => {
    try {
      setToast(null);
      const fullBatch = await fetchOcrBatchById(batchId);
      const { exportedCount, filename } = exportBatchToBusyExcel(fullBatch);
      setToast({
        type: 'success',
        text: `Exported ${exportedCount} verified document(s) to ${filename}`
      });
    } catch (err) {
      setToast({
        type: 'error',
        text: handleApiError(err) || (err as Error).message
      });
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <ScanText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              OCR Bill & Bank Statement Extraction
            </h1>
            <p className="text-xs text-slate-500">
              Upload Nepali/English bills & statements, verify math side-by-side, and export to BUSY Accounting.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setKeysOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
            >
              <Key className="h-4 w-4 text-slate-500" />
              Gemini API Keys
            </button>
          )}
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            New OCR Batch
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-medium text-slate-500">Total Batches</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.batches}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-medium text-slate-500">Total Pages</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.pages}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
          <p className="text-[11px] font-medium text-amber-700">Needs Review</p>
          <p className="mt-1 text-2xl font-bold text-amber-800">{stats.needsReview}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm">
          <p className="text-[11px] font-medium text-emerald-700">Verified Pages</p>
          <p className="mt-1 text-2xl font-bold text-emerald-800">{stats.verified}</p>
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs ${
            toast.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-semibold underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Batch List */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            Loading OCR batches...
          </div>
        ) : batches.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <ScanText className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">
              No OCR extraction batches yet
            </p>
            <p className="text-xs text-slate-500">
              Create a batch, link a client PAN/VAT, and drop PDFs or bill photos to begin.
            </p>
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Upload First Batch
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Client / Batch</th>
                  <th className="px-4 py-3 text-left font-semibold">PAN / VAT</th>
                  <th className="px-4 py-3 text-left font-semibold">Created By</th>
                  <th className="px-4 py-3 text-left font-semibold">Status</th>
                  <th className="px-4 py-3 text-left font-semibold">Progress</th>
                  <th className="px-4 py-3 text-left font-semibold">Created</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => {
                  const c = b.counts || {
                    total: 0,
                    queued: 0,
                    processing: 0,
                    needsReview: 0,
                    verified: 0,
                    failed: 0
                  };
                  const verifiedPct =
                    c.total > 0 ? Math.round((c.verified / c.total) * 100) : 0;

                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {b.title || b.companyName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {b.companyName}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {b.panVatNo}
                      </td>
                      <td className="px-4 py-3">
                        <UserAvatarBadge user={b.createdByUser} fallbackText="Staff" />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_BADGE[b.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {b.status === 'PROCESSING' && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                          <span>
                            {c.verified}/{c.total} Verified
                          </span>
                          <span className="space-x-2">
                            {c.needsReview > 0 && (
                              <span className="text-amber-600 font-medium">
                                {c.needsReview} Review
                              </span>
                            )}
                            {c.failed > 0 && (
                              <span className="text-red-600 font-medium">
                                {c.failed} Failed
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${verifiedPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(b.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/ocr/batches/${b.id}`)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAddPagesTarget({
                                id: b.id,
                                title: b.title || b.companyName
                              })
                            }
                            title="Add more images or PDF to this batch"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
                            + Pages
                          </button>
                          {c.failed > 0 && (
                            <button
                              type="button"
                              onClick={() => retryFailed.mutate(b.id)}
                              title="Retry failed pages"
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {c.verified > 0 && (
                            <button
                              type="button"
                              onClick={() => handleExportBusy(b.id)}
                              title="Export verified records to BUSY Excel"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5" />
                              BUSY .xlsx
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  'Delete this OCR batch and all uploaded page images?'
                                )
                              ) {
                                deleteBatch.mutate(b.id);
                              }
                            }}
                            title="Delete batch"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UploadBatchModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={(batchId) => navigate(`/ocr/batches/${batchId}`)}
      />

      <AddPagesModal
        open={Boolean(addPagesTarget)}
        batchId={addPagesTarget?.id || ''}
        batchTitle={addPagesTarget?.title || ''}
        onClose={() => setAddPagesTarget(null)}
      />

      <ApiKeyManagerModal
        open={keysOpen}
        onClose={() => setKeysOpen(false)}
      />
    </div>
  );
}
