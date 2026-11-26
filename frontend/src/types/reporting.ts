export interface ReportFilterParams {
  startDate?: string;
  endDate?: string;
  customerId?: string;
  productId?: string;
  status?: string;
  category?: string;
}

export interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

export interface ReportDataResponse {
  key: string;
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: Record<string, any>[];
  summary: Record<string, string | number>;
}

export interface OwnerDashboardData {
  kpis: {
    todaysOrdersCount: number;
    todaysOrdersValue: number;
    totalSales: number;
    pendingOrdersCount: number;
    pendingOrdersValue: number;
    rawMaterialStockValue: number;
    packagingStockValue: number;
    finishedGoodsStockValue: number;
    productionRunsCount: number;
    totalUnitsProduced: number;
    varianceAlertsCount: number;
    averageMarginPercentage: number;
    totalProductionSpend: number;
    outstandingPayments: number;
    totalPaymentsCollected: number;
    lowStockAlertsCount: number;
  };
  charts: {
    monthlySalesTrends: { month: string; sales: number; collected: number; outstanding: number }[];
    productWiseSales: { product: string; revenue: number; quantity: number }[];
    productionOutput: { product: string; expected: number; actual: number }[];
    wastageAnalysis: {
      runNumber: string;
      product: string;
      yieldVariancePct: number;
      damagedQty: number;
      scrapQty: number;
    }[];
    stockLevels: {
      category: string;
      valuation: number;
      itemCount: number;
      lowStockCount: number;
    }[];
    revenueAndOutstanding: { month: string; sales: number; collected: number; outstanding: number }[];
  };
}
