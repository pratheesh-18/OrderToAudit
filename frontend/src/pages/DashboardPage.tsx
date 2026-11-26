import React from 'react';
import {
  ShoppingCart,
  FileCheck2,
  AlertTriangle,
  Award,
  ArrowUpRight,
  RefreshCw,
  Plus,
  Download,
  Database,
  Server,
  Layers,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { useSystemHealth } from '../hooks/useSystemHealth';
import { formatCurrency, formatDate } from '../utils/formatters';

const sampleRecentOrders = [
  {
    id: 'ORD-9821',
    customer: 'Apex Logistics Corp',
    items: 48,
    amount: 14250.0,
    auditStatus: 'Passed',
    stage: 'Dispatched',
    date: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
  },
  {
    id: 'ORD-9822',
    customer: 'Metro Supply Chain Ltd',
    items: 120,
    amount: 38900.5,
    auditStatus: 'In Review',
    stage: 'Audit Inspection',
    date: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
  },
  {
    id: 'ORD-9823',
    customer: 'Northwest Distribution',
    items: 14,
    amount: 4200.0,
    auditStatus: 'Flagged',
    stage: 'Compliance Hold',
    date: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
  },
  {
    id: 'ORD-9824',
    customer: 'Summit Foodservice Inc',
    items: 92,
    amount: 21740.0,
    auditStatus: 'Passed',
    stage: 'Verified',
    date: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
  },
];

export const DashboardPage: React.FC = () => {
  const { data: health, loading: healthLoading, refresh: refreshHealth } = useSystemHealth(30000);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Operations & Audit Overview"
        subtitle="Real-time monitoring of order processing pipeline and compliance audit verification."
        breadcrumbs={[{ label: 'Dashboard' }]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download className="w-4 h-4 text-slate-500" />}
              onClick={() => alert('Audit report exported successfully.')}
            >
              Export Report
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => alert('New Order-to-Audit session initialized.')}
            >
              Initiate Audit
            </Button>
          </>
        }
      />

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Active Orders */}
        <Card accentTop className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Active Orders</span>
              <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
                <ShoppingCart className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">142</div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-emerald-600 font-medium">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>+12.4% from last cycle</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* KPI 2: Audits Completed */}
        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Audits Completed</span>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <FileCheck2 className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">89</div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-emerald-600 font-medium">
                <span>98.2% Pass Rate</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* KPI 3: Compliance Score */}
        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Compliance Index</span>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Award className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">99.1%</div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500 font-medium">
                <span>ISO 9001 Benchmark</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* KPI 4: Discrepancies */}
        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Action Required</span>
              <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">3</div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-amber-600 font-medium">
                <span>Pending reconciliation</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Health Architecture Card */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Server className="w-4 h-4 text-brand-600" />
              <span>System & Infrastructure Health Check (Milestone 01)</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Live heartbeat telemetry connecting Express backend, Prisma ORM, and PostgreSQL database.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={refreshHealth}
            isLoading={healthLoading}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh Telemetry
          </Button>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Express API */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-xs text-slate-700">
                  <Layers className="w-4 h-4 text-brand-600" />
                  <span>Express API Server</span>
                </div>
                <Badge variant={health?.status === 'healthy' ? 'success' : 'warning'} dot>
                  {health?.status === 'healthy' ? 'Active' : 'Checking'}
                </Badge>
              </div>
              <div className="text-xs text-slate-500 space-y-1 font-mono">
                <div>Port: 5000</div>
                <div>Uptime: {health?.uptimeSeconds ?? 0}s</div>
                <div>Node: {health?.system?.nodeVersion ?? 'v22.13.0'}</div>
              </div>
            </div>

            {/* PostgreSQL */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-xs text-slate-700">
                  <Database className="w-4 h-4 text-brand-600" />
                  <span>PostgreSQL Database</span>
                </div>
                <Badge variant={health?.database?.connected ? 'success' : 'red'} dot>
                  {health?.database?.connected ? 'Connected' : 'Disconnected'}
                </Badge>
              </div>
              <div className="text-xs text-slate-500 space-y-1 font-mono">
                <div>Database: order_to_audit_db</div>
                <div>Port: 5432</div>
                <div>Latency: {health?.database?.latencyMs ?? 1}ms</div>
              </div>
            </div>

            {/* Prisma ORM */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-xs text-slate-700">
                  <Server className="w-4 h-4 text-brand-600" />
                  <span>Prisma ORM Engine</span>
                </div>
                <Badge variant={health?.database?.connected ? 'success' : 'neutral'} dot>
                  v5.22.0 Synchronized
                </Badge>
              </div>
              <div className="text-xs text-slate-500 space-y-1 font-mono">
                <div>Schema: public</div>
                <div>Client: Generated</div>
                <div>Heap Used: {health?.process?.heapUsedMB ?? 28} MB</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent Orders & Audit Status Table */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">Recent Orders Under Audit</CardTitle>
            <CardDescription className="text-xs">
              Demonstration of reusable UI Table with status badges and currency formatting.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => window.location.href = '/orders'}>
            View All Orders
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Customer Entity</TableHead>
                <TableHead>Units</TableHead>
                <TableHead>Total Value</TableHead>
                <TableHead>Audit Status</TableHead>
                <TableHead>Fulfillment Stage</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sampleRecentOrders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-semibold text-slate-900 font-mono text-xs">
                    {order.id}
                  </TableCell>
                  <TableCell className="font-medium text-slate-800">{order.customer}</TableCell>
                  <TableCell>{order.items} units</TableCell>
                  <TableCell className="font-semibold text-slate-900">
                    {formatCurrency(order.amount)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        order.auditStatus === 'Passed'
                          ? 'success'
                          : order.auditStatus === 'Flagged'
                          ? 'red'
                          : 'warning'
                      }
                      dot
                    >
                      {order.auditStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded font-medium">
                      {order.stage}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-slate-400">{formatDate(order.date)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
