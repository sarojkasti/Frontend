import React from 'react';
import { Calculator, Plus, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { OcrInvoiceData, OcrInvoiceItem } from '@/types/ocr';
import { recalculateInvoice, validateInvoiceMath } from '@/utils/ocrMath';

interface InvoiceReviewFormProps {
  value: OcrInvoiceData;
  onChange: (next: OcrInvoiceData) => void;
}

export const InvoiceReviewForm: React.FC<InvoiceReviewFormProps> = ({
  value,
  onChange
}) => {
  const math = validateInvoiceMath(value);
  const items = Array.isArray(value.items) ? value.items : [];

  const updateField = <K extends keyof OcrInvoiceData>(
    key: K,
    val: OcrInvoiceData[K]
  ) => {
    onChange({ ...value, [key]: val });
  };

  const updateItem = (
    idx: number,
    patch: Partial<OcrInvoiceItem>
  ) => {
    const nextItems = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    onChange({ ...value, items: nextItems });
  };

  const addItem = () => {
    onChange({
      ...value,
      items: [
        ...items,
        {
          sn: items.length + 1,
          description: '',
          quantity: 1,
          unit: 'Pcs',
          rate: 0,
          amount: 0
        }
      ]
    });
  };

  const removeItem = (idx: number) => {
    onChange({
      ...value,
      items: items.filter((_, i) => i !== idx)
    });
  };

  return (
    <div className="space-y-4">
      {/* Math Status Banner */}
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
              <span>All invoice math & PAN checks passed (within ±0.50).</span>
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
              <span>
                Discrepancy detected (&gt; 0.50) or invalid 9-digit PAN. Review highlighted fields.
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => onChange(recalculateInvoice(value))}
          className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-sm ring-1 ring-slate-300 hover:bg-slate-50 shrink-0"
        >
          <Calculator className="h-3.5 w-3.5 text-blue-600" />
          Recalculate
        </button>
      </div>

      {/* Header Fields */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Bill / Invoice No
          </label>
          <input
            type="text"
            value={value.invoice_no || ''}
            onChange={(e) => updateField('invoice_no', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Date (BS)
          </label>
          <input
            type="text"
            placeholder="YYYY-MM-DD"
            value={value.date_bs || ''}
            onChange={(e) => updateField('date_bs', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Date (AD)
          </label>
          <input
            type="text"
            placeholder="YYYY-MM-DD"
            value={value.date_ad || ''}
            onChange={(e) => updateField('date_ad', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Seller Name
          </label>
          <input
            type="text"
            value={value.seller_name || ''}
            onChange={(e) => updateField('seller_name', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Seller PAN (9 digits)
          </label>
          <input
            type="text"
            value={value.seller_pan || ''}
            onChange={(e) => updateField('seller_pan', e.target.value)}
            className={`w-full rounded-md border px-2.5 py-1.5 text-xs focus:outline-none ${
              !math.panWarnings.seller
                ? 'border-slate-300 focus:border-blue-500'
                : 'border-red-500 bg-red-50 text-red-900'
            }`}
          />
          {math.panWarnings.seller && (
            <p className="mt-0.5 text-[10px] text-red-600">{math.panWarnings.seller}</p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Buyer Name
          </label>
          <input
            type="text"
            value={value.buyer_name || ''}
            onChange={(e) => updateField('buyer_name', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Buyer PAN (9 digits)
          </label>
          <input
            type="text"
            value={value.buyer_pan || ''}
            onChange={(e) => updateField('buyer_pan', e.target.value)}
            className={`w-full rounded-md border px-2.5 py-1.5 text-xs focus:outline-none ${
              !math.panWarnings.buyer
                ? 'border-slate-300 focus:border-blue-500'
                : 'border-red-500 bg-red-50 text-red-900'
            }`}
          />
          {math.panWarnings.buyer && (
            <p className="mt-0.5 text-[10px] text-red-600">{math.panWarnings.buyer}</p>
          )}
        </div>
      </div>

      {/* Line Items Table */}
      <div className="rounded-lg border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between bg-slate-50 px-3 py-2 border-b border-slate-200">
          <span className="text-xs font-semibold text-slate-700">
            Line Items ({items.length})
          </span>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Item
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-2 py-1.5 text-left font-medium">Description</th>
                <th className="px-2 py-1.5 text-right font-medium w-16">Qty</th>
                <th className="px-2 py-1.5 text-left font-medium w-16">Unit</th>
                <th className="px-2 py-1.5 text-right font-medium w-24">Rate</th>
                <th className="px-2 py-1.5 text-right font-medium w-24">Amount</th>
                <th className="px-1.5 py-1.5 w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => {
                const itemErr = math.itemErrors[idx];
                const isBad = Boolean(itemErr);
                return (
                  <tr key={idx} className={isBad ? 'bg-red-50/70' : ''}>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={item.description || ''}
                        onChange={(e) =>
                          updateItem(idx, { description: e.target.value })
                        }
                        className="w-full rounded border border-slate-200 px-2 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="any"
                        value={item.quantity ?? 0}
                        onChange={(e) =>
                          updateItem(idx, { quantity: Number(e.target.value) })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-right text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="text"
                        value={item.unit || ''}
                        onChange={(e) => updateItem(idx, { unit: e.target.value })}
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="any"
                        value={item.rate ?? 0}
                        onChange={(e) =>
                          updateItem(idx, { rate: Number(e.target.value) })
                        }
                        className="w-full rounded border border-slate-200 px-1.5 py-1 text-right text-xs focus:border-blue-500 focus:outline-none"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step="any"
                        value={item.amount ?? 0}
                        onChange={(e) =>
                          updateItem(idx, { amount: Number(e.target.value) })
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
                        onClick={() => removeItem(idx)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-slate-400">
                    No line items extracted. Click "Add Item" if needed.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            SubTotal
          </label>
          <input
            type="number"
            step="any"
            value={value.subtotal ?? 0}
            onChange={(e) => updateField('subtotal', Number(e.target.value))}
            className={`w-full rounded border px-2 py-1.5 text-right text-xs font-medium ${
              math.fieldErrors.subtotal
                ? 'border-red-500 bg-red-50 text-red-900'
                : 'border-slate-300 bg-white'
            }`}
            title={math.fieldErrors.subtotal}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Discount
          </label>
          <input
            type="number"
            step="any"
            value={value.discount ?? 0}
            onChange={(e) => updateField('discount', Number(e.target.value))}
            className="w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-right text-xs font-medium"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Taxable Amt
          </label>
          <input
            type="number"
            step="any"
            value={value.taxable_amount ?? 0}
            onChange={(e) =>
              updateField('taxable_amount', Number(e.target.value))
            }
            className={`w-full rounded border px-2 py-1.5 text-right text-xs font-medium ${
              math.fieldErrors.taxable_amount
                ? 'border-red-500 bg-red-50 text-red-900'
                : 'border-slate-300 bg-white'
            }`}
            title={math.fieldErrors.taxable_amount}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            VAT (13%)
          </label>
          <input
            type="number"
            step="any"
            value={value.vat_amount ?? 0}
            onChange={(e) => updateField('vat_amount', Number(e.target.value))}
            className={`w-full rounded border px-2 py-1.5 text-right text-xs font-medium ${
              math.fieldErrors.vat_amount
                ? 'border-red-500 bg-red-50 text-red-900'
                : 'border-slate-300 bg-white'
            }`}
            title={math.fieldErrors.vat_amount}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Grand Total
          </label>
          <input
            type="number"
            step="any"
            value={value.grand_total ?? 0}
            onChange={(e) => updateField('grand_total', Number(e.target.value))}
            className={`w-full rounded border px-2 py-1.5 text-right text-xs font-bold ${
              math.fieldErrors.grand_total
                ? 'border-red-500 bg-red-50 text-red-900'
                : 'border-slate-300 bg-white'
            }`}
            title={math.fieldErrors.grand_total}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Payment Mode
          </label>
          <input
            type="text"
            placeholder="Cash / Credit / Bank"
            value={value.payment_mode || ''}
            onChange={(e) => updateField('payment_mode', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Narration (for BUSY)
          </label>
          <input
            type="text"
            value={value.narration || ''}
            onChange={(e) => updateField('narration', e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
