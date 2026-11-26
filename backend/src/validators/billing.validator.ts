import { z } from 'zod';

export const createInvoiceFromOrderSchema = z.object({
  salesOrderId: z.string().uuid('Valid approved sales order ID is required'),
  invoiceDate: z.string().or(z.date()).optional(),
  sellerState: z.string().optional(),
  sellerStateCode: z.string().optional(),
  notes: z.string().max(1000).optional(),
});

export const cancelInvoiceCreditNoteSchema = z.object({
  reason: z.string().min(3, 'Credit note cancellation reason is required').max(500),
});

export const dispatchItemInputSchema = z.object({
  productId: z.string().uuid('Valid product ID is required'),
  quantity: z.number().positive('Dispatch quantity must be greater than zero'),
});

export const createDispatchSchema = z.object({
  salesOrderId: z.string().uuid().optional(),
  invoiceId: z.string().uuid().optional(),
  dispatchDate: z.string().or(z.date()).optional(),
  vehicleNumber: z.string().max(50).optional(),
  transporter: z.string().max(100).optional(),
  lrNumber: z.string().max(50).optional(),
  notes: z.string().max(500).optional(),
  items: z.array(dispatchItemInputSchema).min(1, 'At least one item must be dispatched'),
}).refine((data) => Boolean(data.salesOrderId || data.invoiceId), {
  message: 'Either salesOrderId or invoiceId is required for dispatch',
});

export const recordPaymentSchema = z.object({
  invoiceId: z.string().uuid('Valid invoice ID is required'),
  amount: z.number().positive('Payment amount must be greater than zero'),
  paymentDate: z.string().or(z.date()).optional(),
  paymentMode: z.enum(['CASH', 'UPI', 'NEFT_RTGS', 'CHEQUE', 'BANK_TRANSFER']),
  referenceNumber: z.string().max(100).optional(),
  notes: z.string().max(500).optional(),
});

export type CreateInvoiceFromOrderInput = z.input<typeof createInvoiceFromOrderSchema>;
export type CancelInvoiceCreditNoteInput = z.input<typeof cancelInvoiceCreditNoteSchema>;
export type CreateDispatchInput = z.input<typeof createDispatchSchema>;
export type RecordPaymentInput = z.input<typeof recordPaymentSchema>;
