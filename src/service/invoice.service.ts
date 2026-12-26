import axios from "axios";

const getBackendURI = () =>
  import.meta.env.VITE_BACKEND_URI || "http://localhost:7777";

axios.defaults.withCredentials = true;

export interface InvoiceLineItem {
  id?: string;
  description: string;
  quantity: number;
  rate: number;
  amount?: number;
}

export interface PaymentReceipt {
  id: string;
  amount: number;
  paymentDate: string;
  method: "bank" | "cheque" | "esewa" | "khalti" | "cash";
  referenceNo?: string | null;
  notes?: string | null;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  customerName?: string | null;
  projectName?: string | null;
  fiscalYear?: string | null;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  discount: number;
  vatRate: number;
  vatAmount: number;
  grandTotal: number;
  paidAmount: number;
  balanceDue: number;
  status: "draft" | "issued" | "partial" | "paid" | "overdue" | "cancelled";
  lineItems: InvoiceLineItem[];
  payments: PaymentReceipt[];
  createdAt: string;
}

export interface InvoiceSummary {
  invoiceCount: number;
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  overdueCount: number;
  aging: {
    current: number;
    days0To30: number;
    days31To60: number;
    days61To90: number;
    days90Plus: number;
  };
}

export const invoiceService = {
  async list(params?: { status?: string; customerId?: string }): Promise<InvoiceRecord[]> {
    const { data } = await axios.get(`${getBackendURI()}/billing/invoices`, { params });
    return data;
  },
  async summary(): Promise<InvoiceSummary> {
    const { data } = await axios.get(`${getBackendURI()}/billing/invoices/summary`);
    return data;
  },
  async create(payload: {
    customerName?: string;
    projectName?: string;
    issueDate: string;
    dueDate: string;
    discount?: number;
    vatRate?: number;
    status?: "draft" | "issued";
    notes?: string;
    lineItems: Array<{ description: string; quantity: number; rate: number }>;
  }) {
    const { data } = await axios.post(`${getBackendURI()}/billing/invoices`, payload);
    return data;
  },
  async recordPayment(
    invoiceId: string,
    payload: {
      amount: number;
      paymentDate: string;
      method: "bank" | "cheque" | "esewa" | "khalti" | "cash";
      referenceNo?: string;
      notes?: string;
    }
  ) {
    const { data } = await axios.post(
      `${getBackendURI()}/billing/invoices/${invoiceId}/payments`,
      payload
    );
    return data;
  },
  async updateStatus(invoiceId: string, status: "draft" | "issued" | "cancelled") {
    const { data } = await axios.patch(
      `${getBackendURI()}/billing/invoices/${invoiceId}/status`,
      { status }
    );
    return data;
  },
  async remove(invoiceId: string) {
    const { data } = await axios.delete(`${getBackendURI()}/billing/invoices/${invoiceId}`);
    return data;
  },
};
