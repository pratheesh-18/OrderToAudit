import { z } from 'zod';

export const salesOrderItemInputSchema = z.object({
  productId: z.string().uuid('Valid product ID is required'),
  quantity: z.number().positive('Quantity must be greater than zero'),
});

export const createSalesOrderSchema = z.object({
  customerId: z.string().uuid('Valid customer selection is required'),
  clientRequestId: z.string().min(4).max(128).optional(),
  expectedDeliveryDate: z.string().or(z.date()).optional(),
  notes: z.string().max(1000).optional(),
  items: z
    .array(salesOrderItemInputSchema)
    .min(1, 'At least one product item must be included in the order'),
});

export const updateSalesOrderSchema = z.object({
  expectedDeliveryDate: z.string().or(z.date()).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  items: z
    .array(salesOrderItemInputSchema)
    .min(1, 'Order must contain at least one item')
    .optional(),
});

export const rejectSalesOrderSchema = z.object({
  reason: z.string().min(3, 'Rejection reason is required (minimum 3 characters)').max(500),
});

export const setCustomerPriceSchema = z.object({
  customerId: z.string().uuid('Valid customer ID is required'),
  productId: z.string().uuid('Valid product ID is required'),
  customPrice: z.number().positive('Custom price must be positive'),
  isActive: z.boolean().optional().default(true),
});

export const salesOrderFilterSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'INVOICED', 'DISPATCHED', 'CANCELLED']).optional(),
  customerId: z.string().uuid().optional(),
  salesmanId: z.string().uuid().optional(),
  search: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

export type CreateSalesOrderInput = z.input<typeof createSalesOrderSchema>;
export type UpdateSalesOrderInput = z.input<typeof updateSalesOrderSchema>;
export type RejectSalesOrderInput = z.input<typeof rejectSalesOrderSchema>;
export type SetCustomerPriceInput = z.input<typeof setCustomerPriceSchema>;
export type SalesOrderFilterInput = z.infer<typeof salesOrderFilterSchema>;
