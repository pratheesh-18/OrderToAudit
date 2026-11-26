import React, { useState } from 'react';
import { Search, Filter, Plus, Download } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { formatCurrency, formatDate } from '../utils/formatters';

const initialOrders = [
  {
    id: 'ORD-10491',
    customer: 'Apex Foodservice Logistics',
    supplier: 'Pacific Harbor Provisions',
    itemsCount: 140,
    totalAmount: 32450.0,
    status: 'Audited',
    createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
  },
  {
    id: 'ORD-10492',
    customer: 'Global Retailers Group',
    supplier: 'Midwest Grain & Dairy Co',
    itemsCount: 520,
    totalAmount: 84320.0,
    status: 'Processing',
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
  {
    id: 'ORD-10493',
    customer: 'Beacon Healthcare Foods',
    supplier: 'St. Claire Organic Mills',
    itemsCount: 65,
    totalAmount: 12890.5,
    status: 'Flagged',
    createdAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
  },
  {
    id: 'ORD-10494',
    customer: 'Highland Hospitality Systems',
    supplier: 'Alpine Cold Storage Ltd',
    itemsCount: 88,
    totalAmount: 19400.0,
    status: 'Completed',
    createdAt: new Date(Date.now() - 1000 * 60 * 420).toISOString(),
  },
  {
    id: 'ORD-10495',
    customer: 'Crestview Dining Network',
    supplier: 'Evergreen Farmstead',
    itemsCount: 210,
    totalAmount: 45780.0,
    status: 'Pending',
    createdAt: new Date(Date.now() - 1000 * 60 * 600).toISOString(),
  },
];

export const OrdersPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filteredOrders = initialOrders.filter((order) => {
    const matchesSearch =
      order.id.toLowerCase().includes(search.toLowerCase()) ||
      order.customer.toLowerCase().includes(search.toLowerCase()) ||
      order.supplier.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Order Management"
        subtitle="Track incoming commercial orders, dispatch documentation, and audit readiness."
        breadcrumbs={[{ label: 'Orders', href: '/orders' }]}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Download className="w-4 h-4 text-slate-500" />}
              onClick={() => alert('Orders exported to CSV')}
            >
              Export
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => alert('Create Order modal (Milestone 02 module)')}
            >
              Create New Order
            </Button>
          </>
        }
      />

      {/* Filter & Search Bar */}
      <Card className="border-slate-200">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="w-full sm:max-w-md">
              <Input
                placeholder="Search order ID, client, supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Filter className="w-3.5 h-3.5" />
                <span>Status:</span>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="Audited">Audited</option>
                <option value="Processing">Processing</option>
                <option value="Pending">Pending</option>
                <option value="Flagged">Flagged</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card className="border-slate-200">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order Identifier</TableHead>
                <TableHead>Customer / Buyer</TableHead>
                <TableHead>Supplier Source</TableHead>
                <TableHead>Total Units</TableHead>
                <TableHead>Gross Amount</TableHead>
                <TableHead>Audit Status</TableHead>
                <TableHead>Created Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-slate-400">
                    No orders match your criteria.
                  </TableCell>
                </TableRow>
              ) : (
                filteredOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-semibold text-slate-900 font-mono text-xs">
                      {order.id}
                    </TableCell>
                    <TableCell className="font-medium text-slate-800">{order.customer}</TableCell>
                    <TableCell className="text-slate-600 text-xs">{order.supplier}</TableCell>
                    <TableCell className="text-xs font-medium">{order.itemsCount} SKU</TableCell>
                    <TableCell className="font-semibold text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          order.status === 'Audited' || order.status === 'Completed'
                            ? 'success'
                            : order.status === 'Flagged'
                            ? 'red'
                            : order.status === 'Processing'
                            ? 'info'
                            : 'warning'
                        }
                        dot
                      >
                        {order.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-400">
                      {formatDate(order.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => alert(`Reviewing order ${order.id}`)}
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
