import api from './api';
import { CostingDashboardResponse } from '../types/costing';

export const costingService = {
  getDashboard: async (): Promise<CostingDashboardResponse> => {
    const res = await api.get('/costing/dashboard');
    return res.data.data;
  },

  updateRunOverheads: async (
    runId: string,
    payload: {
      labourCost: number;
      gasPowerCost: number;
      otherOverheadCost?: number;
    }
  ) => {
    const res = await api.put(`/costing/runs/${runId}/overheads`, payload);
    return res.data.data;
  },
};
