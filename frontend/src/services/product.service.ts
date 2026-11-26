import apiClient from './api';
import { Product, CreateProductData } from '../types/masterData';

export class ProductService {
  static async list(category?: string, search?: string, isActive?: boolean): Promise<Product[]> {
    const params: Record<string, any> = {};
    if (category && category !== 'ALL') params.category = category;
    if (search) params.search = search;
    if (typeof isActive === 'boolean') params.isActive = isActive;

    const response = await apiClient.get<{ success: boolean; data: Product[] }>('/products', { params });
    return response.data.data;
  }

  static async getById(id: string): Promise<Product> {
    const response = await apiClient.get<{ success: boolean; data: Product }>(`/products/${id}`);
    return response.data.data;
  }

  static async create(data: CreateProductData): Promise<Product> {
    const response = await apiClient.post<{ success: boolean; data: Product }>('/products', data);
    return response.data.data;
  }

  static async update(id: string, data: Partial<CreateProductData>): Promise<Product> {
    const response = await apiClient.put<{ success: boolean; data: Product }>(`/products/${id}`, data);
    return response.data.data;
  }

  static async toggleStatus(id: string, isActive: boolean): Promise<Product> {
    const response = await apiClient.patch<{ success: boolean; data: Product }>(`/products/${id}/status`, { isActive });
    return response.data.data;
  }
}
