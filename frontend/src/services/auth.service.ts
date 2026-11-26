import apiClient from './api';
import { User, UpdateProfileData, ChangePasswordData } from '../types';

export interface LoginResponse {
  token: string;
  user: User;
}

export class AuthService {
  static async login(email: string, password: string): Promise<LoginResponse> {
    const response = await apiClient.post<{ success: boolean; data: LoginResponse }>('/auth/login', {
      email,
      password,
    });
    return response.data.data;
  }

  static async getCurrentUser(): Promise<User> {
    const response = await apiClient.get<{ success: boolean; data: User }>('/auth/me');
    return response.data.data;
  }

  static async updateProfile(data: UpdateProfileData): Promise<User> {
    const response = await apiClient.put<{ success: boolean; data: User }>('/auth/profile', data);
    return response.data.data;
  }

  static async changePassword(data: ChangePasswordData): Promise<{ message: string }> {
    const response = await apiClient.put<{ success: boolean; data: { message: string } }>('/auth/change-password', data);
    return response.data.data;
  }

  static async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem('ota_auth_token');
      localStorage.removeItem('ota_user');
    }
  }
}
