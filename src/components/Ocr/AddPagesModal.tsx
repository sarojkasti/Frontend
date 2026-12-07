import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileImage, FileText, Loader2, Trash2, Upload, X } from 'lucide-react';
import { useUploadOcrDocuments } from '@/hooks/ocr/useOcr';
import { PdfSplitProgress, prepareFilesForOcr } from '@/utils/pdfToImages';
import { handleApiError } from '@/utils/apiClient';

interface AddPagesModalProps {
  open: boolean;
  batchId: string;
  batchTitle: string;
  onClose: () => void;
}

export const AddPagesModal: React.FC<AddPagesModalProps> = ({
  open,
  batchId,
  batchTitle,
  onClose
}) => {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [stage, setStage] = useState<'idle' | 'splitting' | 'uploading'>('idle');
  const [progress, setProgress] = useState<PdfSplitProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const uploadDocs = useUploadOcrDocuments();

  if (!open) return null;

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

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setErrorMsg('Please select at least one PDF or image file.');
      return;
    }

    try {
      setErrorMsg(null);
      setStage('splitting');
      const jpegPages = await prepareFilesForOcr(selectedFiles, (p) =>
        setProgress(p)
      );
      if (jpegPages.length === 0) {
        throw new Error('No valid pages could be extracted.');
      }

      setStage('uploading');
      await uploadDocs.mutateAsync({ batchId, files: jpegPages });

      setSelectedFiles([]);
      setProgress(null);
      setStage('idle');
      onClose();
    } catch (err) {
      setStage('idle');
      setErrorMsg(handleApiError(err) || (err as Error).message);
    }
  };

  const isBusy = stage !== 'idle';

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Add Images or PDF to Batch
            </h2>
            <p className="text-xs text-slate-500 truncate max-w-md">
              {batchTitle}
            </p>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleUpload} className="p-6 space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                appendFiles(e.dataTransfer.files);
              }
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? 'border-blue-500 bg-blue-50'
                : 'border-slate-300 bg-slate-50 hover:border-slate-400'
            }`}
          >
            <Upload className="h-8 w-8 text-blue-600 mb-2" />
            <p className="text-sm font-medium text-slate-800">
              Drop additional PDFs or bill images (JPG, PNG)
            </p>
            <p className="text-xs text-slate-500 mt-1">
              New pages are appended after existing pages and queued for OCR
            </p>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-300 hover:bg-slate-50">
              Browse Files
              <input
                type="file"
                multiple
                accept=".pdf,image/jpeg,image/png,image/webp"
                disabled={isBusy}
                onChange={(e) => {
                  if (e.target.files) appendFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>

          {selectedFiles.length > 0 && (
            <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {selectedFiles.map((file, idx) => {
                const isPdf = file.name.toLowerCase().endsWith('.pdf');
                return (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      {isPdf ? (
                        <FileText className="h-4 w-4 text-red-500 shrink-0" />
                      ) : (
                        <FileImage className="h-4 w-4 text-blue-500 shrink-0" />
                      )}
                      <span className="truncate font-medium text-slate-800">
                        {file.name}
                      </span>
                    </div>
                    {!isBusy && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFiles((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {isBusy && (
            <div className="flex items-center gap-3 rounded-lg bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-blue-800">
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              <span>
                {stage === 'splitting'
                  ? `Preparing ${progress?.currentFile || 'pages'} (${progress?.processedPages || 0} pages)...`
                  : 'Uploading compressed pages to batch folder...'}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBusy || selectedFiles.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Add & Process Pages
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
