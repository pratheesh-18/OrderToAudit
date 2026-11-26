import React from 'react';
import { Database, Server } from 'lucide-react';
import { useSystemHealth } from '../../hooks/useSystemHealth';

export const HealthBadge: React.FC = () => {
  const { data, loading, error } = useSystemHealth(20000);

  if (loading && !data) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-medium border border-slate-200 animate-pulse">
        <Server className="w-3.5 h-3.5" />
        <span>Checking API...</span>
      </div>
    );
  }

  const isHealthy = data?.status === 'healthy' && data?.database?.connected;

  return (
    <div
      className={`flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
        isHealthy
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : error || !isHealthy
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-rose-50 text-rose-700 border-rose-200'
      }`}
      title={
        isHealthy
          ? `Connected to Backend & PostgreSQL (${data?.database?.latencyMs ?? 0}ms)`
          : `API Warning: ${error || data?.database?.error || 'Degraded'}`
      }
    >
      <span className="flex h-2 w-2 relative">
        <span
          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
            isHealthy ? 'bg-emerald-400' : 'bg-amber-400'
          }`}
        />
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${
            isHealthy ? 'bg-emerald-500' : 'bg-amber-500'
          }`}
        />
      </span>
      <div className="flex items-center gap-1.5 font-semibold">
        <Database className="w-3 h-3" />
        <span>{isHealthy ? 'System Active' : 'API Connecting'}</span>
      </div>
    </div>
  );
};
