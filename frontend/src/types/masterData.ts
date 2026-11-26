// Master Data Interfaces for Order-to-Audit Management System

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  description?: string | null;
  packSize: string;
  sellingPrice: number | string;
  gstRate: number | string;
  hsnCode: string;
  unit: string;
  currentStock?: number | string;
  reorderLevel?: number | string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  boms?: {
    id: string;
    version: number;
    batchSize: number | string;
    batchUnit: string;
    expectedYield: number | string;
    yieldUnit: string;
  }[];
}

export interface CreateProductData {
  name: string;
  sku: string;
  category: string;
  description?: string;
  packSize: string;
  sellingPrice: number;
  gstRate: number;
  hsnCode: string;
  unit: string;
  isActive?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  code: string;
  customerType: 'Retailer' | 'Distributor';
  phone: string;
  email?: string | null;
  address: string;
  state: string;
  stateCode: string;
  gstin?: string | null;
  placeOfSupply: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerData {
  name: string;
  code: string;
  customerType: 'Retailer' | 'Distributor';
  phone: string;
  email?: string;
  address: string;
  state: string;
  stateCode: string;
  gstin?: string;
  placeOfSupply: string;
  isActive?: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  code: string;
  contactPerson?: string | null;
  phone: string;
  email?: string | null;
  address: string;
  gstin?: string | null;
  state: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSupplierData {
  name: string;
  code: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address: string;
  gstin?: string;
  state: string;
  isActive?: boolean;
}

export interface RawMaterial {
  id: string;
  name: string;
  code: string;
  category: string;
  unit: string;
  purchaseRate: number | string;
  reorderLevel: number | string;
  currentStock: number | string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRawMaterialData {
  name: string;
  code: string;
  category: string;
  unit: string;
  purchaseRate: number;
  reorderLevel: number;
  currentStock?: number;
  isActive?: boolean;
}

export interface BomItem {
  id?: string;
  rawMaterialId: string;
  rawMaterial?: {
    id: string;
    name: string;
    code: string;
    category: string;
    unit: string;
    purchaseRate: number | string;
  };
  quantity: number | string;
  unit: string;
  isPackaging: boolean;
  scrapPercentage: number | string;
}

export interface Bom {
  id: string;
  productId: string;
  product?: {
    id: string;
    name: string;
    sku: string;
    packSize: string;
    unit: string;
    category: string;
  };
  version: number;
  isActive: boolean;
  batchSize: number | string;
  batchUnit: string;
  expectedYield: number | string;
  yieldUnit: string;
  packagingNotes?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: BomItem[];
}

export interface CreateBomData {
  productId: string;
  batchSize: number;
  batchUnit: string;
  expectedYield: number;
  yieldUnit: string;
  packagingNotes?: string;
  notes?: string;
  items: {
    rawMaterialId: string;
    quantity: number;
    unit: string;
    isPackaging: boolean;
    scrapPercentage: number;
  }[];
}
