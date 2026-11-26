import { z } from 'zod';

export const productionMaterialInputSchema = z.object({
  rawMaterialId: z.string().uuid('Invalid raw material ID'),
  actualQuantity: z.number().nonnegative('Actual quantity must be non-negative'),
  damagedQuantity: z.number().nonnegative('Damaged quantity must be non-negative').optional().default(0),
  scrapQuantity: z.number().nonnegative('Scrap quantity must be non-negative').optional().default(0),
  unit: z.string().min(1, 'Unit is required'),
  notes: z.string().optional(),
});

export const createProductionRunSchema = z.object({
  productId: z.string().uuid('Valid product selection is required'),
  bomId: z.string().uuid('Valid BOM version selection is required'),
  batchMultiplier: z.number().positive('Batch multiplier must be greater than zero').optional().default(1),
  batchQuantity: z.number().positive('Batch quantity must be greater than zero'),
  batchUnit: z.string().min(1, 'Batch unit is required').default('BATCH'),
  actualGoodOutput: z.number().nonnegative('Actual good output must be non-negative'),
  outputUnit: z.string().min(1, 'Output unit is required'),
  tolerancePercentage: z.number().nonnegative().optional().default(3.0),
  productionDate: z.string().or(z.date()).optional(),
  notes: z.string().optional(),
  labourCost: z.number().nonnegative('Labour cost must be non-negative').optional().default(0),
  gasPowerCost: z.number().nonnegative('Gas & power cost must be non-negative').optional().default(0),
  otherOverheadCost: z.number().nonnegative('Other overhead cost must be non-negative').optional().default(0),
  materials: z.array(productionMaterialInputSchema).min(1, 'Production run must specify materials consumed'),
});

export const productionFilterSchema = z.object({
  productId: z.string().uuid().optional(),
  yieldStatus: z.enum(['NORMAL', 'WARNING']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

export type ProductionMaterialInput = z.input<typeof productionMaterialInputSchema>;
export type CreateProductionRunInput = z.input<typeof createProductionRunSchema>;
export type ProductionFilterInput = z.infer<typeof productionFilterSchema>;
