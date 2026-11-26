import React from 'react';
import { Database, Shield, CheckCircle2, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useSystemHealth } from '../hooks/useSystemHealth';

export const SettingsPage: React.FC = () => {
  const { data: health, loading, refresh } = useSystemHealth();

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings & Configuration"
        subtitle="Manage Order-to-Audit parameters, audit thresholds, and database connection settings."
        breadcrumbs={[{ label: 'Settings', href: '/settings' }]}
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => alert('Settings saved successfully')}
          >
            Save Changes
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Environment & Architecture Information */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-brand-600" />
              <span>Database & Backend Architecture</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Live connection telemetry and stack information.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-50 border border-slate-100">
              <span className="text-slate-500">Database Engine:</span>
              <strong className="text-slate-800 font-mono">PostgreSQL 18.4</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-50 border border-slate-100">
              <span className="text-slate-500">Database Name:</span>
              <strong className="text-slate-800 font-mono">order_to_audit_db</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-50 border border-slate-100">
              <span className="text-slate-500">ORM Layer:</span>
              <strong className="text-slate-800 font-mono">Prisma v5.22.0</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-50 border border-slate-100">
              <span className="text-slate-500">Backend Server:</span>
              <strong className="text-slate-800 font-mono">Express.js (Port 5000)</strong>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded bg-slate-50 border border-slate-100">
              <span className="text-slate-500">Prisma Connection Status:</span>
              <span className="flex items-center gap-1.5 font-bold text-emerald-600">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {health?.database?.connected ? 'Online & Synced' : 'Checking...'}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full mt-2"
              onClick={refresh}
              isLoading={loading}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Test Backend Connection
            </Button>
          </CardContent>
        </Card>

        {/* Audit Compliance Rules */}
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-brand-600" />
              <span>Audit Rules & Thresholds</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Configure automated pass/fail limits for audits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Minimum Passing Score (%)"
              type="number"
              defaultValue="85"
              helperText="Audits scoring below this will trigger an automated escalation."
            />
            <Input
              label="Sampling Rate (%)"
              type="number"
              defaultValue="10"
              helperText="Percentage of normal orders routed to random QA inspection."
            />
            <Input
              label="Audit Retention Period (Years)"
              type="number"
              defaultValue="7"
              helperText="Statutory audit trail ledger retention for compliance."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
