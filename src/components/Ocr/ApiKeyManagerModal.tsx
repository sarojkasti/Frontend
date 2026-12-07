import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Key, Plus, RefreshCw, Trash2, X, Loader2 } from 'lucide-react';
import {
  useCreateOcrApiKey,
  useDeleteOcrApiKey,
  useOcrApiKeys,
  useUpdateOcrApiKey
} from '@/hooks/ocr/useOcr';
import { handleApiError } from '@/utils/apiClient';

interface ApiKeyManagerModalProps {
  open: boolean;
  onClose: () => void;
}

export const ApiKeyManagerModal: React.FC<ApiKeyManagerModalProps> = ({
  open,
  onClose
}) => {
  const [label, setLabel] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: keys = [], isLoading } = useOcrApiKeys(open);
  const createKey = useCreateOcrApiKey();
  const updateKey = useUpdateOcrApiKey();
  const deleteKey = useDeleteOcrApiKey();

  if (!open) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await createKey.mutateAsync({
        label: label.trim(),
        ownerEmail: ownerEmail.trim() || undefined,
        apiKey: apiKey.trim()
      });
      setLabel('');
      setOwnerEmail('');
      setApiKey('');
    } catch (err) {
      setErrorMsg(handleApiError(err));
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Key className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Gemini API Key Pool (Multi-Account Rotation)
              </h2>
              <p className="text-xs text-slate-500">
                Keys are AES-256 encrypted at rest and automatically rotated on 429 rate limits.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Add Key Form */}
          <form
            onSubmit={handleAdd}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Label *
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Account #1"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Owner Email
              </label>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="team@gmail.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Google AI Studio Key *
              </label>
              <input
                type="password"
                required
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={createKey.isPending}
                className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {createKey.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add Key
              </button>
            </div>
          </form>

          {/* Key Table */}
          {isLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Loading API keys...
            </div>
          ) : keys.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500">
              No Gemini API keys configured yet. Add at least one key to enable OCR processing.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Label</th>
                    <th className="px-3 py-2 text-left font-semibold">Key</th>
                    <th className="px-3 py-2 text-left font-semibold">Status</th>
                    <th className="px-3 py-2 text-right font-semibold">Requests</th>
                    <th className="px-3 py-2 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {keys.map((k) => {
                    const inCooldown =
                      k.rpmCooldownUntil &&
                      new Date(k.rpmCooldownUntil).getTime() > Date.now();
                    const isRpd = k.rpdExhaustedDate === today;
                    const quotas = k.modelQuotas || [];
                    const totalRemaining = quotas.reduce(
                      (sum, q) => sum + q.remainingToday,
                      0
                    );
                    const totalLimit = quotas.reduce(
                      (sum, q) => sum + q.rpdLimit,
                      0
                    );

                    return (
                      <tr key={k.id} className="hover:bg-slate-50/70 align-top">
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-slate-900">
                            {k.label}
                          </div>
                          {k.ownerEmail && (
                            <div className="text-[11px] text-slate-500">
                              {k.ownerEmail}
                            </div>
                          )}
                          {quotas.length > 0 && (
                            <div className="mt-1 text-[10px] font-medium text-slate-600">
                              {totalRemaining.toLocaleString()} / {totalLimit.toLocaleString()} RPD left today
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-600">
                          {k.maskedKey}
                        </td>
                        <td className="px-3 py-2.5 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                k.isActive
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {k.isActive ? 'Active' : 'Disabled'}
                            </span>
                            {inCooldown && (
                              <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                RPM Cooldown
                              </span>
                            )}
                            {isRpd && (
                              <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                                Daily Exhausted
                              </span>
                            )}
                          </div>
                          {quotas.length > 0 && (
                            <div className="flex flex-wrap gap-1 max-w-md">
                              {quotas.map((q) => {
                                const modelCooldown =
                                  q.rpmCooldownUntil &&
                                  new Date(q.rpmCooldownUntil).getTime() > Date.now();
                                const badgeClass = q.rpdExhausted || q.remainingToday === 0
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : modelCooldown
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-slate-50 text-slate-700 border-slate-200';
                                return (
                                  <span
                                    key={q.id}
                                    title={`${q.label} (${q.rpmLimit} RPM): ${q.usedToday} used, ${q.remainingToday} / ${q.rpdLimit} RPD left`}
                                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-mono ${badgeClass}`}
                                  >
                                    <span>{q.id.replace('gemini-', '').replace('-preview', '')}</span>
                                    <span className="font-semibold">
                                      {q.remainingToday}/{q.rpdLimit}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                          {k.lastError && (
                            <p
                              className="max-w-xs truncate text-[10px] text-red-600"
                              title={k.lastError}
                            >
                              {k.lastError}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          {k.totalRequests}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                updateKey.mutate({
                                  id: k.id,
                                  payload: { isActive: !k.isActive }
                                })
                              }
                              className="rounded px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                            >
                              {k.isActive ? 'Disable' : 'Enable'}
                            </button>
                            {(inCooldown || isRpd || k.lastError) && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateKey.mutate({
                                    id: k.id,
                                    payload: { resetCooldown: true }
                                  })
                                }
                                title="Reset cooldown & errors"
                                className="rounded p-1 text-blue-600 hover:bg-blue-50"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteKey.mutate(k.id)}
                              title="Delete key"
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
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
      </div>
    </div>,
    document.body
  );
};
