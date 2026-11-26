import api from './api';
import { Invoice, Dispatch, Payment, PaymentMode } from '../types/billing';

export const billingService = {
  // Invoices
  listInvoices: async (params: {
    status?: string;
    paymentStatus?: string;
    financialYear?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{ data: Invoice[]; pagination: any }> => {
    const res = await api.get('/invoices', { params });
    return { data: res.data.data, pagination: res.data.pagination };
  },

  getInvoiceById: async (id: string): Promise<Invoice> => {
    const res = await api.get(`/invoices/${id}`);
    return res.data.data;
  },

  createInvoiceFromOrder: async (payload: {
    salesOrderId: string;
    invoiceDate?: string;
    sellerState?: string;
    sellerStateCode?: string;
    notes?: string;
  }): Promise<Invoice> => {
    const res = await api.post('/invoices', payload);
    return res.data.data;
  },

  cancelWithCreditNote: async (invoiceId: string, reason: string) => {
    const res = await api.post(`/invoices/${invoiceId}/credit-note`, { reason });
    return res.data.data;
  },

  downloadInvoicePdf: async (invoiceId: string, invoiceNumber: string) => {
    const res = await api.get(`/invoices/${invoiceId}/pdf`, { responseType: 'blob' });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${invoiceNumber.replace(/\//g, '-')}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // Dispatches
  listDispatches: async (params: { search?: string; page?: number; limit?: number } = {}): Promise<{
    data: Dispatch[];
    pagination: any;
  }> => {
    const res = await api.get('/dispatches', { params });
    return { data: res.data.data, pagination: res.data.pagination };
  },

  createDispatch: async (payload: {
    salesOrderId?: string;
    invoiceId?: string;
    dispatchDate?: string;
    vehicleNumber?: string;
    transporter?: string;
    lrNumber?: string;
    notes?: string;
    items: { productId: string; quantity: number }[];
  }): Promise<Dispatch> => {
    const res = await api.post('/dispatches', payload);
    return res.data.data;
  },

  // Payments
  listPayments: async (params: {
    invoiceId?: string;
    paymentMode?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{ data: Payment[]; pagination: any }> => {
    const res = await api.get('/payments', { params });
    return { data: res.data.data, pagination: res.data.pagination };
  },

  recordPayment: async (payload: {
    invoiceId: string;
    amount: number;
    paymentDate?: string;
    paymentMode: PaymentMode;
    referenceNumber?: string;
    notes?: string;
  }): Promise<{ payment: Payment; invoice: Invoice }> => {
    const res = await api.post('/payments', payload);
    return res.data.data;
  },
};
