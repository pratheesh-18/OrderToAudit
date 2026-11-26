import api from './api';
import {
  ProductionRun,
  CreateProductionRunDTO,
  BomRequirementsResponse,
} from '../types/production';

export const productionService = {
  getBomRequirements: async (
    productId: string,
    bomId?: string,
    batchMultiplier = 1
  ): Promise<BomRequirementsResponse> => {
    const params: Record<string, any> = { batchMultiplier };
    if (bomId) params.bomId = bomId;

    const response = await api.get(`/production/bom-requirements/${productId}`, { params });
    return response.data.data;
  },

  listRuns: async (params: {
    productId?: string;
    yieldStatus?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{
    data: ProductionRun[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> => {
    const response = await api.get('/production/runs', { params });
    return {
      data: response.data.data,
      pagination: response.data.pagination,
    };
  },

  getRunById: async (id: string): Promise<ProductionRun> => {
    const response = await api.get(`/production/runs/${id}`);
    return response.data.data;
  },

  createRun: async (data: CreateProductionRunDTO): Promise<ProductionRun> => {
    const response = await api.post('/production/runs', data);
    return response.data.data;
  },
};
