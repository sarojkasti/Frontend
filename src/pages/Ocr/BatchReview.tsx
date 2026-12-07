import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Save,
  AlertCircle,
  ImagePlus,
  Trash2
} from 'lucide-react';
import {
  useDeleteOcrDocument,
  useOcrBatch,
  useRetryOcrDocument,
  useUpdateOcrDocument
} from '@/hooks/ocr/useOcr';
import {
  OcrBankStatementData,
  OcrDocType,
  OcrDocument,
  OcrInvoiceData
} from '@/types/ocr';
import { DocumentViewer } from '@/components/Ocr/DocumentViewer';
import { InvoiceReviewForm } from '@/components/Ocr/InvoiceReviewForm';
import { BankStatementReviewForm } from '@/components/Ocr/BankStatementReviewForm';
import { AddPagesModal } from '@/components/Ocr/AddPagesModal';
import { UserAvatarBadge } from '@/components/Ocr/UserAvatarBadge';
import {
  validateBankStatementMath,
  validateInvoiceMath
} from '@/utils/ocrMath';
import { exportBatchToBusyExcel } from '@/utils/busyExcelExport';
import { handleApiError } from '@/utils/apiClient';

const EMPTY_INVOICE: OcrInvoiceData = {
  items: [],
  subtotal: 0,
  discount: 0,
  taxable_amount: 0,
  vat_amount: 0,
  grand_total: 0
};

const EMPTY_BANK: OcrBankStatementData = {
  transactions: []
};

type DocFilter = 'ALL' | 'NEEDS_REVIEW' | 'VERIFIED' | 'MATH_ISSUES' | 'FAILED';

