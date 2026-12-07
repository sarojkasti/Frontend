import * as XLSX from 'xlsx';
import {
  OcrBankStatementData,
  OcrBatch,
  OcrInvoiceData
} from '@/types/ocr';

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Exports all VERIFIED documents in a batch into a BUSY Accounting Software
 * compatible Excel (.xlsx) workbook with separate sheets for Purchase Vouchers,
 * Sales Vouchers, and Bank Transactions.
 */
export function exportBatchToBusyExcel(batch: OcrBatch): {
  exportedCount: number;
  filename: string;
} {
  const docs = (batch.documents || []).filter((d) => d.status === 'VERIFIED');
  const purchaseRows: Record<string, any>[] = [];
  const salesRows: Record<string, any>[] = [];
  const bankRows: Record<string, any>[] = [];

  for (const doc of docs) {
    const data = doc.verifiedJson || doc.extractedJson;
    if (!data) continue;

    if (doc.docType === 'PURCHASE_INVOICE' || doc.docType === 'SALES_INVOICE') {
      const inv = data as OcrInvoiceData;
      const isPurchase = doc.docType === 'PURCHASE_INVOICE';
      const targetRows = isPurchase ? purchaseRows : salesRows;
      const partyName = isPurchase ? inv.seller_name : inv.buyer_name;
      const partyPan = isPurchase ? inv.seller_pan : inv.buyer_pan;
      const vchType = num(inv.vat_amount) > 0 ? 'Local-VAT-13%' : 'Tax-Exempt';
      const items = Array.isArray(inv.items) ? inv.items : [];

      if (items.length === 0) {
        targetRows.push({
          'Voucher Date (BS)': inv.date_bs || '',
          'Voucher Date (AD)': inv.date_ad || '',
          'Vch/Bill No': inv.invoice_no || '',
          'Party Name': partyName || '',
          'Party PAN/VAT': partyPan || '',
          'Tax Category': vchType,
          'Item Name': inv.narration || 'Goods / Services',
          'HS Code': '',
          Qty: 1,
          Unit: 'Nos',
          Price: num(inv.subtotal),
          Amount: num(inv.subtotal),
          Discount: num(inv.discount),
          'Taxable Amount': num(inv.taxable_amount),
          'VAT (13%)': num(inv.vat_amount),
          'Grand Total': num(inv.grand_total),
          'Payment Mode': inv.payment_mode || 'Credit',
          Narration: inv.narration || `Page ${doc.pageNumber}`
        });
      } else {
        items.forEach((item, idx) => {
          const isFirst = idx === 0;
          targetRows.push({
            'Voucher Date (BS)': inv.date_bs || '',
            'Voucher Date (AD)': inv.date_ad || '',
            'Vch/Bill No': inv.invoice_no || '',
            'Party Name': partyName || '',
            'Party PAN/VAT': partyPan || '',
            'Tax Category': vchType,
            'Item Name': item.description || '',
            'HS Code': item.hs_code || '',
            Qty: num(item.quantity),
            Unit: item.unit || 'Nos',
            Price: num(item.rate),
            Amount: num(item.amount),
            Discount: isFirst ? num(inv.discount) : 0,
            'Taxable Amount': isFirst ? num(inv.taxable_amount) : 0,
            'VAT (13%)': isFirst ? num(inv.vat_amount) : 0,
            'Grand Total': isFirst ? num(inv.grand_total) : 0,
            'Payment Mode': inv.payment_mode || 'Credit',
            Narration: inv.narration || `Page ${doc.pageNumber}`
          });
        });
      }
    } else if (doc.docType === 'BANK_STATEMENT') {
      const stmt = data as OcrBankStatementData;
      const txs = Array.isArray(stmt.transactions) ? stmt.transactions : [];
      txs.forEach((tx) => {
        bankRows.push({
          'Date (BS)': tx.date_bs || '',
          'Date (AD)': tx.date_ad || '',
          'Bank Name': stmt.bank_name || '',
          'Account Number': stmt.account_number || '',
          'Cheque / Ref No': tx.cheque_ref_no || '',
          Particulars: tx.particulars || '',
          'Debit (Withdrawal)': num(tx.debit),
          'Credit (Deposit)': num(tx.credit),
          'Running Balance': num(tx.balance)
        });
      });
    }
  }

  const wb = XLSX.utils.book_new();

  if (purchaseRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(purchaseRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Purchase Vouchers');
  }
  if (salesRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(salesRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Sales Vouchers');
  }
  if (bankRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(bankRows);
    XLSX.utils.book_append_sheet(wb, ws, 'Bank Transactions');
  }

  if (wb.SheetNames.length === 0) {
    const ws = XLSX.utils.json_to_sheet([
      { Notice: 'No VERIFIED documents available in this batch.' }
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Summary');
  }

  const safeCompany = (batch.companyName || 'Artha_Client')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `${safeCompany}_BUSY_Import_${dateTag}.xlsx`;

  XLSX.writeFile(wb, filename);
  return { exportedCount: docs.length, filename };
}
