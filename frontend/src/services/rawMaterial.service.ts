import apiClient from './api';
import { RawMaterial, CreateRawMaterialData } from '../types/masterData';

export class RawMaterialService {
  static async list(category?: string, lowStockOnly?: boolean, search?: string, isActive?: boolean): Promise<RawMaterial[]> {
    const params: Record<string, any> = {};
    if (category && category !== 'ALL') params.category = category;
    if (lowStockOnly) params.lowStockOnly = 'true';
    if (search) params.search = search;
    if (typeof isActive === 'boolean') params.isActive = isActive;

    const response = await apiClient.get<{ success: boolean; data: RawMaterial[] }>('/raw-materials', { params });
    return response.data.data;
  }

  static async getById(id: string): Promise<RawMaterial> {
    const response = await apiClient.get<{ success: boolean; data: RawMaterial }>(`/raw-materials/${id}`);
    return response.data.data;
  }

  static async create(data: CreateRawMaterialData): Promise<RawMaterial> {
    const response = await apiClient.post<{ success: boolean; data: RawMaterial }>('/raw-materials', data);
    return response.data.data;
  }

  static async update(id: string, data: Partial<CreateRawMaterialData>): Promise<RawMaterial> {
    const response = await apiClient.put<{ success: boolean; data: RawMaterial }>(`/raw-materials/${id}`, data);
    return response.data.data;
  }

  static async toggleStatus(id: string, isActive: boolean): Promise<RawMaterial> {
    const response = await apiClient.patch<{ success: boolean; data: RawMaterial }>(`/raw-materials/${id}/status`, { isActive });
    return response.data.data;
  }
}
