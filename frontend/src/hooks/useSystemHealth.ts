import { useState, useEffect, useCallback } from 'react';
import { HealthService } from '../services/health.service';
import { SystemHealthData } from '../types';

export function useSystemHealth(pollIntervalMs: number = 30000) {
  const [data, setData] = useState<SystemHealthData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async () => {
    try {
      const result = await HealthService.getHealth();
      setData(result);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to reach backend health endpoint');
      setData(prev => prev ? { ...prev, status: 'offline' } : null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, pollIntervalMs);
    return () => clearInterval(interval);
  }, [fetchHealth, pollIntervalMs]);

  return { data, loading, error, refresh: fetchHealth };
}
