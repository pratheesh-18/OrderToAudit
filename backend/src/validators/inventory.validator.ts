import { z } from 'zod';

export const createOpeningStockSchema = z.object({
  itemType: z.enum(['RAW_MATERIAL', 'PRODUCT'], {
    required_error: 'Item type must be either RAW_MATERIAL or PRODUCT',
  }),
  itemId: z.string().uuid('Invalid item ID format'),
  quantity: z.number().positive('Quantity must be greater than zero'),
  unit: z.string().min(1, 'Unit of measurement is required'),
  unitRate: z.number().nonnegative('Unit rate must be non-negative').optional(),
  referenceDocument: z.string().optional().default('OPENING-STOCK-BAL'),
  description: z.string().optional().default('Initial stock balance intake'),
});

export const createStockAdjustmentSchema = z.object({
  itemType: z.enum(['RAW_MATERIAL', 'PRODUCT'], {
    required_error: 'Item type must be either RAW_MATERIAL or PRODUCT',
  }),
  itemId: z.string().uuid('Invalid item ID format'),
  adjustmentType: z.enum(['INCREASE', 'DECREASE'], {
    required_error: 'Adjustment type must be INCREASE or DECREASE',
  }),
  quantity: z.number().positive('Adjustment quantity must be greater than zero'),
  unit: z.string().min(1, 'Unit of measurement is required'),
  reason: z.string().min(3, 'Adjustment reason/audit justification is required'),
  referenceDocument: z.string().optional().default('STOCK-ADJUSTMENT'),
  batchNumber: z.string().optional(),
  allowNegative: z.boolean().optional().default(false),
});

export const purchaseItemSchema = z.object({
  rawMaterialId: z.string().uuid('Invalid raw material ID'),
  quantity: z.number().positive('Quantity must be greater than zero'),
  unit: z.string().min(1, 'Unit is required'),
  unitPrice: z.number().nonnegative('Unit price must be non-negative'),
  taxRate: z.number().nonnegative('Tax rate % must be non-negative').default(5.0),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().uuid('Valid supplier selection is required'),
  supplierInvoiceNo: z.string().optional(),
  orderDate: z.string().or(z.date()).optional(),
  deliveryDate: z.string().or(z.date()).optional(),
  notes: z.string().optional(),
  items: z.array(purchaseItemSchema).min(1, 'At least one item must be added to the purchase order'),
});

export const updatePurchaseOrderSchema = z.object({
  supplierId: z.string().uuid().optional(),
  supplierInvoiceNo: z.string().optional(),
  deliveryDate: z.string().or(z.date()).optional(),
  notes: z.string().optional(),
  status: z.enum(['DRAFT', 'ORDERED', 'RECEIVED', 'CANCELLED']).optional(),
  items: z.array(purchaseItemSchema).min(1).optional(),
});

export const inventoryFilterSchema = z.object({
  itemType: z.enum(['RAW_MATERIAL', 'PRODUCT']).optional(),
  itemId: z.string().uuid().optional(),
  movementType: z.string().optional(),
  category: z.string().optional(),
  search: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

export type CreateOpeningStockInput = z.input<typeof createOpeningStockSchema>;
export type CreateStockAdjustmentInput = z.input<typeof createStockAdjustmentSchema>;
export type PurchaseItemInput = z.input<typeof purchaseItemSchema>;
export type CreatePurchaseOrderInput = z.input<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.input<typeof updatePurchaseOrderSchema>;
export type InventoryFilterInput = z.input<typeof inventoryFilterSchema>;