export default function OcrBatchReviewPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();
  const { data: batch, isLoading } = useOcrBatch(batchId);
  const updateDoc = useUpdateOcrDocument(batchId);
  const retryDoc = useRetryOcrDocument(batchId);
  const deleteDoc = useDeleteOcrDocument(batchId);

  const allDocuments = useMemo(() => batch?.documents || [], [batch]);
  const [filter, setFilter] = useState<DocFilter>('ALL');
  const [addPagesOpen, setAddPagesOpen] = useState(false);

  const documents = useMemo(() => {
    if (filter === 'ALL') return allDocuments;
    if (filter === 'NEEDS_REVIEW') {
      return allDocuments.filter((d) => d.status === 'NEEDS_REVIEW');
    }
    if (filter === 'VERIFIED') {
      return allDocuments.filter((d) => d.status === 'VERIFIED');
    }
    if (filter === 'FAILED') {
      return allDocuments.filter((d) => d.status === 'FAILED');
    }
    if (filter === 'MATH_ISSUES') {
      return allDocuments.filter((d) => !d.mathValid && d.status !== 'QUEUED' && d.status !== 'PROCESSING');
    }
    return allDocuments;
  }, [allDocuments, filter]);

  const [activeDocId, setActiveDocId] = useState<string>('');
  const [draftDocType, setDraftDocType] = useState<OcrDocType>('PURCHASE_INVOICE');
  const [draftJson, setDraftJson] = useState<Record<string, any>>(EMPTY_INVOICE);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (documents.length > 0 && !documents.some((d) => d.id === activeDocId)) {
      const firstReview =
        documents.find((d) => d.status === 'NEEDS_REVIEW') || documents[0];
      setActiveDocId(firstReview.id);
    }
  }, [documents, activeDocId]);

  const activeDoc: OcrDocument | null = useMemo(
    () => documents.find((d) => d.id === activeDocId) || documents[0] || null,
    [documents, activeDocId]
  );

  useEffect(() => {
    if (!activeDoc) return;
    const type =
      activeDoc.docType === 'UNKNOWN' ? 'PURCHASE_INVOICE' : activeDoc.docType;
    setDraftDocType(type);
    const source = activeDoc.verifiedJson || activeDoc.extractedJson;
    if (source) {
      setDraftJson(JSON.parse(JSON.stringify(source)));
    } else {
      setDraftJson(type === 'BANK_STATEMENT' ? EMPTY_BANK : EMPTY_INVOICE);
    }
  }, [activeDoc?.id, activeDoc?.status]);

  const computeMathValid = useCallback(
    (docType: OcrDocType, data: Record<string, any>): boolean => {
      if (docType === 'BANK_STATEMENT') {
        return validateBankStatementMath(data as OcrBankStatementData).isValid;
      }
      if (docType === 'PURCHASE_INVOICE' || docType === 'SALES_INVOICE') {
        return validateInvoiceMath(data as OcrInvoiceData).isValid;
      }
      return false;
    },
    []
  );

  const handleSave = useCallback(
    async (verifyAndNext: boolean) => {
      if (!activeDoc) return;
      setFeedback(null);
      try {
        const mathValid = computeMathValid(draftDocType, draftJson);
        await updateDoc.mutateAsync({
          id: activeDoc.id,
          payload: {
            docType: draftDocType,
            verifiedJson: draftJson,
            mathValid,
            status: verifyAndNext ? 'VERIFIED' : 'NEEDS_REVIEW'
          }
        });

        if (verifyAndNext) {
          const idx = documents.findIndex((d) => d.id === activeDoc.id);
          const nextDoc =
            documents.slice(idx + 1).find((d) => d.status !== 'VERIFIED') ||
            documents[idx + 1];
          if (nextDoc) {
            setActiveDocId(nextDoc.id);
          }
        } else {
          setFeedback('Draft saved.');
        }
      } catch (err) {
        setFeedback(handleApiError(err));
      }
    },
    [activeDoc, draftDocType, draftJson, computeMathValid, updateDoc, documents]
  );

  // Keyboard shortcuts:
  // - Ctrl+Enter: Verify & Next
  // - Ctrl+S: Save Draft
  // - ArrowLeft / ArrowRight (when not typing in an input) OR Alt+ArrowLeft / Alt+ArrowRight: Switch Page
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSave(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave(false);
      } else if (
        (e.altKey && e.key === 'ArrowRight') ||
        (!isEditingField && e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const idx = documents.findIndex((d) => d.id === activeDoc?.id);
        if (idx >= 0 && idx < documents.length - 1) {
          setActiveDocId(documents[idx + 1].id);
        }
      } else if (
        (e.altKey && e.key === 'ArrowLeft') ||
        (!isEditingField && e.key === 'ArrowLeft')
      ) {
        e.preventDefault();
        const idx = documents.findIndex((d) => d.id === activeDoc?.id);
        if (idx > 0) {
          setActiveDocId(documents[idx - 1].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave, documents, activeDoc?.id]);

  if (isLoading || !batch) {
    return (
      <div className="flex h-[70vh] items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        Loading OCR review workspace...
      </div>
    );
  }

  const verifiedCount = allDocuments.filter((d) => d.status === 'VERIFIED').length;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-slate-100">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/ocr')}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Batches
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm font-bold text-slate-900">
                {batch.title || batch.companyName}
              </h1>
              {batch.createdByUser && (
                <UserAvatarBadge
                  user={batch.createdByUser}
                  size="xs"
                  prefix="Created by"
                />
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Client: {batch.companyName} • PAN: {batch.panVatNo} •{' '}
              {verifiedCount}/{allDocuments.length} Verified
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Pills */}
          <div className="hidden md:flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            {(
              [
                ['ALL', 'All'],
                ['NEEDS_REVIEW', 'Review'],
                ['MATH_ISSUES', 'Math Issues'],
                ['VERIFIED', 'Verified'],
                ['FAILED', 'Failed']
              ] as [DocFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {feedback && (
            <span className="text-xs font-medium text-blue-700 mr-1">
              {feedback}
            </span>
          )}

          <button
            type="button"
            onClick={() => setAddPagesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            + Add Images / PDF
          </button>

          <button
            type="button"
            disabled={verifiedCount === 0}
            onClick={() => {
              try {
                const { filename } = exportBatchToBusyExcel(batch);
                setFeedback(`Downloaded ${filename}`);
              } catch (err) {
                setFeedback((err as Error).message);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export BUSY (.xlsx)
          </button>
        </div>
      </div>

      {/* Split Pane */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* Left Pane: Document Viewer */}
        <div className="lg:col-span-5 h-full min-h-[360px] overflow-hidden">
          <DocumentViewer
            documents={documents}
            activeDoc={activeDoc}
            onSelectDoc={setActiveDocId}
          />
        </div>

        {/* Right Pane: Structured Form */}
        <div className="lg:col-span-7 flex flex-col h-full rounded-xl border border-slate-200 bg-white overflow-hidden">
          {activeDoc ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    Page #{activeDoc.pageNumber}
                  </span>
                  <select
                    value={draftDocType}
                    onChange={(e) =>
                      setDraftDocType(e.target.value as OcrDocType)
                    }
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="PURCHASE_INVOICE">Purchase Invoice</option>
                    <option value="SALES_INVOICE">Sales Invoice</option>
                    <option value="BANK_STATEMENT">Bank Statement</option>
                  </select>
                  {activeDoc.modelUsed && (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                      {activeDoc.modelUsed}
                    </span>
                  )}
                  {activeDoc.status === 'VERIFIED' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      {activeDoc.verifiedByUser ? (
                        <UserAvatarBadge
                          user={activeDoc.verifiedByUser}
                          size="xs"
                          prefix="Verified by"
                        />
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Verified</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={retryDoc.isPending}
                    onClick={() => retryDoc.mutate(activeDoc.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Re-run AI
                  </button>
                  <button
                    type="button"
                    disabled={deleteDoc.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete Page #${activeDoc.pageNumber}?`)) {
                        deleteDoc.mutate(activeDoc.id);
                      }
                    }}
                    title="Delete this page"
                    className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {activeDoc.status === 'QUEUED' ||
                activeDoc.status === 'PROCESSING' ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center space-y-2">
                    <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
                    <p className="text-sm font-medium text-slate-700">
                      {activeDoc.status === 'PROCESSING'
                        ? 'Gemini AI is extracting fields...'
                        : 'Queued for sequential OCR processing...'}
                    </p>
                  </div>
                ) : activeDoc.status === 'FAILED' ? (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-2 text-xs text-red-800">
                    <div className="flex items-center gap-2 font-semibold">
                      <AlertCircle className="h-4 w-4 text-red-600" />
                      Extraction Failed
                    </div>
                    <p>{activeDoc.errorMessage || 'Unknown error'}</p>
                  </div>
                ) : (
                  <>
                    {activeDoc.confidenceNotes && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                        <strong>AI Notes:</strong> {activeDoc.confidenceNotes}
                      </div>
                    )}

                    {draftDocType === 'BANK_STATEMENT' ? (
                      <BankStatementReviewForm
                        value={draftJson as OcrBankStatementData}
                        onChange={setDraftJson}
                      />
                    ) : (
                      <InvoiceReviewForm
                        value={draftJson as OcrInvoiceData}
                        onChange={setDraftJson}
                      />
                    )}
                  </>
                )}
              </div>

              {/* Footer Action Bar */}
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5">
                <span className="text-[11px] text-slate-500">
                  <kbd className="rounded border px-1 py-0.5 bg-white">←/→</kbd> Page •{' '}
                  <kbd className="rounded border px-1 py-0.5 bg-white">Ctrl+S</kbd> Save •{' '}
                  <kbd className="rounded border px-1 py-0.5 bg-white">Ctrl+Enter</kbd> Verify & Next
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={updateDoc.isPending}
                    onClick={() => handleSave(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={updateDoc.isPending}
                    onClick={() => handleSave(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify & Next (Ctrl+Enter)
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-slate-500 p-6">
              <p>
                {allDocuments.length === 0
                  ? 'This batch has no pages yet.'
                  : 'No pages match the selected filter.'}
              </p>
              {allDocuments.length === 0 && (
                <button
                  type="button"
                  onClick={() => setAddPagesOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <ImagePlus className="h-4 w-4" />
                  Add Images / PDF
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <AddPagesModal
        open={addPagesOpen}
        batchId={batch.id}
        batchTitle={batch.title || batch.companyName}
        onClose={() => setAddPagesOpen(false)}
      />
    </div>
  );
}
