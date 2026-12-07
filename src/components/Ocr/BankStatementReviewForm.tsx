import React from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Plus,
  Trash2
} from 'lucide-react';
import { OcrBankStatementData, OcrBankTransaction } from '@/types/ocr';
import {
  recalculateBankBalances,
  validateBankStatementMath
} from '@/utils/ocrMath';

interface BankStatementReviewFormProps {
  value: OcrBankStatementData;
  onChange: (next: OcrBankStatementData) => void;
}

export const BankStatementReviewForm: React.FC<BankStatementReviewFormProps> = ({
  value,
  onChange
}) => {
  const math = validateBankStatementMath(value);
  const txs = Array.isArray(value.transactions) ? value.transactions : [];

  const updateField = <K extends keyof OcrBankStatementData>(
    key: K,
    val: OcrBankStatementData[K]
  ) => {
    onChange({ ...value, [key]: val });
  };

  const updateTx = (idx: number, patch: Partial<OcrBankTransaction>) => {
    const nextTxs = txs.map((tx, i) => (i === idx ? { ...tx, ...patch } : tx));
    onChange({ ...value, transactions: nextTxs });
  };

  const addTx = () => {
    const lastBal =
      txs.length > 0
        ? txs[txs.length - 1].balance
        : Number(value.opening_balance || 0);
    onChange({
      ...value,
      transactions: [
        ...txs,
        {
          date_bs: '',
          date_ad: '',
          particulars: '',
          cheque_ref_no: '',
          debit: 0,
          credit: 0,
          balance: lastBal
        }
      ]
    });
  };

  const removeTx = (idx: number) => {
    onChange({
      ...value,
      transactions: txs.filter((_, i) => i !== idx)
    });
  };

  return (
    <div className="space-y-4">
      {/* Running Balance Status Banner */}
      <div
        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
          math.isValid
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
            : 'border-red-200 bg-red-50 text-red-800'
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          {math.isValid ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>Running balance matches across all {txs.length} rows.</span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
              <span>
                Running balance mismatch on {Object.keys(math.rowErrors).length} row(s) (Prev + Credit - Debit ≠ Balance).
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => onChange(recalculateBankBalances(value))}
          className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-sm ring-1 ring-slate-300 hover:bg-slate-50 shrink-0"
        >
          <Calculator className="h-3.5 w-3.5 text-blue-600" />
          Recalculate Balances
        </button>
      </div>

      {/* Bank Metadata */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Bank Name
          </label>
          <input
            type="text"
            value={value.bank_name || ''}
            onChange={(e) => updateField('bank_name', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Account Number
          </label>
          <input
            type="text"
            value={value.account_number || ''}
            onChange={(e) => updateField('account_number', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Opening Balance
          </label>
          <input
            type="number"
            step="any"
            value={value.opening_balance ?? ''}
            onChange={(e) =>
              updateField(
                'opening_balance',
                e.target.value === '' ? undefined : Number(e.target.value)
              )
            }
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-right text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Transactions Table */}
      <div className="rounded-lg border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between bg-slate-50 px-3 py-2 border-b border-slate-200">
          <span className="text-xs font-semibold text-slate-700">
            Transactions ({txs.length})
          </span>
          <button
            type="button"
            onClick={addTx}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-2 py-1.5 text-left font-medium w-24">Date (BS/AD)</th>
                <th className="px-2 py-1.5 text-left font-medium">Particulars</th>
                <th className="px-2 py-1.5 text-left font-medium w-20">Ref/Chq</th>
                <th className="px-2 py-1.5 text-right font-medium w-24">Debit</th>
                <th className="px-2 py-1.5 text-right font-medium w-24">Credit</th>
                <th className="px-2 py-1.5 text-right font-medium w-24">Balance</th>
                <th className="px-1.5 py-1.5 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {txs.map((tx, idx) => {
                const isBad = Boolean(math.rowErrors[idx]);
                return (
                  <tr key={idx} className={isBad ? 'bg-red-50/80' : ''}>
                    <td className="p-1.5">
                      <input
                        type="text"
                        placeholder="BS or AD"
                        value={tx.date_bs || tx.date_ad || ''}
                        onChange={(e) =>
                          updateTx(idx, { date_bs: e.target.value })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={tx.particulars || ''}
                        onChange={(e) =>
                          updateTx(idx, { particulars: e.target.value })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={tx.cheque_ref_no || ''}
                        onChange={(e) =>
                          updateTx(idx, { cheque_ref_no: e.target.value })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="any"
                        value={tx.debit ?? 0}
                        onChange={(e) =>
                          updateTx(idx, { debit: Number(e.target.value) })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-right text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="any"
                        value={tx.credit ?? 0}
                        onChange={(e) =>
                          updateTx(idx, { credit: Number(e.target.value) })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-right text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="any"
                        value={tx.balance ?? 0}
                        onChange={(e) =>
                          updateTx(idx, { balance: Number(e.target.value) })
                        }
                        className={`w-full rounded border px-1.5 py-1 text-right text-xs focus:outline-none ${
                          isBad
                            ? 'border-red-500 bg-red-100 text-red-900 font-semibold'
                            : 'border-slate-200 focus:border-blue-500'
                        }`}
                      />
                    </td>
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeTx(idx)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        aria-label="Remove transaction"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {txs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-slate-400">
                    No transactions extracted.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
