import api from './api';
import {
  PurchaseOrder,
  CreatePurchaseOrderDTO,
} from '../types/inventory';

export const purchaseService = {
  listPurchases: async (params: {
    supplierId?: string;
    status?: string;
    isPosted?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{
    data: PurchaseOrder[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> => {
    const response = await api.get('/purchases', { params });
    return {
      data: response.data.data,
      pagination: response.data.pagination,
    };
  },

  getPurchaseById: async (id: string): Promise<PurchaseOrder> => {
    const response = await api.get(`/purchases/${id}`);
    return response.data.data;
  },

  createPurchase: async (data: CreatePurchaseOrderDTO): Promise<PurchaseOrder> => {
    const response = await api.post('/purchases', data);
    return response.data.data;
  },

  postToInventory: async (
    id: string
  ): Promise<{
    purchaseOrder: PurchaseOrder;
    movements: any[];
  }> => {
    const response = await api.post(`/purchases/${id}/post-inventory`);
    return response.data.data;
  },
};
