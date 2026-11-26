import apiClient from './api';
import { Bom, CreateBomData } from '../types/masterData';

export class BomService {
  static async list(productId?: string, activeOnly?: boolean): Promise<Bom[]> {
    const params: Record<string, any> = {};
    if (productId) params.productId = productId;
    if (activeOnly) params.activeOnly = 'true';

    const response = await apiClient.get<{ success: boolean; data: Bom[] }>('/boms', { params });
    return response.data.data;
  }

  static async getById(id: string): Promise<Bom> {
    const response = await apiClient.get<{ success: boolean; data: Bom }>(`/boms/${id}`);
    return response.data.data;
  }

  static async getActiveByProduct(productId: string): Promise<Bom> {
    const response = await apiClient.get<{ success: boolean; data: Bom }>(`/boms/active/product/${productId}`);
    return response.data.data;
  }

  static async createOrRevise(data: CreateBomData): Promise<Bom> {
    const response = await apiClient.post<{ success: boolean; data: Bom }>('/boms', data);
    return response.data.data;
  }

  static async toggleStatus(id: string, isActive: boolean): Promise<Bom> {
    const response = await apiClient.patch<{ success: boolean; data: Bom }>(`/boms/${id}/status`, { isActive });
    return response.data.data;
  }
}
