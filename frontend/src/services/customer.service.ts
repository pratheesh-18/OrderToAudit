import apiClient from './api';
import { Customer, CreateCustomerData } from '../types/masterData';

export class CustomerService {
  static async list(customerType?: string, state?: string, search?: string, isActive?: boolean): Promise<Customer[]> {
    const params: Record<string, any> = {};
    if (customerType && customerType !== 'ALL') params.customerType = customerType;
    if (state && state !== 'ALL') params.state = state;
    if (search) params.search = search;
    if (typeof isActive === 'boolean') params.isActive = isActive;

    const response = await apiClient.get<{ success: boolean; data: Customer[] }>('/customers', { params });
    return response.data.data;
  }

  static async getById(id: string): Promise<Customer> {
    const response = await apiClient.get<{ success: boolean; data: Customer }>(`/customers/${id}`);
    return response.data.data;
  }

  static async create(data: CreateCustomerData): Promise<Customer> {
    const response = await apiClient.post<{ success: boolean; data: Customer }>('/customers', data);
    return response.data.data;
  }

  static async update(id: string, data: Partial<CreateCustomerData>): Promise<Customer> {
    const response = await apiClient.put<{ success: boolean; data: Customer }>(`/customers/${id}`, data);
    return response.data.data;
  }

  static async toggleStatus(id: string, isActive: boolean): Promise<Customer> {
    const response = await apiClient.patch<{ success: boolean; data: Customer }>(`/customers/${id}/status`, { isActive });
    return response.data.data;
  }
}
