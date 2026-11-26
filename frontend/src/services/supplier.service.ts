import apiClient from './api';
import { Supplier, CreateSupplierData } from '../types/masterData';

export class SupplierService {
  static async list(state?: string, search?: string, isActive?: boolean): Promise<Supplier[]> {
    const params: Record<string, any> = {};
    if (state && state !== 'ALL') params.state = state;
    if (search) params.search = search;
    if (typeof isActive === 'boolean') params.isActive = isActive;

    const response = await apiClient.get<{ success: boolean; data: Supplier[] }>('/suppliers', { params });
    return response.data.data;
  }

  static async getById(id: string): Promise<Supplier> {
    const response = await apiClient.get<{ success: boolean; data: Supplier }>(`/suppliers/${id}`);
    return response.data.data;
  }

  static async create(data: CreateSupplierData): Promise<Supplier> {
    const response = await apiClient.post<{ success: boolean; data: Supplier }>('/suppliers', data);
    return response.data.data;
  }

  static async update(id: string, data: Partial<CreateSupplierData>): Promise<Supplier> {
    const response = await apiClient.put<{ success: boolean; data: Supplier }>(`/suppliers/${id}`, data);
    return response.data.data;
  }

  static async toggleStatus(id: string, isActive: boolean): Promise<Supplier> {
    const response = await apiClient.patch<{ success: boolean; data: Supplier }>(`/suppliers/${id}/status`, { isActive });
    return response.data.data;
  }
}
