import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  Clock,
  PackageCheck,
  Trash2,
  PlusCircle,
  Eye,
  X,
  RefreshCw,
  Receipt,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { purchaseService } from '../../services/purchase.service';
import { SupplierService } from '../../services/supplier.service';
import { RawMaterialService } from '../../services/rawMaterial.service';
import { PurchaseOrder } from '../../types/inventory';
import { Supplier, RawMaterial } from '../../types/masterData';

export const PurchasesPage: React.FC = () => {
  // State
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [supplierFilter, setSupplierFilter] = useState<string>('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [showViewModal, setShowViewModal] = useState<boolean>(false);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);

  // Notification
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [postingId, setPostingId] = useState<string | null>(null);

  // New PO Form state
  const [formData, setFormData] = useState({
    supplierId: '',
    supplierInvoiceNo: '',
    orderDate: new Date().toISOString().split('T')[0],
    deliveryDate: '',
    notes: '',
    items: [
      {
        rawMaterialId: '',
        quantity: 1,
        unit: 'KG',
        unitPrice: 0,
        taxRate: 5.0,
      },
    ],
  });

  const fetchPurchases = useCallback(async () => {
    try {
      setLoading(true);
      const res = await purchaseService.listPurchases({
        supplierId: supplierFilter || undefined,
        status: statusFilter || undefined,
        search: searchTerm || undefined,
        limit: 50,
      });
      setPurchases(res.data);
    } catch (err: any) {
      console.error('Failed to load purchase orders:', err);
    } finally {
      setLoading(false);
    }
  }, [supplierFilter, statusFilter, searchTerm]);

  const fetchLookups = async () => {
    try {
      const [supData, rmData] = await Promise.all([
        SupplierService.list(),
        RawMaterialService.list(),
      ]);
      setSuppliers(supData);
      setRawMaterials(rmData);
    } catch (err) {
      console.error('Failed to load suppliers/materials:', err);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  useEffect(() => {
    fetchLookups();
  }, []);

  // Add line item
  const handleAddItem = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          rawMaterialId: '',
          quantity: 1,
          unit: 'KG',
          unitPrice: 0,
          taxRate: 5.0,
        },
      ],
    }));
  };

  // Remove line item
  const handleRemoveItem = (index: number) => {
    if (formData.items.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  // Update line item
  const handleItemChange = (index: number, field: string, value: any) => {
    const updated = [...formData.items];
    const target = { ...updated[index], [field]: value };

    if (field === 'rawMaterialId') {
      const found = rawMaterials.find((r) => r.id === value);
      if (found) {
        target.unit = found.unit;
        target.unitPrice = Number(found.purchaseRate);
      }
    }

    updated[index] = target;
    setFormData((prev) => ({ ...prev, items: updated }));
  };

  // Calculated totals for form
  const formCalculations = React.useMemo(() => {
    let subtotal = 0;
    let taxTotal = 0;

    formData.items.forEach((item) => {
      const lineSubtotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
      const lineTax = lineSubtotal * ((Number(item.taxRate) || 0) / 100);
      subtotal += lineSubtotal;
      taxTotal += lineTax;
    });

    return {
      subtotal: parseFloat(subtotal.toFixed(2)),
      taxTotal: parseFloat(taxTotal.toFixed(2)),
      grandTotal: parseFloat((subtotal + taxTotal).toFixed(2)),
    };
  }, [formData.items]);

  // Handle Form Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSubmitting(true);

    try {
      if (!formData.supplierId) {
        throw new Error('Please select a supplier.');
      }

      if (formData.items.some((i) => !i.rawMaterialId || Number(i.quantity) <= 0)) {
        throw new Error('All line items must have a raw material selected and quantity > 0.');
      }

      await purchaseService.createPurchase({
        supplierId: formData.supplierId,
        supplierInvoiceNo: formData.supplierInvoiceNo || undefined,
        orderDate: formData.orderDate,
        deliveryDate: formData.deliveryDate || undefined,
        notes: formData.notes || undefined,
        items: formData.items.map((i) => ({
          rawMaterialId: i.rawMaterialId,
          quantity: parseFloat(i.quantity.toString()),
          unit: i.unit,
          unitPrice: parseFloat(i.unitPrice.toString()),
          taxRate: parseFloat(i.taxRate.toString()),
        })),
      });

      setSuccessMessage('Purchase entry created successfully.');
      setShowCreateModal(false);
      setFormData({
        supplierId: '',
        supplierInvoiceNo: '',
        orderDate: new Date().toISOString().split('T')[0],
        deliveryDate: '',
        notes: '',
        items: [{ rawMaterialId: '', quantity: 1, unit: 'KG', unitPrice: 0, taxRate: 5.0 }],
      });
      fetchPurchases();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to create purchase');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Post to Inventory
  const handlePostToInventory = async (po: PurchaseOrder) => {
    if (!window.confirm(`Post Purchase Order ${po.poNumber} to inventory stock ledger? This will permanently increment raw material balances and generate stock movements.`)) {
      return;
    }

    setPostingId(po.id);
    setErrorMessage('');
    try {
      const res = await purchaseService.postToInventory(po.id);
      setSuccessMessage(`Order ${po.poNumber} posted to inventory ledger! ${res.movements.length} stock receipts recorded.`);
      fetchPurchases();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to post purchase to inventory');
    } finally {
      setPostingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Purchase & Vendor Bills"
        subtitle="Manage raw material purchase entries, calculate GST, and post receipts directly to the inventory stock ledger."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setErrorMessage('');
              setShowCreateModal(true);
            }}
            className="bg-red-700 hover:bg-red-800 text-white"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Create Purchase Entry
          </Button>
        }
      />

      {/* Notifications */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-emerald-800 text-sm">
          <div className="flex items-center">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 mr-2 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage('')} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between text-red-800 text-sm">
          <span>{errorMessage}</span>
          <button onClick={() => setErrorMessage('')} className="text-red-600 hover:text-red-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <Card className="p-4 border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search PO#, Invoice#, Vendor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>

            {/* Supplier Filter */}
            <select
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              <option value="">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="RECEIVED">Received & Posted</option>
            </select>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchPurchases}
            className="text-xs text-slate-600"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Refresh
          </Button>
        </div>
      </Card>

      {/* Purchases Data Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">PO Number</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Vendor Bill #</th>
                <th className="py-3 px-4">Order Date</th>
                <th className="py-3 px-4 text-center">Items</th>
                <th className="py-3 px-4 text-right">Subtotal</th>
                <th className="py-3 px-4 text-right">Tax (GST)</th>
                <th className="py-3 px-4 text-right">Grand Total</th>
                <th className="py-3 px-4 text-center">Inventory Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
                    Loading purchase records...
                  </td>
                </tr>
              ) : purchases.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No purchase orders found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                purchases.map((po) => {
                  const subtotalNum = Number(po.subtotal);
                  const taxNum = Number(po.taxTotal);
                  const totalNum = Number(po.totalAmount);

                  return (
                    <tr key={po.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded">
                          {po.poNumber}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{po.supplier?.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {po.supplier?.gstin ? `GST: ${po.supplier.gstin}` : po.supplier?.state}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono">
                        {po.supplierInvoiceNo || '-'}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {new Date(po.orderDate).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full font-medium">
                          {po.items?.length || 0}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-700">
                        ${subtotalNum.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        ${taxNum.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        ${totalNum.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {po.isPostedToInventory ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Posted to Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Pending Receipt
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            title="View Purchase Details"
                            onClick={() => {
                              setSelectedOrder(po);
                              setShowViewModal(true);
                            }}
                            className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {!po.isPostedToInventory && (
                            <button
                              title="Post Received Quantities to Stock Ledger"
                              disabled={postingId === po.id}
                              onClick={() => handlePostToInventory(po)}
                              className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded transition-colors flex items-center gap-1"
                            >
                              {postingId === po.id ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                <PackageCheck className="w-3 h-3" />
                              )}
                              Post Stock
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: CREATE PURCHASE ORDER                                  */}
      {/* ------------------------------------------------------------- */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full overflow-hidden border border-slate-200 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50 flex-shrink-0">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-red-700" />
                New Purchase Entry
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 overflow-y-auto space-y-4 flex-1">
              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                  {errorMessage}
                </div>
              )}

              {/* Supplier & Header details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Supplier *</label>
                  <select
                    required
                    value={formData.supplierId}
                    onChange={(e) => setFormData((prev) => ({ ...prev, supplierId: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                  >
                    <option value="">-- Select Vendor --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.state})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vendor Invoice #</label>
                  <input
                    type="text"
                    placeholder="e.g. INV-9042"
                    value={formData.supplierInvoiceNo}
                    onChange={(e) => setFormData((prev) => ({ ...prev, supplierInvoiceNo: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Order Date</label>
                  <input
                    type="date"
                    required
                    value={formData.orderDate}
                    onChange={(e) => setFormData((prev) => ({ ...prev, orderDate: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                    Raw Material Line Items
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs text-red-700 hover:text-red-800 font-semibold flex items-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Add Row
                  </button>
                </div>

                <div className="p-3 space-y-2">
                  {formData.items.map((item, idx) => {
                    const lineSub = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
                    const lineTax = lineSub * ((Number(item.taxRate) || 0) / 100);
                    const lineGrand = lineSub + lineTax;

                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2 items-center bg-slate-50/70 p-2 rounded-lg border border-slate-200 text-xs"
                      >
                        <div className="col-span-4">
                          <select
                            required
                            value={item.rawMaterialId}
                            onChange={(e) => handleItemChange(idx, 'rawMaterialId', e.target.value)}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-red-600"
                          >
                            <option value="">-- Choose Material --</option>
                            {rawMaterials.map((rm) => (
                              <option key={rm.id} value={rm.id}>
                                {rm.name} ({rm.category})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            required
                            placeholder="Qty"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-red-600 font-mono"
                          />
                        </div>

                        <div className="col-span-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            required
                            placeholder="Rate ($)"
                            value={item.unitPrice}
                            onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-red-600 font-mono"
                          />
                        </div>

                        <div className="col-span-1">
                          <input
                            type="number"
                            step="0.1"
                            placeholder="GST%"
                            value={item.taxRate}
                            onChange={(e) => handleItemChange(idx, 'taxRate', e.target.value)}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-red-600 font-mono"
                          />
                        </div>

                        <div className="col-span-2 text-right font-mono font-bold text-slate-800">
                          ${lineGrand.toFixed(2)}
                        </div>

                        <div className="col-span-1 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={formData.items.length <= 1}
                            className="text-slate-400 hover:text-red-600 disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Calculations Summary Panel */}
              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-xs text-slate-600">
                  <label className="block font-medium mb-1">Remarks / Quality Notes:</label>
                  <input
                    type="text"
                    placeholder="e.g. Standard lab test passed. Bulk shipment."
                    value={formData.notes}
                    onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                    className="w-64 px-2.5 py-1 border border-slate-300 rounded text-xs"
                  />
                </div>

                <div className="space-y-1 text-right text-xs">
                  <div className="text-slate-600">
                    Subtotal: <span className="font-mono font-medium">${formCalculations.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="text-slate-600">
                    Tax Amount (GST): <span className="font-mono font-medium">${formCalculations.taxTotal.toFixed(2)}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 border-t border-slate-200 pt-1">
                    Grand Total:{' '}
                    <span className="font-mono text-red-700">${formCalculations.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 flex-shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={submitting}
                  className="bg-red-700 hover:bg-red-800 text-white"
                >
                  {submitting ? 'Saving...' : 'Save Purchase Entry'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: VIEW PURCHASE DETAILS                                  */}
      {/* ------------------------------------------------------------- */}
      {showViewModal && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Purchase Order: <span className="font-mono text-red-700">{selectedOrder.poNumber}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Created on {new Date(selectedOrder.orderDate).toLocaleDateString()} by{' '}
                  {selectedOrder.createdBy?.name || 'Administrator'}
                </p>
              </div>
              <button
                onClick={() => setShowViewModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block uppercase tracking-wider text-[10px]">Vendor Supplier</span>
                  <span className="font-bold text-slate-800 text-sm">{selectedOrder.supplier?.name}</span>
                  <span className="block text-slate-500 font-mono mt-0.5">
                    State: {selectedOrder.supplier?.state} | GSTIN: {selectedOrder.supplier?.gstin || 'N/A'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block uppercase tracking-wider text-[10px]">Inventory Status</span>
                  <div className="mt-1">
                    {selectedOrder.isPostedToInventory ? (
                      <Badge variant="success">Posted to Stock Ledger</Badge>
                    ) : (
                      <Badge variant="warning">Draft / Pending Intake</Badge>
                    )}
                  </div>
                  <span className="block text-slate-500 text-[11px] mt-1">
                    Vendor Bill: {selectedOrder.supplierInvoiceNo || 'N/A'}
                  </span>
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3 text-right">Quantity</th>
                      <th className="py-2.5 px-3 text-right">Unit Rate</th>
                      <th className="py-2.5 px-3 text-right">GST %</th>
                      <th className="py-2.5 px-3 text-right">Total ($)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.items?.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3">
                          <span className="font-semibold text-slate-800">{item.rawMaterial?.name}</span>
                          <span className="block text-[10px] text-slate-400 font-mono">
                            {item.rawMaterial?.code}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          {Number(item.quantity).toLocaleString()} {item.unit}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          ${Number(item.unitPrice).toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-500">
                          {Number(item.taxRate)}%
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                          ${Number(item.totalAmount).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Summary values */}
              <div className="flex justify-end pt-2 text-xs space-y-1 text-right">
                <div>
                  <div className="text-slate-500">
                    Subtotal: <span className="font-mono text-slate-700">${Number(selectedOrder.subtotal).toFixed(2)}</span>
                  </div>
                  <div className="text-slate-500">
                    Tax (GST): <span className="font-mono text-slate-700">${Number(selectedOrder.taxTotal).toFixed(2)}</span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 border-t border-slate-200 pt-1 mt-1">
                    Total Amount:{' '}
                    <span className="font-mono text-red-700">${Number(selectedOrder.totalAmount).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowViewModal(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
