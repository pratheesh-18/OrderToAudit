export interface ProductProfitabilityRow {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  sellingPrice: number;
  runsCount: number;
  totalUnitsProduced: number;
  rawMaterialCost: number;
  packagingCost: number;
  labourCost: number;
  gasPowerCost: number;
  otherOverheadCost: number;
  totalProductionCost: number;
  avgCostPerUnit: number;
  profitPerUnit: number;
  marginPercentage: number;
  totalRevenuePotential: number;
  totalEstimatedProfit: number;
}

export interface RunCostMaterialLine {
  id: string;
  rawMaterialId: string;
  name: string;
  code: string;
  isPackaging: boolean;
  totalConsumed: number;
  unit: string;
  unitCost: number;
  totalCost: number;
}

export interface RunCostDetailRow {
  id: string;
  runNumber: string;
  productionDate: string;
  productId: string;
  productName: string;
  productSku: string;
  outputUnit: string;
  bomVersion: number;
  actualGoodOutput: number;
  rawMaterialCost: number;
  packagingCost: number;
  labourCost: number;
  gasPowerCost: number;
  otherOverheadCost: number;
  totalProductionCost: number;
  costPerUnit: number;
  sellingPrice: number;
  profitPerUnit: number;
  marginPercentage: number;
  materials: RunCostMaterialLine[];
}

export interface RawMaterialValuationRow {
  id: string;
  name: string;
  code: string;
  category: string;
  unit: string;
  currentStock: number;
  lastPurchaseRate: number;
  weightedAvgRate: number;
  stockValue: number;
}

export interface CostingDashboardResponse {
  summary: {
    totalRunsAnalyzed: number;
    totalProductionSpend: number;
    totalEstimatedProfit: number;
    averageMarginPercentage: number;
  };
  productProfitability: ProductProfitabilityRow[];
  runCostDetails: RunCostDetailRow[];
  rawMaterialValuations: RawMaterialValuationRow[];
}
