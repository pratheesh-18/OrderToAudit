import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Search,
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  Truck,
  UserCheck,
  History,
  CloudUpload,
  AlertTriangle,
  X,
  Tag,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { CustomerService } from '../../services/customer.service';
import { salesOrderService } from '../../services/salesOrder.service';
import { Customer } from '../../types/masterData';
import {
  CustomerPricingProduct,
  SalesOrder,
  SalesOrderStatus,
} from '../../types/salesOrder';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { offlineOrdersDb, OfflineQueuedOrder } from '../../utils/offlineOrdersDb';

const generateClientId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `so-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
};

export const SalesmanOrderPage: React.FC = () => {
  const isOnline = useNetworkStatus();

  const [activeTab, setActiveTab] = useState<'new' | 'orders' | 'customer_history' | 'offline'>('new');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerSearch, setCustomerSearch] = useState<string>('');

  const [products, setProducts] = useState<CustomerPricingProduct[]>([]);
  const [productSearch, setProductSearch] = useState<string>('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [clientRequestId, setClientRequestId] = useState<string>(generateClientId);

  const [myOrders, setMyOrders] = useState<SalesOrder[]>([]);
  const [historyCustomerId, setHistoryCustomerId] = useState<string>('');
  const [customerOrders, setCustomerOrders] = useState<SalesOrder[]>([]);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<SalesOrder | null>(null);

  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedOrder[]>([]);
  const [syncing, setSyncing] = useState<boolean>(false);

  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(false);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Load offline queue
  const refreshOfflineQueue = useCallback(async () => {
    try {
      const queued = await offlineOrdersDb.getPendingOrders();
      setOfflineQueue(queued);
    } catch {
      // IndexedDB unavailable
    }
  }, []);

  // Load customers (with offline cache fallback)
  useEffect(() => {
    const loadCustomers = async () => {
      try {
        const list = await CustomerService.list(undefined, undefined, undefined, true);
        setCustomers(list);
        await offlineOrdersDb.setCache('customers', list).catch(() => {});
        if (list.length > 0 && !selectedCustomerId) {
          setSelectedCustomerId(list[0].id);
          setHistoryCustomerId(list[0].id);
        }
      } catch {
        const cached = await offlineOrdersDb.getCache<Customer[]>('customers').catch(() => null);
        if (cached && cached.length > 0) {
          setCustomers(cached);
          if (!selectedCustomerId) {
            setSelectedCustomerId(cached[0].id);
            setHistoryCustomerId(cached[0].id);
          }
        }
      }
    };
    loadCustomers();
    refreshOfflineQueue();
  }, [refreshOfflineQueue, selectedCustomerId]);

  // Load customer-specific product pricing when customer changes
  useEffect(() => {
    if (!selectedCustomerId) return;
    const loadPricing = async () => {
      setLoadingCatalog(true);
      try {
        const res = await salesOrderService.getCustomerPricing(selectedCustomerId);
        setProducts(res.products);
        await offlineOrdersDb.setCache(`pricing_${selectedCustomerId}`, res.products).catch(() => {});
      } catch {
        const cached = await offlineOrdersDb
          .getCache<CustomerPricingProduct[]>(`pricing_${selectedCustomerId}`)
          .catch(() => null);
        if (cached) setProducts(cached);
      } finally {
        setLoadingCatalog(false);
      }
    };
    loadPricing();
  }, [selectedCustomerId]);

  // Load salesman's orders
  const fetchMyOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res = await salesOrderService.listOrders({ limit: 50 });
      setMyOrders(res.data);
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'orders') {
      fetchMyOrders();
    }
  }, [activeTab, fetchMyOrders]);

  // Load customer-wise sales history
  useEffect(() => {
    if (activeTab !== 'customer_history' || !historyCustomerId) return;
    const loadHistory = async () => {
      setLoadingOrders(true);
      try {
        const res = await salesOrderService.listOrders({ customerId: historyCustomerId, limit: 50 });
        setCustomerOrders(res.data);
      } catch (err) {
        console.error('Failed to load customer history:', err);
      } finally {
        setLoadingOrders(false);
      }
    };
    loadHistory();
  }, [activeTab, historyCustomerId]);

  // Sync offline orders when online
  const syncOfflineOrders = useCallback(async () => {
    if (!isOnline || syncing) return;
    const queued = await offlineOrdersDb.getPendingOrders().catch(() => []);
    if (queued.length === 0) return;

    setSyncing(true);
    let syncedCount = 0;

    for (const item of queued) {
      try {
        await salesOrderService.createOrder(item.payload);
        await offlineOrdersDb.removePendingOrder(item.clientRequestId);
        syncedCount += 1;
      } catch (err: any) {
        // Keep in queue with error message
        await offlineOrdersDb.savePendingOrder({
          ...item,
          syncError: err.response?.data?.message || err.message || 'Sync failed',
        });
      }
    }

    await refreshOfflineQueue();
    setSyncing(false);

    if (syncedCount > 0) {
      setSuccessMsg(`Synced ${syncedCount} offline order(s) to the server successfully.`);
      fetchMyOrders();
    }
  }, [isOnline, syncing, refreshOfflineQueue, fetchMyOrders]);

  useEffect(() => {
    if (isOnline && offlineQueue.length > 0) {
      syncOfflineOrders();
    }
  }, [isOnline, offlineQueue.length, syncOfflineOrders]);

  // Filtered lists
  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customers;
    const q = customerSearch.toLowerCase();
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return products;
    const q = productSearch.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  // Order totals calculation
  const cartSummary = useMemo(() => {
    let subtotal = 0;
    let taxTotal = 0;
    let itemCount = 0;
    const selectedItems: { product: CustomerPricingProduct; quantity: number }[] = [];

    for (const prod of products) {
      const qty = quantities[prod.id] || 0;
      if (qty > 0) {
        itemCount += 1;
        const lineSub = qty * prod.effectivePrice;
        const lineTax = lineSub * (prod.gstRate / 100);
        subtotal += lineSub;
        taxTotal += lineTax;
        selectedItems.push({ product: prod, quantity: qty });
      }
    }

    return {
      itemCount,
      subtotal: Number(subtotal.toFixed(2)),
      taxTotal: Number(taxTotal.toFixed(2)),
      totalAmount: Number((subtotal + taxTotal).toFixed(2)),
      selectedItems,
    };
  }, [products, quantities]);

  const adjustQty = (productId: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[productId] || 0) + delta);
      return { ...prev, [productId]: next };
    });
  };

  const setExactQty = (productId: string, val: string) => {
    const parsed = parseFloat(val);
    setQuantities((prev) => ({
      ...prev,
      [productId]: isNaN(parsed) || parsed < 0 ? 0 : parsed,
    }));
  };

  const handleSubmitOrder = async () => {
    setErrorMsg('');
    setSuccessMsg('');

    if (!selectedCustomerId) {
      setErrorMsg('Please select a customer first.');
      return;
    }
    if (cartSummary.selectedItems.length === 0) {
      setErrorMsg('Please enter quantity for at least one product.');
      return;
    }

    const payload = {
      customerId: selectedCustomerId,
      clientRequestId,
      expectedDeliveryDate: expectedDeliveryDate || undefined,
      notes: notes || undefined,
      items: cartSummary.selectedItems.map((i) => ({
        productId: i.product.id,
        quantity: i.quantity,
      })),
    };

    setSubmitting(true);
    const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

    const saveOfflineFallback = async () => {
      await offlineOrdersDb.savePendingOrder({
        clientRequestId,
        payload,
        customerName: selectedCustomer?.name || 'Customer',
        itemCount: cartSummary.itemCount,
        estimatedTotal: cartSummary.totalAmount,
        createdAt: new Date().toISOString(),
      });
      await refreshOfflineQueue();
      setQuantities({});
      setNotes('');
      setExpectedDeliveryDate('');
      setClientRequestId(generateClientId());
      setSuccessMsg(
        'Offline mode: Order saved locally in IndexedDB and will auto-sync when connectivity returns.'
      );
    };

    try {
      if (!isOnline) {
        await saveOfflineFallback();
        return;
      }

      const res = await salesOrderService.createOrder(payload);
      setQuantities({});
      setNotes('');
      setExpectedDeliveryDate('');
      setClientRequestId(generateClientId());
      setSuccessMsg(
        res.isDuplicate
          ? `Order ${res.order.orderNumber} was already recorded.`
          : `Order ${res.order.orderNumber} submitted for Admin verification!`
      );
    } catch (err: any) {
      // If network error (no response), save offline automatically
      if (!err.response) {
        await saveOfflineFallback();
      } else {
        setErrorMsg(err.response?.data?.message || err.message || 'Failed to submit order.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (status: SalesOrderStatus) => {
    switch (status) {
      case 'PENDING':
        return <Badge variant="warning">Pending Approval</Badge>;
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

  return (
    <div className="space-y-4 pb-28 sm:pb-8 max-w-5xl mx-auto">
      <PageHeader
        title="Field Sales Ordering"
        subtitle="Fast mobile-first order capture with automatic customer pricing and offline sync."
        actions={
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? 'Online' : 'Offline Mode'}
            </span>
            {offlineQueue.length > 0 && isOnline && (
              <Button
                variant="outline"
                size="sm"
                onClick={syncOfflineOrders}
                disabled={syncing}
                className="text-xs border-amber-300 text-amber-800 bg-amber-50"
              >
                <CloudUpload className="w-3.5 h-3.5 mr-1" />
                {syncing ? 'Syncing...' : `Sync (${offlineQueue.length})`}
              </Button>
            )}
          </div>
        }
      />

      {/* Alerts */}
      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')} className="text-emerald-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg('')} className="text-red-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile-First Navigation Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
        <button
          onClick={() => setActiveTab('new')}
          className={`py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'new' ? 'bg-red-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          New Order
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'orders' ? 'bg-red-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock className="w-4 h-4" />
          Order History
        </button>
        <button
          onClick={() => setActiveTab('customer_history')}
          className={`py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'customer_history'
              ? 'bg-red-700 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-4 h-4" />
          Customer Sales
        </button>
        <button
          onClick={() => setActiveTab('offline')}
          className={`py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'offline' ? 'bg-red-700 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CloudUpload className="w-4 h-4" />
          Offline ({offlineQueue.length})
        </button>
      </div>

      {/* TAB 1: NEW ORDER (< 1 MINUTE ENTRY) */}
      {activeTab === 'new' && (
        <div className="space-y-4">
          {/* Customer Selection */}
          <Card className="p-4 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-red-700" />
                1. Select Customer
              </label>
              <span className="text-[11px] text-slate-500">Customer-specific rates apply automatically</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter customers by name or code..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-1 focus:ring-red-600 focus:outline-none"
                />
              </div>

              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-medium bg-white focus:ring-1 focus:ring-red-600 focus:outline-none"
              >
                {filteredCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.customerType} • {c.state})
                  </option>
                ))}
              </select>
            </div>
          </Card>

          {/* Product Selection */}
          <Card className="p-4 border border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                2. Tap Quantities
              </label>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
                />
              </div>
            </div>

            {loadingCatalog ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-red-600" />
                Loading configured customer price list...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredProducts.map((prod) => {
                  const qty = quantities[prod.id] || 0;
                  const lineTotal = qty * prod.effectivePrice * (1 + prod.gstRate / 100);

                  return (
                    <div
                      key={prod.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        qty > 0
                          ? 'border-red-500 bg-red-50/30 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm text-slate-900">{prod.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {prod.sku} • {prod.packSize} • GST {prod.gstRate}%
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono font-bold text-sm text-red-700">
                            ${prod.effectivePrice.toFixed(2)}
                            <span className="text-[10px] text-slate-500 font-normal">/{prod.unit}</span>
                          </div>
                          {prod.isCustomPrice && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              <Tag className="w-2.5 h-2.5" />
                              Custom Rate
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-medium ${
                            prod.currentStock > 0 ? 'text-slate-500' : 'text-red-600 font-semibold'
                          }`}
                        >
                          Stock: {prod.currentStock} {prod.unit}
                        </span>

                        {/* Touch-friendly Quantity Stepper */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustQty(prod.id, -1)}
                            className="w-9 h-9 rounded-lg border border-slate-300 bg-white flex items-center justify-center text-slate-700 active:bg-slate-100"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={qty || ''}
                            placeholder="0"
                            onChange={(e) => setExactQty(prod.id, e.target.value)}
                            className="w-16 h-9 text-center border border-slate-300 rounded-lg text-sm font-bold font-mono focus:ring-1 focus:ring-red-600 focus:outline-none bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => adjustQty(prod.id, 1)}
                            className="w-9 h-9 rounded-lg bg-red-700 text-white flex items-center justify-center active:bg-red-800"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {qty > 0 && (
                        <div className="mt-2 pt-2 border-t border-red-200/60 flex justify-between text-xs">
                          <span className="text-slate-600">Line Total (incl. GST):</span>
                          <span className="font-mono font-bold text-slate-900">${lineTotal.toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Delivery & Notes */}
          <Card className="p-4 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Requested Delivery Date (Optional)
              </label>
              <input
                type="date"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Order Notes / Delivery Instructions
              </label>
              <input
                type="text"
                placeholder="e.g. Morning delivery before 10 AM"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
          </Card>

          {/* Sticky Mobile Summary & Submit Bar */}
          <div className="fixed bottom-0 left-0 right-0 lg:static z-30 bg-white border-t lg:border border-slate-200 lg:rounded-xl p-4 shadow-lg lg:shadow-sm">
            <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center justify-between sm:justify-start gap-6 text-xs">
                <div>
                  <span className="text-slate-500 block">Items ({cartSummary.itemCount})</span>
                  <span className="font-mono font-semibold text-slate-800">
                    Sub: ${cartSummary.subtotal.toFixed(2)} + GST ${cartSummary.taxTotal.toFixed(2)}
                  </span>
                </div>
                <div className="text-right sm:text-left">
                  <span className="text-slate-500 block">Order Total</span>
                  <span className="text-lg font-extrabold font-mono text-red-700">
                    ${cartSummary.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={submitting || cartSummary.itemCount === 0}
                onClick={handleSubmitOrder}
                className="w-full sm:w-auto bg-red-700 hover:bg-red-800 text-white font-semibold py-3 px-6"
              >
                {submitting
                  ? 'Submitting...'
                  : isOnline
                    ? 'Submit Sales Order'
                    : 'Save Order Offline'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY ORDERS & STATUS */}
      {activeTab === 'orders' && (
        <Card className="overflow-hidden border border-slate-200">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Submitted Sales Orders
            </h3>
            <Button variant="outline" size="sm" onClick={fetchMyOrders} className="text-xs">
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Refresh
            </Button>
          </div>
          {loadingOrders ? (
            <div className="py-12 text-center text-slate-400 text-xs">Loading orders...</div>
          ) : myOrders.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">No orders submitted yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {myOrders.map((order) => (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrderDetail(order)}
                  className="p-4 hover:bg-slate-50 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-red-700">{order.orderNumber}</span>
                      {renderStatusBadge(order.status)}
                    </div>
                    <div className="text-sm font-semibold text-slate-800 mt-1">{order.customer?.name}</div>
                    <div className="text-xs text-slate-500">
                      {new Date(order.orderDate).toLocaleDateString()} • {order.items?.length || 0} item(s)
                    </div>
                    {order.rejectionReason && (
                      <div className="text-xs text-red-700 mt-1 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" />
                        Reason: {order.rejectionReason}
                      </div>
                    )}
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-base font-extrabold font-mono text-slate-900">
                      ${Number(order.totalAmount).toFixed(2)}
                    </div>
                    {order.isStockDeducted && (
                      <span className="text-[11px] text-emerald-700 inline-flex items-center gap-1">
                        <Truck className="w-3 h-3" /> Stock Dispatched
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: CUSTOMER-WISE SALES HISTORY */}
      {activeTab === 'customer_history' && (
        <div className="space-y-4">
          <Card className="p-4 border border-slate-200">
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
              Select Customer to View Sales History
            </label>
            <select
              value={historyCustomerId}
              onChange={(e) => setHistoryCustomerId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </Card>

          <Card className="overflow-hidden border border-slate-200">
            {loadingOrders ? (
              <div className="py-10 text-center text-slate-400 text-xs">Loading customer sales history...</div>
            ) : customerOrders.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                No previous orders found for this customer.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {customerOrders.map((order) => (
                  <div
                    key={order.id}
                    onClick={() => setSelectedOrderDetail(order)}
                    className="p-4 hover:bg-slate-50 cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-red-700">{order.orderNumber}</span>
                        {renderStatusBadge(order.status)}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {new Date(order.orderDate).toLocaleDateString()} • {order.items?.length} line item(s)
                      </div>
                    </div>
                    <div className="font-mono font-bold text-sm text-slate-900">
                      ${Number(order.totalAmount).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 4: OFFLINE OUTBOX */}
      {activeTab === 'offline' && (
        <Card className="p-4 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase">Offline Queued Orders (IndexedDB)</h3>
              <p className="text-xs text-slate-500">
                Captured offline without signal. Automatically syncs when internet connectivity returns.
              </p>
            </div>
            {offlineQueue.length > 0 && isOnline && (
              <Button variant="primary" size="sm" onClick={syncOfflineOrders} disabled={syncing}>
                <CloudUpload className="w-4 h-4 mr-1.5" />
                {syncing ? 'Syncing...' : 'Sync All Now'}
              </Button>
            )}
          </div>

          {offlineQueue.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">No pending offline orders in queue.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {offlineQueue.map((q) => (
                <div key={q.clientRequestId} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{q.customerName}</div>
                    <div className="text-slate-500">
                      {q.itemCount} item(s) • Saved {new Date(q.createdAt).toLocaleString()}
                    </div>
                    {q.syncError && <div className="text-red-600 mt-0.5">Error: {q.syncError}</div>}
                  </div>
                  <div className="font-mono font-bold text-slate-900">${q.estimatedTotal.toFixed(2)}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ORDER DETAIL MODAL */}
      {selectedOrderDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-mono">{selectedOrderDetail.orderNumber}</h3>
                <p className="text-xs text-slate-500">{selectedOrderDetail.customer?.name}</p>
              </div>
              <button onClick={() => setSelectedOrderDetail(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="flex items-center justify-between">
                {renderStatusBadge(selectedOrderDetail.status)}
                <span className="font-mono font-bold text-base text-red-700">
                  ${Number(selectedOrderDetail.totalAmount).toFixed(2)}
                </span>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                {selectedOrderDetail.items?.map((item) => (
                  <div key={item.id} className="p-2.5 flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-slate-800">{item.product?.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {Number(item.quantity)} {item.unit} × ${Number(item.unitPrice).toFixed(2)} (GST {Number(item.gstRate)}%)
                      </div>
                    </div>
                    <div className="font-mono font-bold">${Number(item.lineTotal).toFixed(2)}</div>
                  </div>
                ))}
              </div>

              {selectedOrderDetail.statusHistory && selectedOrderDetail.statusHistory.length > 0 && (
                <div>
                  <h4 className="font-bold text-slate-700 uppercase text-[10px] mb-2">Status History</h4>
                  <div className="space-y-2">
                    {selectedOrderDetail.statusHistory.map((h) => (
                      <div key={h.id} className="p-2 bg-slate-50 rounded border border-slate-200">
                        <div className="flex justify-between font-semibold">
                          <span>{h.toStatus}</span>
                          <span className="text-slate-400 font-normal">
                            {new Date(h.changedAt).toLocaleString()}
                          </span>
                        </div>
                        {h.reason && <p className="text-slate-600 mt-0.5">{h.reason}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
