import apiClient from './api';
import { User, CreateUserData, UpdateUserData } from '../types';

export class UserService {
  static async listUsers(role?: string, search?: string): Promise<User[]> {
    const params: Record<string, string> = {};
    if (role && role !== 'ALL') params.role = role;
    if (search) params.search = search;

    const response = await apiClient.get<{ success: boolean; data: User[] }>('/users', {
      params,
    });
    return response.data.data;
  }

  static async getUserById(userId: string): Promise<User> {
    const response = await apiClient.get<{ success: boolean; data: User }>(`/users/${userId}`);
    return response.data.data;
  }

  static async createUser(data: CreateUserData): Promise<User> {
    const response = await apiClient.post<{ success: boolean; data: User }>('/users', data);
    return response.data.data;
  }

  static async updateUser(userId: string, data: UpdateUserData): Promise<User> {
    const response = await apiClient.put<{ success: boolean; data: User }>(`/users/${userId}`, data);
    return response.data.data;
  }

  static async toggleStatus(userId: string, isActive: boolean): Promise<User> {
    const response = await apiClient.patch<{ success: boolean; data: User }>(`/users/${userId}/status`, {
      isActive,
    });
    return response.data.data;
  }
}
