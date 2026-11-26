import React from 'react';
import { ShoppingCart, TrendingUp, Users, Clock, Plus, ArrowUpRight } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { formatCurrency, formatDate } from '../../utils/formatters';

const salesOrders = [
  { id: 'SO-2026-001', client: 'Heritage Foods Retail', items: 120, total: 34500, status: 'Submitted', date: new Date().toISOString() },
  { id: 'SO-2026-002', client: 'Sunshine Bakery Supply', items: 45, total: 12800, status: 'Verified', date: new Date(Date.now() - 3600000).toISOString() },
  { id: 'SO-2026-003', client: 'Royal Palace Hotels', items: 80, total: 28900, status: 'Processing', date: new Date(Date.now() - 7200000).toISOString() },
  { id: 'SO-2026-004', client: 'Green Grocers Co-op', items: 250, total: 64200, status: 'Submitted', date: new Date(Date.now() - 14400000).toISOString() },
];

export const SalesDashboard: React.FC = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Representative Hub"
        subtitle="Book commercial orders, track admin verification status, and monitor customer fulfillments."
        breadcrumbs={[{ label: 'Sales Dashboard' }]}
        actions={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => alert('New Sales Order booking flow (Milestone 03 module)')}
          >
            Book New Order
          </Button>
        }
      />

      {/* Sales KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card accentTop className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Booked This Month</span>
              <div className="p-2 rounded-lg bg-brand-50 text-brand-600">
                <ShoppingCart className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">$142,500</div>
              <div className="flex items-center gap-1.5 mt-1 text-xs text-emerald-600 font-medium">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>+18.2% vs target</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Target Progress</span>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <TrendingUp className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">84.2%</div>
              <p className="text-xs text-slate-500 mt-1">Goal: $170,000</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Active Accounts</span>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">38</div>
              <p className="text-xs text-slate-500 mt-1">4 pending onboarding</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Awaiting Admin Check</span>
              <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold text-slate-900">2 Orders</div>
              <p className="text-xs text-amber-600 mt-1 font-medium">Credit limit review</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sales Orders Table */}
      <Card className="border-slate-200">
        <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <CardTitle className="text-base font-bold text-slate-900">Recent Field Sales Orders</CardTitle>
            <CardDescription className="text-xs">Live tracking of salesman order booking pipeline</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order #</TableHead>
                <TableHead>Customer Account</TableHead>
                <TableHead>Items / Units</TableHead>
                <TableHead>Total Value</TableHead>
                <TableHead>Verification Status</TableHead>
                <TableHead>Booking Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {salesOrders.map((so) => (
                <TableRow key={so.id}>
                  <TableCell className="font-semibold text-slate-900 font-mono text-xs">{so.id}</TableCell>
                  <TableCell className="font-medium text-slate-800 text-xs">{so.client}</TableCell>
                  <TableCell className="text-xs">{so.items} units</TableCell>
                  <TableCell className="font-semibold text-slate-900 text-xs">{formatCurrency(so.total)}</TableCell>
                  <TableCell>
                    <Badge variant={so.status === 'Verified' ? 'success' : 'warning'} dot size="sm">
                      {so.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-slate-400">{formatDate(so.date)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
