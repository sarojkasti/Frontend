export type OcrBatchStatus =
  | 'QUEUED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'PARTIAL_FAILURE';

export type OcrDocType =
  | 'PURCHASE_INVOICE'
  | 'SALES_INVOICE'
  | 'BANK_STATEMENT'
  | 'UNKNOWN';

export type OcrDocStatus =
  | 'QUEUED'
  | 'PROCESSING'
  | 'NEEDS_REVIEW'
  | 'VERIFIED'
  | 'FAILED';

export interface OcrInvoiceItem {
  sn?: number;
  description: string;
  hs_code?: string;
  quantity: number;
  unit?: string;
  rate: number;
  amount: number;
}

export interface OcrInvoiceData {
  invoice_no?: string;
  date_bs?: string;
  date_ad?: string;
  seller_name?: string;
  seller_pan?: string;
  seller_address?: string;
  buyer_name?: string;
  buyer_pan?: string;
  buyer_address?: string;
  payment_mode?: string;
  items: OcrInvoiceItem[];
  subtotal: number;
  discount: number;
  taxable_amount: number;
  vat_amount: number;
  grand_total: number;
  narration?: string;
}

export interface OcrBankTransaction {
  date_bs?: string;
  date_ad?: string;
  particulars: string;
  cheque_ref_no?: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface OcrBankStatementData {
  bank_name?: string;
  account_number?: string;
  account_holder?: string;
  statement_from?: string;
  statement_to?: string;
  opening_balance?: number;
  closing_balance?: number;
  transactions: OcrBankTransaction[];
}

export interface OcrUserSummary {
  id: string;
  name: string;
  avatar?: string | null;
}

export interface OcrDocument {
  id: string;
  batchId: string;
  pageNumber: number;
  originalFilename: string;
  imageUrl: string;
  docType: OcrDocType;
  status: OcrDocStatus;
  extractedJson?: Record<string, any> | null;
  verifiedJson?: Record<string, any> | null;
  mathValid: boolean;
  confidenceNotes?: string | null;
  errorMessage?: string | null;
  processedByKeyId?: string | null;
  modelUsed?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  verifiedByUser?: OcrUserSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface OcrBatchCounts {
  total: number;
  queued: number;
  processing: number;
  needsReview: number;
  verified: number;
  failed: number;
}

export interface OcrBatch {
  id: string;
  customerId?: string | null;
  customerName?: string | null;
  title?: string | null;
  companyName: string;
  panVatNo: string;
  status: OcrBatchStatus;
  createdBy?: string | null;
  createdByUser?: OcrUserSummary | null;
  createdAt: string;
  updatedAt: string;
  counts?: OcrBatchCounts;
  documents?: OcrDocument[];
}

export interface OcrModelQuotaStatus {
  id: string;
  label: string;
  rpmLimit: number;
  rpdLimit: number;
  usedToday: number;
  remainingToday: number;
  rpdExhausted: boolean;
  rpmCooldownUntil: string | null;
}

export interface OcrApiKey {
  id: string;
  label: string;
  ownerEmail?: string | null;
  maskedKey: string;
  isActive: boolean;
  rpmCooldownUntil?: string | null;
  rpdExhaustedDate?: string | null;
  totalRequests: number;
  lastError?: string | null;
  modelQuotas?: OcrModelQuotaStatus[];
  createdAt: string;
  updatedAt: string;
}
