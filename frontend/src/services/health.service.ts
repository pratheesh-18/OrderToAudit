import apiClient from './api';
import { SystemHealthData } from '../types';

export class HealthService {
  static async getHealth(): Promise<SystemHealthData> {
    const response = await apiClient.get<{ success: boolean; data: SystemHealthData }>('/health');
    return response.data.data;
  }

  static async getDatabaseHealth(): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
    const response = await apiClient.get<{ success: boolean; data: { connected: boolean; latencyMs?: number; error?: string } }>('/health/db');
    return response.data.data;
  }
}
