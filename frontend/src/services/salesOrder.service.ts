import api from './api';
import {
  SalesOrder,
  CreateSalesOrderDTO,
  CustomerPricingResponse,
  SalesOrderStats,
} from '../types/salesOrder';

export const salesOrderService = {
  getCustomerPricing: async (customerId: string): Promise<CustomerPricingResponse> => {
    const response = await api.get(`/sales-orders/pricing/${customerId}`);
    return response.data.data;
  },

  setCustomerPrice: async (payload: {
    customerId: string;
    productId: string;
    customPrice: number;
    isActive?: boolean;
  }) => {
    const response = await api.post('/sales-orders/pricing', payload);
    return response.data.data;
  },

  createOrder: async (
    data: CreateSalesOrderDTO
  ): Promise<{ order: SalesOrder; isDuplicate: boolean }> => {
    const response = await api.post('/sales-orders', data);
    return {
      order: response.data.data,
      isDuplicate: Boolean(response.data.isDuplicate),
    };
  },

  listOrders: async (params: {
    status?: string;
    customerId?: string;
    salesmanId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{
    data: SalesOrder[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> => {
    const response = await api.get('/sales-orders', { params });
    return {
      data: response.data.data,
      pagination: response.data.pagination,
    };
  },

  getStats: async (): Promise<SalesOrderStats> => {
    const response = await api.get('/sales-orders/stats');
    return response.data.data;
  },

  getOrderById: async (id: string): Promise<SalesOrder> => {
    const response = await api.get(`/sales-orders/${id}`);
    return response.data.data;
  },

  updateOrder: async (
    id: string,
    payload: {
      expectedDeliveryDate?: string | null;
      notes?: string | null;
      items?: { productId: string; quantity: number }[];
    }
  ): Promise<SalesOrder> => {
    const response = await api.put(`/sales-orders/${id}`, payload);
    return response.data.data;
  },

  approveOrder: async (id: string): Promise<SalesOrder> => {
    const response = await api.post(`/sales-orders/${id}/approve`);
    return response.data.data;
  },

  rejectOrder: async (id: string, reason: string): Promise<SalesOrder> => {
    const response = await api.post(`/sales-orders/${id}/reject`, { reason });
    return response.data.data;
  },

  dispatchOrder: async (id: string): Promise<SalesOrder> => {
    const response = await api.post(`/sales-orders/${id}/dispatch`);
    return response.data.data;
  },
};
