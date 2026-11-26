import { Customer, Product } from './masterData';
import { SalesOrder } from './salesOrder';

export type InvoiceStatus = 'POSTED' | 'CANCELLED_BY_CREDIT_NOTE';
export type PaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';
export type PaymentMode = 'CASH' | 'UPI' | 'NEFT_RTGS' | 'CHEQUE' | 'BANK_TRANSFER';

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  productId: string;
  product?: Product;
  productName: string;
  sku: string;
  hsnCode: string;
  quantity: number | string;
  dispatchedQuantity: number | string;
  unit: string;
  rate: number | string;
  taxableValue: number | string;
  gstRate: number | string;
  cgstRate: number | string;
  cgstAmount: number | string;
  sgstRate: number | string;
  sgstAmount: number | string;
  igstRate: number | string;
  igstAmount: number | string;
  lineTotal: number | string;
}

export interface CreditNote {
  id: string;
  creditNoteNumber: string;
  financialYear: string;
  invoiceId: string;
  reason: string;
  creditAmount: number | string;
  issuedBy?: { id: string; name: string; role: string } | null;
  issuedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  financialYear: string;
  invoiceDate: string;
  salesOrderId?: string | null;
  salesOrder?: SalesOrder | null;
  customerId: string;
  customer?: Customer;
  sellerName: string;
  sellerAddress: string;
  sellerState: string;
  sellerStateCode: string;
  sellerGstin: string;
  customerName: string;
  customerAddress: string;
  customerState: string;
  customerStateCode: string;
  customerGstin?: string | null;
  placeOfSupply: string;
  isInterstate: boolean;
  taxableTotal: number | string;
  cgstTotal: number | string;
  sgstTotal: number | string;
  igstTotal: number | string;
  taxTotal: number | string;
  grandTotal: number | string;
  paidAmount: number | string;
  outstandingAmount: number | string;
  status: InvoiceStatus;
  paymentStatus: PaymentStatus;
  notes?: string | null;
  items: InvoiceItem[];
  creditNote?: CreditNote | null;
  payments?: Payment[];
  dispatches?: Dispatch[];
  createdAt: string;
}

export interface DispatchItem {
  id: string;
  dispatchId: string;
  productId: string;
  product?: Product;
  quantity: number | string;
  unit: string;
}

export interface Dispatch {
  id: string;
  dispatchNumber: string;
  salesOrderId?: string | null;
  salesOrder?: { id: string; orderNumber: string; customer?: { name: string } } | null;
  invoiceId?: string | null;
  invoice?: { id: string; invoiceNumber: string; customerName: string } | null;
  dispatchDate: string;
  vehicleNumber?: string | null;
  transporter?: string | null;
  lrNumber?: string | null;
  notes?: string | null;
  dispatchedBy?: { id: string; name: string } | null;
  items: DispatchItem[];
}

export interface Payment {
  id: string;
  paymentNumber: string;
  invoiceId: string;
  invoice?: {
    id: string;
    invoiceNumber: string;
    grandTotal: number | string;
    outstandingAmount: number | string;
    paymentStatus: PaymentStatus;
  };
  customerId: string;
  customer?: { id: string; name: string; code: string };
  amount: number | string;
  paymentDate: string;
  paymentMode: PaymentMode;
  referenceNumber?: string | null;
  notes?: string | null;
  recordedBy?: { id: string; name: string } | null;
}
