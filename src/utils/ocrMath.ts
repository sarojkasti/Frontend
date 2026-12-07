import {
  OcrBankStatementData,
  OcrInvoiceData
} from '@/types/ocr';

export const MATH_TOLERANCE = 0.5;

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v: unknown): number => {
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : 0;
};

export function isValidPan(pan?: string | null): boolean {
  if (!pan) return false;
  return /^\d{9}$/.test(pan.replace(/[\s-]/g, ''));
}

export interface InvoiceMathResult {
  isValid: boolean;
  itemErrors: Record<number, string>;
  fieldErrors: Record<string, string>;
  panWarnings: {
    seller?: string;
    buyer?: string;
  };
}

export function validateInvoiceMath(inv: OcrInvoiceData): InvoiceMathResult {
  const itemErrors: Record<number, string> = {};
  const fieldErrors: Record<string, string> = {};
  const panWarnings: { seller?: string; buyer?: string } = {};

  const items = Array.isArray(inv.items) ? inv.items : [];
  let itemsSum = 0;

  items.forEach((item, idx) => {
    const qty = num(item.quantity);
    const rate = num(item.rate);
    const amount = num(item.amount);
    const expected = round2(qty * rate);
    itemsSum += amount;

    if (Math.abs(expected - amount) > MATH_TOLERANCE) {
      itemErrors[idx] = `Expected ${expected.toFixed(2)} (${qty} × ${rate})`;
    }
  });

  const subtotal = num(inv.subtotal);
  const discount = num(inv.discount);
  const taxable = num(inv.taxable_amount);
  const vat = num(inv.vat_amount);
  const grandTotal = num(inv.grand_total);

  if (items.length > 0 && Math.abs(itemsSum - subtotal) > MATH_TOLERANCE) {
    fieldErrors.subtotal = `Line items sum to ${round2(itemsSum).toFixed(2)} (diff ${round2(subtotal - itemsSum).toFixed(2)})`;
  }

  const expectedTaxable = round2(subtotal - discount);
  if (Math.abs(expectedTaxable - taxable) > MATH_TOLERANCE) {
    fieldErrors.taxable_amount = `Expected ${expectedTaxable.toFixed(2)} (Subtotal - Discount)`;
  }

  const expectedVat = round2(taxable * 0.13);
  if (vat > 0 && Math.abs(expectedVat - vat) > MATH_TOLERANCE) {
    fieldErrors.vat_amount = `13% of ${taxable.toFixed(2)} is ${expectedVat.toFixed(2)}`;
  }

  const expectedGrandTotal = round2(taxable + vat);
  if (Math.abs(expectedGrandTotal - grandTotal) > MATH_TOLERANCE) {
    fieldErrors.grand_total = `Expected ${expectedGrandTotal.toFixed(2)} (Taxable + VAT)`;
  }

  if (inv.seller_pan && !isValidPan(inv.seller_pan)) {
    panWarnings.seller = 'Seller PAN/VAT must be 9 digits';
  }
  if (inv.buyer_pan && !isValidPan(inv.buyer_pan)) {
    panWarnings.buyer = 'Buyer PAN/VAT must be 9 digits';
  }

  const isValid =
    Object.keys(itemErrors).length === 0 &&
    Object.keys(fieldErrors).length === 0 &&
    !panWarnings.seller &&
    !panWarnings.buyer;

  return { isValid, itemErrors, fieldErrors, panWarnings };
}

export function recalculateInvoice(inv: OcrInvoiceData): OcrInvoiceData {
  const items = (inv.items || []).map((item, idx) => {
    const qty = num(item.quantity);
    const rate = num(item.rate);
    return {
      ...item,
      sn: item.sn || idx + 1,
      quantity: qty,
      rate,
      amount: round2(qty * rate)
    };
  });

  const subtotal =
    items.length > 0
      ? round2(items.reduce((sum, item) => sum + num(item.amount), 0))
      : num(inv.subtotal);
  const discount = num(inv.discount);
  const taxable_amount = round2(Math.max(0, subtotal - discount));
  const applyVat = num(inv.vat_amount) > 0;
  const vat_amount = applyVat ? round2(taxable_amount * 0.13) : 0;
  const grand_total = round2(taxable_amount + vat_amount);

  return {
    ...inv,
    items,
    subtotal,
    discount,
    taxable_amount,
    vat_amount,
    grand_total
  };
}

export interface BankMathResult {
  isValid: boolean;
  rowErrors: Record<number, { expected: number; actual: number; diff: number }>;
}

export function validateBankStatementMath(
  stmt: OcrBankStatementData
): BankMathResult {
  const rowErrors: Record<
    number,
    { expected: number; actual: number; diff: number }
  > = {};

  const txs = Array.isArray(stmt.transactions) ? stmt.transactions : [];
  if (txs.length === 0) {
    return { isValid: false, rowErrors };
  }

  let prevBalance: number | null =
    stmt.opening_balance !== undefined && stmt.opening_balance !== null
      ? num(stmt.opening_balance)
      : null;

  txs.forEach((row, idx) => {
    const debit = num(row.debit);
    const credit = num(row.credit);
    const actual = num(row.balance);

    if (prevBalance !== null) {
      const expected = round2(prevBalance + credit - debit);
      const diff = round2(actual - expected);
      if (Math.abs(diff) > MATH_TOLERANCE) {
        rowErrors[idx] = { expected, actual, diff };
      }
    }

    prevBalance = actual;
  });

  return {
    isValid: Object.keys(rowErrors).length === 0,
    rowErrors
  };
}

export function recalculateBankBalances(
  stmt: OcrBankStatementData
): OcrBankStatementData {
  const txs = Array.isArray(stmt.transactions) ? stmt.transactions : [];
  let running = num(stmt.opening_balance);

  const updated = txs.map((row, idx) => {
    const debit = num(row.debit);
    const credit = num(row.credit);
    if (idx === 0 && (stmt.opening_balance === undefined || stmt.opening_balance === null)) {
      running = num(row.balance);
      return { ...row, debit, credit, balance: running };
    }
    running = round2(running + credit - debit);
    return { ...row, debit, credit, balance: running };
  });

  return {
    ...stmt,
    transactions: updated,
    closing_balance: updated.length > 0 ? updated[updated.length - 1].balance : stmt.closing_balance
  };
}
