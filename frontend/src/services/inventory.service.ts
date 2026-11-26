import api from './api';
import {
  StockSummaryResponse,
  InventoryMovement,
  CreateOpeningStockDTO,
  CreateStockAdjustmentDTO,
  InventoryLedgerQueryFilters,
} from '../types/inventory';

export const inventoryService = {
  getStockSummary: async (category?: string, lowStockOnly = false): Promise<StockSummaryResponse> => {
    const params: Record<string, any> = {};
    if (category && category !== 'All') params.category = category;
    if (lowStockOnly) params.lowStockOnly = 'true';

    const response = await api.get('/inventory/summary', { params });
    return response.data.data;
  },

  getLedger: async (
    filters: InventoryLedgerQueryFilters = {}
  ): Promise<{ data: InventoryMovement[]; pagination: { page: number; limit: number; total: number; totalPages: number } }> => {
    const response = await api.get('/inventory/ledger', { params: filters });
    return {
      data: response.data.data,
      pagination: response.data.pagination,
    };
  },

  recordOpeningStock: async (data: CreateOpeningStockDTO): Promise<InventoryMovement> => {
    const response = await api.post('/inventory/opening-stock', data);
    return response.data.data;
  },

  recordAdjustment: async (data: CreateStockAdjustmentDTO): Promise<InventoryMovement> => {
    const response = await api.post('/inventory/adjustments', data);
    return response.data.data;
  },

  reconcileItem: async (
    itemType: 'RAW_MATERIAL' | 'PRODUCT',
    itemId: string
  ): Promise<{
    itemType: string;
    itemId: string;
    itemName: string;
    unit: string;
    cachedCurrentStock: number;
    ledgerCalculatedStock: number;
    variance: number;
    isReconciled: boolean;
    totalMovementsCount: number;
  }> => {
    const response = await api.get(`/inventory/reconcile/${itemType}/${itemId}`);
    return response.data.data;
  },
};
