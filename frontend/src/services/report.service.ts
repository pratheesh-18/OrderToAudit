import api from './api';
import {
  OwnerDashboardData,
  ReportDataResponse,
  ReportFilterParams,
} from '../types/reporting';

export const reportService = {
  getOwnerDashboard: async (): Promise<OwnerDashboardData> => {
    const res = await api.get('/reports/owner-dashboard');
    return res.data.data;
  },

  getReport: async (
    reportKey: string,
    filters: ReportFilterParams = {}
  ): Promise<ReportDataResponse> => {
    const res = await api.get(`/reports/${reportKey}`, { params: filters });
    return res.data.data;
  },

  exportReport: async (
    reportKey: string,
    format: 'csv' | 'xlsx' | 'pdf',
    filters: ReportFilterParams = {}
  ): Promise<void> => {
    const res = await api.get(`/reports/${reportKey}/export`, {
      params: { ...filters, format },
      responseType: 'blob',
    });

    const mime =
      format === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : format === 'pdf'
          ? 'application/pdf'
          : 'text/csv;charset=utf-8';

    const blob = new Blob([res.data], { type: mime });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportKey}-${new Date().toISOString().split('T')[0]}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
};
