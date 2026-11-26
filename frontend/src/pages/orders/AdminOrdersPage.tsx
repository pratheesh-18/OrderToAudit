import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Truck,
  FileText,
  Eye,
  Edit3,
  AlertTriangle,
  X,
  Building2,
  PackageCheck,
  History,
  Save,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { salesOrderService } from '../../services/salesOrder.service';
import {
  SalesOrder,
  SalesOrderStats,
  SalesOrderStatus,
} from '../../types/salesOrder';
import { useAuth } from '../../hooks/useAuth';

export const AdminOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const canManageOrders = user?.role === 'ADMIN' || user?.role === 'OWNER';

  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [stats, setStats] = useState<SalesOrderStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Detail Modal & Actions
  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [showDetailModal, setShowDetailModal] = useState<boolean>(false);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [editQuantities, setEditQuantities] = useState<Record<string, number>>({});
  const [editNotes, setEditNotes] = useState<string>('');
  const [editDeliveryDate, setEditDeliveryDate] = useState<string>('');

  const [showRejectModal, setShowRejectModal] = useState<boolean>(false);
  const [rejectionReason, setRejectionReason] = useState<string>('');

  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [ordersRes, statsRes] = await Promise.all([
        salesOrderService.listOrders({
          status: statusFilter || undefined,
          search: searchTerm || undefined,
          limit: 50,
        }),
        salesOrderService.getStats(),
      ]);
      setOrders(ordersRes.data);
      setStats(statsRes);
    } catch (err: any) {
      console.error('Failed to load sales orders dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const openOrderDetail = async (orderId: string) => {
    setErrorMessage('');
    try {
      const fullOrder = await salesOrderService.getOrderById(orderId);
      setSelectedOrder(fullOrder);
      setIsEditing(false);
      const qtyMap: Record<string, number> = {};
      fullOrder.items.forEach((i) => {
        qtyMap[i.productId] = Number(i.quantity);
      });
      setEditQuantities(qtyMap);
      setEditNotes(fullOrder.notes || '');
      setEditDeliveryDate(
        fullOrder.expectedDeliveryDate
          ? new Date(fullOrder.expectedDeliveryDate).toISOString().split('T')[0]
          : ''
      );
      setShowDetailModal(true);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Failed to load order details.');
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedOrder) return;
    setActionLoading(true);
    setErrorMessage('');
    try {
      const items = selectedOrder.items
        .map((i) => ({
          productId: i.productId,
          quantity: editQuantities[i.productId] ?? Number(i.quantity),
        }))
        .filter((i) => i.quantity > 0);

      if (items.length === 0) {
        throw new Error('Order must retain at least one item with quantity > 0.');
      }

      const updated = await salesOrderService.updateOrder(selectedOrder.id, {
        notes: editNotes,
        expectedDeliveryDate: editDeliveryDate || null,
        items,
      });

      setSelectedOrder(updated);
      setIsEditing(false);
      setSuccessMessage(`Order ${updated.orderNumber} updated and totals recalculated.`);
      fetchDashboard();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to update order.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async (order: SalesOrder) => {
    setActionLoading(true);
    setErrorMessage('');
    try {
      const approved = await salesOrderService.approveOrder(order.id);
      setSelectedOrder(approved);
      setSuccessMessage(
        `Order ${approved.orderNumber} approved! Finished goods stock verified (stock will deduct upon dispatch).`
      );
      fetchDashboard();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Stock verification / approval failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setActionLoading(true);
    setErrorMessage('');
    try {
      const rejected = await salesOrderService.rejectOrder(selectedOrder.id, rejectionReason);
      setSelectedOrder(rejected);
      setShowRejectModal(false);
      setRejectionReason('');
      setSuccessMessage(`Order ${rejected.orderNumber} rejected.`);
      fetchDashboard();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to reject order.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDispatch = async (order: SalesOrder) => {
    if (
      !window.confirm(
        `Dispatch order ${order.orderNumber}? This will validate finished goods stock and deduct quantities from inventory.`
      )
    ) {
      return;
    }

    setActionLoading(true);
    setErrorMessage('');
    try {
      const dispatched = await salesOrderService.dispatchOrder(order.id);
      setSelectedOrder(dispatched);
      setSuccessMessage(
        `Order ${dispatched.orderNumber} dispatched! Finished goods inventory updated in ledger.`
      );
      fetchDashboard();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to dispatch order.');
    } finally {
      setActionLoading(false);
    }
  };

  const renderStatusBadge = (status: SalesOrderStatus) => {
    switch (status) {
      case 'PENDING':
        return <Badge variant="warning">Pending</Badge>;
      case 'APPROVED':
        return <Badge variant="info">Approved</Badge>;
      case 'INVOICED':
        return <Badge variant="neutral">Invoiced</Badge>;
      case 'DISPATCHED':
        return <Badge variant="success">Dispatched</Badge>;
      case 'REJECTED':
      case 'CANCELLED':
        return <Badge variant="red">{status}</Badge>;
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  const kpiCards: { key: SalesOrderStatus; label: string; icon: any; border: string; text: string }[] = [
    { key: 'PENDING', label: 'Pending Orders', icon: Clock, border: 'border-l-amber-500', text: 'text-amber-600' },
    { key: 'APPROVED', label: 'Approved Orders', icon: CheckCircle2, border: 'border-l-blue-600', text: 'text-blue-600' },
    { key: 'REJECTED', label: 'Rejected Orders', icon: XCircle, border: 'border-l-red-600', text: 'text-red-600' },
    { key: 'INVOICED', label: 'Invoiced Orders', icon: FileText, border: 'border-l-slate-600', text: 'text-slate-700' },
    { key: 'DISPATCHED', label: 'Dispatched Orders', icon: Truck, border: 'border-l-emerald-600', text: 'text-emerald-600' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Order Management"
        subtitle="Verify finished goods stock, approve or reject incoming field sales orders, and execute warehouse dispatch."
        actions={
          <Button variant="outline" size="sm" onClick={fetchDashboard}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
        }
      />

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* KPI Status Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const count = stats?.[card.key]?.count || 0;
          const amount = stats?.[card.key]?.totalAmount || 0;
          const isSelected = statusFilter === card.key;

          return (
            <Card
              key={card.key}
              onClick={() => setStatusFilter(isSelected ? '' : card.key)}
              className={`p-4 border-l-4 ${card.border} cursor-pointer transition-all hover:shadow-md ${
                isSelected ? 'ring-2 ring-red-600 bg-red-50/20' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.text}`} />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{count}</div>
              <div className="text-[11px] text-slate-500 font-mono mt-0.5">${amount.toFixed(2)}</div>
            </Card>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card className="p-4 border border-slate-200">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search order #, customer, salesman..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none bg-white"
            >
              <option value="">All Order Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="INVOICED">Invoiced</option>
              <option value="DISPATCHED">Dispatched</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Orders Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Salesman</th>
                <th className="py-3 px-4">Order Date</th>
                <th className="py-3 px-4 text-center">Items</th>
                <th className="py-3 px-4 text-right">Total ($)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Stock</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
                    Loading sales orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No sales orders match the current filters.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded">
                        {order.orderNumber}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{order.customer?.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {order.customer?.code} • {order.customer?.customerType}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{order.salesman?.name}</td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {new Date(order.orderDate).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-center font-mono">{order.items?.length || 0}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                      ${Number(order.totalAmount).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-center">{renderStatusBadge(order.status)}</td>
                    <td className="py-3 px-4 text-center">
                      {order.isStockDeducted ? (
                        <span className="text-[11px] font-semibold text-emerald-700">Deducted</span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Reserved/Hold</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openOrderDetail(order.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Review
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ORDER REVIEW, STOCK VERIFICATION & DISPATCH MODAL */}
      {showDetailModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <h3 className="text-base font-bold text-slate-900 font-mono">{selectedOrder.orderNumber}</h3>
                {renderStatusBadge(selectedOrder.status)}
              </div>
              <button onClick={() => setShowDetailModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg">{errorMessage}</div>
              )}

              {/* Customer & Order Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                  <div className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5" />
                    Customer Details
                  </div>
                  <div className="text-sm font-bold text-slate-900">{selectedOrder.customer?.name}</div>
                  <div className="text-slate-600">
                    Code: <span className="font-mono">{selectedOrder.customer?.code}</span> •{' '}
                    {selectedOrder.customer?.customerType}
                  </div>
                  <div className="text-slate-600">
                    Phone: {selectedOrder.customer?.phone} • State: {selectedOrder.customer?.state} (
                    {selectedOrder.customer?.stateCode})
                  </div>
                  <div className="text-slate-600 font-mono">
                    GSTIN: {selectedOrder.customer?.gstin || 'Unregistered'}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                  <div className="text-[10px] font-bold text-slate-500 uppercase">Order Metadata</div>
                  <div>
                    Salesman: <span className="font-semibold">{selectedOrder.salesman?.name}</span>
                  </div>
                  <div>Order Date: {new Date(selectedOrder.orderDate).toLocaleString()}</div>
                  {isEditing ? (
                    <div className="pt-1 space-y-2">
                      <input
                        type="date"
                        value={editDeliveryDate}
                        onChange={(e) => setEditDeliveryDate(e.target.value)}
                        className="w-full px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                      />
                      <input
                        type="text"
                        placeholder="Order notes..."
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        Delivery Date:{' '}
                        {selectedOrder.expectedDeliveryDate
                          ? new Date(selectedOrder.expectedDeliveryDate).toLocaleDateString()
                          : 'Standard'}
                      </div>
                      <div>Notes: {selectedOrder.notes || '-'}</div>
                    </>
                  )}
                  {selectedOrder.rejectionReason && (
                    <div className="text-red-700 font-semibold pt-1">
                      Rejection Reason: {selectedOrder.rejectionReason}
                    </div>
                  )}
                </div>
              </div>

              {/* Line Items & Live Stock Verification */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-800 uppercase text-[11px] flex items-center gap-1.5">
                    <PackageCheck className="w-4 h-4 text-red-700" />
                    Order Items & Finished Goods Stock Check
                  </h4>
                  {canManageOrders && selectedOrder.status === 'PENDING' && !isEditing && (
                    <Button variant="outline" size="sm" onClick={() => setIsEditing(true)} className="text-xs">
                      <Edit3 className="w-3.5 h-3.5 mr-1" />
                      Edit Order Quantities
                    </Button>
                  )}
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">Product</th>
                        <th className="py-2.5 px-3 text-right">Ordered Qty</th>
                        <th className="py-2.5 px-3 text-right">Available Stock</th>
                        <th className="py-2.5 px-3 text-right">Unit Price</th>
                        <th className="py-2.5 px-3 text-right">GST</th>
                        <th className="py-2.5 px-3 text-right">Line Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedOrder.items.map((item) => {
                        const ordered = isEditing
                          ? editQuantities[item.productId] ?? Number(item.quantity)
                          : Number(item.quantity);
                        const available = Number(item.product?.currentStock || 0);
                        const hasShortage = !selectedOrder.isStockDeducted && available < ordered;

                        return (
                          <tr key={item.id} className={hasShortage ? 'bg-red-50/40' : ''}>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-800">{item.product?.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{item.product?.sku}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold">
                              {isEditing ? (
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={ordered}
                                  onChange={(e) =>
                                    setEditQuantities((prev) => ({
                                      ...prev,
                                      [item.productId]: parseFloat(e.target.value) || 0,
                                    }))
                                  }
                                  className="w-20 text-right px-2 py-1 border border-slate-300 rounded font-mono"
                                />
                              ) : (
                                `${ordered} ${item.unit}`
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              <span
                                className={
                                  hasShortage
                                    ? 'text-red-700 font-bold'
                                    : 'text-emerald-700 font-semibold'
                                }
                              >
                                {available} {item.unit} {hasShortage ? '(Shortage!)' : '✓'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              ${Number(item.unitPrice).toFixed(2)}
                              {item.isCustomPrice && (
                                <span className="block text-[9px] text-emerald-700 font-sans">Custom Price</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                              {Number(item.gstRate)}%
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold">
                              ${Number(item.lineTotal).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 flex justify-end text-right space-y-0.5">
                  <div>
                    <div className="text-slate-500">
                      Subtotal: <span className="font-mono">${Number(selectedOrder.subtotal).toFixed(2)}</span>
                    </div>
                    <div className="text-slate-500">
                      Tax Total (GST):{' '}
                      <span className="font-mono">${Number(selectedOrder.taxTotal).toFixed(2)}</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 pt-1 border-t border-slate-200 mt-1">
                      Grand Total:{' '}
                      <span className="font-mono text-red-700">${Number(selectedOrder.totalAmount).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Status Audit Timeline */}
              <div>
                <h4 className="font-bold text-slate-800 uppercase text-[11px] mb-2 flex items-center gap-1.5">
                  <History className="w-4 h-4 text-slate-600" />
                  Order Status History
                </h4>
                <div className="space-y-2">
                  {selectedOrder.statusHistory?.map((h) => (
                    <div
                      key={h.id}
                      className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between"
                    >
                      <div>
                        <span className="font-bold text-slate-800">
                          {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                        </span>
                        <span className="text-slate-500 ml-2">by {h.changedBy?.name || 'System'}</span>
                        {h.reason && <div className="text-slate-600 mt-0.5">{h.reason}</div>}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(h.changedAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowDetailModal(false)}>
                Close
              </Button>

              {canManageOrders && (
                <div className="flex flex-wrap items-center gap-2">
                  {isEditing && selectedOrder.status === 'PENDING' && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
                        Cancel Edit
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={actionLoading}
                        onClick={handleSaveEdit}
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        <Save className="w-4 h-4 mr-1" />
                        Save Changes
                      </Button>
                    </>
                  )}

                  {!isEditing && selectedOrder.status === 'PENDING' && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={actionLoading}
                        onClick={() => setShowRejectModal(true)}
                        className="border-red-300 text-red-700 hover:bg-red-50"
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                        Reject Order
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={actionLoading}
                        onClick={() => handleApprove(selectedOrder)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        Verify Stock & Approve
                      </Button>
                    </>
                  )}

                  {(selectedOrder.status === 'APPROVED' || selectedOrder.status === 'INVOICED') &&
                    !selectedOrder.isStockDeducted && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={actionLoading}
                        onClick={() => handleDispatch(selectedOrder)}
                        className="bg-red-700 hover:bg-red-800 text-white"
                      >
                        <Truck className="w-4 h-4 mr-1" />
                        Dispatch & Deduct Stock
                      </Button>
                    )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REJECTION REASON MODAL */}
      {showRejectModal && selectedOrder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-white rounded-xl shadow-xl max-w-md w-full p-5 space-y-4 border border-slate-200"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Reject Order {selectedOrder.orderNumber}
            </h3>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mandatory Rejection Reason *
              </label>
              <textarea
                required
                minLength={3}
                rows={3}
                placeholder="e.g. Insufficient finished goods stock or credit limit hold..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowRejectModal(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={actionLoading}
                className="bg-red-700 hover:bg-red-800 text-white"
              >
                Confirm Rejection
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
