import { Product, Bom, RawMaterial } from './masterData';

export type ProductionStatus = 'DRAFT' | 'COMPLETED' | 'CANCELLED';

export interface ProductionMaterial {
  id: string;
  productionRunId: string;
  rawMaterialId: string;
  rawMaterial?: RawMaterial;
  isPackaging: boolean;
  plannedQuantity: number | string;
  actualQuantity: number | string;
  damagedQuantity: number | string;
  scrapQuantity: number | string;
  totalConsumed: number | string;
  unit: string;
  varianceQuantity: number | string;
  variancePercentage: number | string;
  status: 'NORMAL' | 'WARNING';
  notes?: string | null;
}

export interface ProductionRun {
  id: string;
  runNumber: string;
  productId: string;
  product?: Product;
  bomId: string;
  bom?: Bom;
  batchMultiplier: number | string;
  batchQuantity: number | string;
  batchUnit: string;
  expectedOutput: number | string;
  actualGoodOutput: number | string;
  outputUnit: string;
  yieldVariancePercentage: number | string;
  yieldStatus: 'NORMAL' | 'WARNING';
  status: ProductionStatus;
  isPostedToInventory: boolean;
  productionDate: string;
  supervisorId?: string | null;
  supervisor?: {
    id: string;
    name: string;
    role: string;
  } | null;
  notes?: string | null;
  materials: ProductionMaterial[];
  createdAt: string;
  updatedAt: string;
}

export interface BomRequirementMaterial {
  rawMaterialId: string;
  rawMaterial: RawMaterial;
  isPackaging: boolean;
  unit: string;
  bomQuantity: number;
  batchMultiplier: number;
  plannedQuantity: number;
  currentStock: number;
}

export interface BomRequirementsResponse {
  bom: Bom;
  batchMultiplier: number;
  batchSize: number;
  batchUnit: string;
  expectedOutput: number;
  outputUnit: string;
  packagingNotes?: string | null;
  materials: BomRequirementMaterial[];
}

export interface CreateProductionRunDTO {
  productId: string;
  bomId: string;
  batchMultiplier: number;
  batchQuantity: number;
  batchUnit: string;
  actualGoodOutput: number;
  outputUnit: string;
  tolerancePercentage?: number;
  productionDate?: string;
  notes?: string;
  materials: {
    rawMaterialId: string;
    actualQuantity: number;
    damagedQuantity?: number;
    scrapQuantity?: number;
    unit: string;
    notes?: string;
  }[];
}
