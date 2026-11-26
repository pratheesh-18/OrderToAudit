export type MovementType =
  | 'OPENING_STOCK'
  | 'PURCHASE_RECEIPT'
  | 'PRODUCTION_ISSUE'
  | 'PRODUCTION_RECEIPT'
  | 'SALES_DISPATCH'
  | 'SALES_RETURN'
  | 'PURCHASE_RETURN'
  | 'STOCK_ADJUSTMENT';

export type PurchaseStatus = 'DRAFT' | 'ORDERED' | 'RECEIVED' | 'CANCELLED';

export interface StockSummaryItem {
  id: string;
  itemType: 'RAW_MATERIAL' | 'PRODUCT';
  name: string;
  code: string;
  category: string;
  unit: string;
  currentStock: number;
  reorderLevel: number;
  unitRate: number;
  stockValuation: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
  status: 'OUT_OF_STOCK' | 'LOW_STOCK' | 'NORMAL';
}

export interface StockMetrics {
  rawMaterialValuation: number;
  packagingValuation: number;
  finishedGoodsValuation: number;
  totalValuation: number;
  totalItems: number;
  lowStockCount: number;
}

export interface StockSummaryResponse {
  items: StockSummaryItem[];
  metrics: StockMetrics;
}

export interface InventoryMovement {
  id: string;
  itemType: string;
  rawMaterialId?: string | null;
  productId?: string | null;
  itemName: string;
  itemCode: string;
  itemCategory: string;
  movementType: MovementType;
  quantityIn: number | string;
  quantityOut: number | string;
  balanceAfter: number | string;
  unit: string;
  referenceDocument: string;
  referenceType?: string | null;
  referenceId?: string | null;
  transactionDate: string;
  userId?: string | null;
  user?: {
    id: string;
    name: string;
    role: string;
  } | null;
  description?: string | null;
  batchNumber?: string | null;
  createdAt: string;
}

export interface PurchaseItem {
  id?: string;
  rawMaterialId: string;
  rawMaterial?: {
    id: string;
    name: string;
    code: string;
    unit: string;
    category: string;
  };
  quantity: number;
  unit: string;
  unitPrice: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplier?: {
    id: string;
    name: string;
    code: string;
    gstin?: string | null;
    state: string;
  };
  supplierInvoiceNo?: string | null;
  orderDate: string;
  deliveryDate?: string | null;
  status: PurchaseStatus;
  subtotal: number | string;
  taxTotal: number | string;
  totalAmount: number | string;
  notes?: string | null;
  isPostedToInventory: boolean;
  postedAt?: string | null;
  createdById?: string | null;
  createdBy?: {
    id: string;
    name: string;
    role: string;
  } | null;
  items: PurchaseItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateOpeningStockDTO {
  itemType: 'RAW_MATERIAL' | 'PRODUCT';
  itemId: string;
  quantity: number;
  unit: string;
  unitRate?: number;
  referenceDocument?: string;
  description?: string;
}

export interface CreateStockAdjustmentDTO {
  itemType: 'RAW_MATERIAL' | 'PRODUCT';
  itemId: string;
  adjustmentType: 'INCREASE' | 'DECREASE';
  quantity: number;
  unit: string;
  reason: string;
  referenceDocument?: string;
  batchNumber?: string;
  allowNegative?: boolean;
}

export interface CreatePurchaseOrderDTO {
  supplierId: string;
  supplierInvoiceNo?: string;
  orderDate?: string;
  deliveryDate?: string;
  notes?: string;
  items: {
    rawMaterialId: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    taxRate: number;
  }[];
}

export interface InventoryLedgerQueryFilters {
  itemType?: 'RAW_MATERIAL' | 'PRODUCT';
  itemId?: string;
  movementType?: string;
  category?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}
