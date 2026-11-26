import { z } from 'zod';

// -------------------------------------------------------------
// PRODUCT VALIDATORS
// -------------------------------------------------------------
export const productSchema = z.object({
  name: z.string().min(2, 'Product name must be at least 2 characters'),
  sku: z.string().min(2, 'SKU / Product code must be at least 2 characters').toUpperCase(),
  category: z.string().min(2, 'Category is required'),
  description: z.string().optional().nullable(),
  packSize: z.string().min(1, 'Pack size is required (e.g. 500g, 1kg)'),
  sellingPrice: z.coerce.number().positive('Selling price must be greater than 0'),
  gstRate: z.coerce.number().min(0, 'GST rate cannot be negative').max(100, 'GST rate cannot exceed 100%'),
  hsnCode: z.string().min(2, 'HSN code is required'),
  unit: z.string().min(1, 'Unit of measurement is required'),
  isActive: z.boolean().optional(),
});

export const updateProductSchema = productSchema.partial();

// -------------------------------------------------------------
// CUSTOMER VALIDATORS
// -------------------------------------------------------------
export const customerSchema = z.object({
  name: z.string().min(2, 'Customer name must be at least 2 characters'),
  code: z.string().min(2, 'Customer code must be at least 2 characters').toUpperCase(),
  customerType: z.enum(['Retailer', 'Distributor'], {
    errorMap: () => ({ message: 'Customer type must be Retailer or Distributor' }),
  }),
  phone: z.string().min(5, 'Phone number must be at least 5 digits'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')).nullable(),
  address: z.string().min(3, 'Address is required'),
  state: z.string().min(2, 'State is required'),
  stateCode: z.string().min(1, 'State code is required (e.g. 27 for MH, 29 for KA)'),
  gstin: z.string().optional().or(z.literal('')).nullable(),
  placeOfSupply: z.string().min(2, 'Place of supply is required'),
  isActive: z.boolean().optional(),
});

export const updateCustomerSchema = customerSchema.partial();

// -------------------------------------------------------------
// SUPPLIER VALIDATORS
// -------------------------------------------------------------
export const supplierSchema = z.object({
  name: z.string().min(2, 'Supplier name must be at least 2 characters'),
  code: z.string().min(2, 'Supplier code must be at least 2 characters').toUpperCase(),
  contactPerson: z.string().optional().nullable(),
  phone: z.string().min(5, 'Phone number must be at least 5 digits'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')).nullable(),
  address: z.string().min(3, 'Address is required'),
  gstin: z.string().optional().or(z.literal('')).nullable(),
  state: z.string().min(2, 'State is required'),
  isActive: z.boolean().optional(),
});

export const updateSupplierSchema = supplierSchema.partial();

// -------------------------------------------------------------
// RAW MATERIAL VALIDATORS
// -------------------------------------------------------------
export const rawMaterialSchema = z.object({
  name: z.string().min(2, 'Raw material name must be at least 2 characters'),
  code: z.string().min(2, 'Raw material code must be at least 2 characters').toUpperCase(),
  category: z.string().min(2, 'Category is required (e.g. Ingredients, Packaging)'),
  unit: z.string().min(1, 'Unit of measurement is required'),
  purchaseRate: z.coerce.number().positive('Purchase rate must be greater than 0'),
  reorderLevel: z.coerce.number().min(0, 'Reorder level cannot be negative'),
  currentStock: z.coerce.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

export const updateRawMaterialSchema = rawMaterialSchema.partial();

// -------------------------------------------------------------
// BOM VALIDATORS
// -------------------------------------------------------------
export const bomItemSchema = z.object({
  rawMaterialId: z.string().uuid('Valid raw material ID is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  unit: z.string().min(1, 'Unit is required'),
  isPackaging: z.boolean().default(false),
  scrapPercentage: z.coerce.number().min(0).max(100).default(0),
});

export const bomSchema = z.object({
  productId: z.string().uuid('Valid product ID is required'),
  batchSize: z.coerce.number().positive('Batch size must be greater than 0'),
  batchUnit: z.string().min(1, 'Batch unit is required'),
  expectedYield: z.coerce.number().positive('Expected yield must be greater than 0'),
  yieldUnit: z.string().min(1, 'Yield unit is required'),
  packagingNotes: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  items: z.array(bomItemSchema).min(1, 'At least one recipe raw material or packaging item is required'),
});

export const updateBomSchema = bomSchema.partial();

export type ProductInput = z.infer<typeof productSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type SupplierInput = z.infer<typeof supplierSchema>;
export type RawMaterialInput = z.infer<typeof rawMaterialSchema>;
export type BomInput = z.infer<typeof bomSchema>;
