import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  Package,
  Boxes,
  AlertTriangle,
  PlusCircle,
  SlidersHorizontal,
  History,
  Search,
  RefreshCw,
  CheckCircle2,
  X,
  FileCheck2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { inventoryService } from '../../services/inventory.service';
import { RawMaterialService } from '../../services/rawMaterial.service';
import { ProductService } from '../../services/product.service';
import { StockSummaryItem, StockMetrics } from '../../types/inventory';
import { RawMaterial, Product } from '../../types/masterData';

export const InventorySummaryPage: React.FC = () => {
  const navigate = useNavigate();

  // State
  const [items, setItems] = useState<StockSummaryItem[]>([]);
  const [metrics, setMetrics] = useState<StockMetrics>({
    rawMaterialValuation: 0,
    packagingValuation: 0,
    finishedGoodsValuation: 0,
    totalValuation: 0,
    totalItems: 0,
    lowStockCount: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'All' | 'Raw Materials' | 'Packaging' | 'Finished Goods' | 'Low Stock'>('All');

  // Master lists for modals
  const [rawMaterialsList, setRawMaterialsList] = useState<RawMaterial[]>([]);
  const [productsList, setProductsList] = useState<Product[]>([]);

  // Modal States
  const [showOpeningModal, setShowOpeningModal] = useState<boolean>(false);
  const [showAdjustModal, setShowAdjustModal] = useState<boolean>(false);
  const [showReconModal, setShowReconModal] = useState<boolean>(false);
  const [reconData, setReconData] = useState<any | null>(null);
  const [reconLoading, setReconLoading] = useState<boolean>(false);

  // Form states
  const [openingForm, setOpeningForm] = useState({
    itemType: 'RAW_MATERIAL' as 'RAW_MATERIAL' | 'PRODUCT',
    itemId: '',
    quantity: '',
    unit: '',
    unitRate: '',
    referenceDocument: 'OP-STOCK-BAL',
    description: '',
  });

  const [adjustForm, setAdjustForm] = useState({
    itemType: 'RAW_MATERIAL' as 'RAW_MATERIAL' | 'PRODUCT',
    itemId: '',
    adjustmentType: 'INCREASE' as 'INCREASE' | 'DECREASE',
    quantity: '',
    unit: '',
    reason: 'Physical count discrepancy identified during floor inspection',
    referenceDocument: 'ADJ-AUDIT',
  });

  const [formSubmitting, setFormSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');

  const fetchStockData = useCallback(async () => {
    try {
      setLoading(true);
      const isLowStockTab = activeTab === 'Low Stock';
      const categoryParam =
        activeTab === 'Raw Materials' || activeTab === 'Packaging' || activeTab === 'Finished Goods'
          ? activeTab
          : undefined;

      const data = await inventoryService.getStockSummary(categoryParam, isLowStockTab);
      setItems(data.items);
      setMetrics(data.metrics);
    } catch (err: any) {
      console.error('Failed to load stock summary:', err);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  const fetchMasterLookups = async () => {
    try {
      const [rmData, prodData] = await Promise.all([
        RawMaterialService.list(),
        ProductService.list(),
      ]);
      setRawMaterialsList(rmData);
      setProductsList(prodData);
    } catch (err) {
      console.error('Failed to fetch lookup items', err);
    }
  };

  useEffect(() => {
    fetchStockData();
  }, [fetchStockData]);

  useEffect(() => {
    fetchMasterLookups();
  }, []);

  // Filter items by search
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.category.toLowerCase().includes(searchTerm.toLowerCase());

      return matchesSearch;
    });
  }, [items, searchTerm]);

  // Handle Opening Stock Submit
  const handleOpeningSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setFormSubmitting(true);

    try {
      if (!openingForm.itemId || !openingForm.quantity || Number(openingForm.quantity) <= 0) {
        throw new Error('Please select an item and provide a positive quantity.');
      }

      await inventoryService.recordOpeningStock({
        itemType: openingForm.itemType,
        itemId: openingForm.itemId,
        quantity: parseFloat(openingForm.quantity),
        unit: openingForm.unit,
        unitRate: openingForm.unitRate ? parseFloat(openingForm.unitRate) : undefined,
        referenceDocument: openingForm.referenceDocument,
        description: openingForm.description,
      });

      setSuccessMessage('Opening stock balance recorded into ledger successfully.');
      setShowOpeningModal(false);
      setOpeningForm({
        itemType: 'RAW_MATERIAL',
        itemId: '',
        quantity: '',
        unit: '',
        unitRate: '',
        referenceDocument: 'OP-STOCK-BAL',
        description: '',
      });
      fetchStockData();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to record opening stock');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Handle Stock Adjustment Submit
  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setFormSubmitting(true);

    try {
      if (!adjustForm.itemId || !adjustForm.quantity || Number(adjustForm.quantity) <= 0) {
        throw new Error('Please select an item and provide a positive adjustment quantity.');
      }

      await inventoryService.recordAdjustment({
        itemType: adjustForm.itemType,
        itemId: adjustForm.itemId,
        adjustmentType: adjustForm.adjustmentType,
        quantity: parseFloat(adjustForm.quantity),
        unit: adjustForm.unit,
        reason: adjustForm.reason,
        referenceDocument: adjustForm.referenceDocument,
      });

      setSuccessMessage('Stock adjustment posted to inventory ledger successfully.');
      setShowAdjustModal(false);
      setAdjustForm({
        itemType: 'RAW_MATERIAL',
        itemId: '',
        adjustmentType: 'INCREASE',
        quantity: '',
        unit: '',
        reason: 'Physical count discrepancy identified during floor inspection',
        referenceDocument: 'ADJ-AUDIT',
      });
      fetchStockData();
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || err.message || 'Failed to post stock adjustment');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Open Reconcile Dialog
  const handleOpenReconcile = async (item: StockSummaryItem) => {
    setReconLoading(true);
    setShowReconModal(true);
    setReconData(null);
    try {
      const data = await inventoryService.reconcileItem(item.itemType, item.id);
      setReconData(data);
    } catch (err: any) {
      console.error('Reconciliation error:', err);
    } finally {
      setReconLoading(false);
    }
  };

  // Helper to prefill unit on item selection
  const handleOpeningItemChange = (itemId: string) => {
    if (openingForm.itemType === 'RAW_MATERIAL') {
      const selected = rawMaterialsList.find((r) => r.id === itemId);
      setOpeningForm((prev) => ({
        ...prev,
        itemId,
        unit: selected?.unit || '',
        unitRate: selected ? selected.purchaseRate.toString() : '',
      }));
    } else {
      const selected = productsList.find((p) => p.id === itemId);
      setOpeningForm((prev) => ({
        ...prev,
        itemId,
        unit: selected?.unit || '',
        unitRate: selected ? selected.sellingPrice.toString() : '',
      }));
    }
  };

  const handleAdjustItemChange = (itemId: string) => {
    if (adjustForm.itemType === 'RAW_MATERIAL') {
      const selected = rawMaterialsList.find((r) => r.id === itemId);
      setAdjustForm((prev) => ({
        ...prev,
        itemId,
        unit: selected?.unit || '',
      }));
    } else {
      const selected = productsList.find((p) => p.id === itemId);
      setAdjustForm((prev) => ({
        ...prev,
        itemId,
        unit: selected?.unit || '',
      }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Inventory Stock Summary"
        subtitle="Comprehensive real-time inventory ledger balances across raw materials, packaging, and finished goods."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/inventory/ledger')}
              className="border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <History className="w-4 h-4 mr-1.5 text-slate-500" />
              Stock Movement Ledger
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setErrorMessage('');
                setShowAdjustModal(true);
              }}
              className="border-amber-300 text-amber-800 hover:bg-amber-50"
            >
              <SlidersHorizontal className="w-4 h-4 mr-1.5 text-amber-600" />
              Adjust Stock
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setErrorMessage('');
                setShowOpeningModal(true);
              }}
              className="bg-red-700 hover:bg-red-800 text-white"
            >
              <PlusCircle className="w-4 h-4 mr-1.5" />
              Record Opening Stock
            </Button>
          </div>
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

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-l-4 border-l-blue-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Raw Materials</p>
              <h3 className="text-2xl font-bold text-slate-800 mt-1">
                ${metrics.rawMaterialValuation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Ingredients & processing inputs</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
              <Layers className="w-6 h-6" />
            </div>
          </div>
        </Card>

        <Card className="p-5 border-l-4 border-l-purple-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Packaging Materials</p>
              <h3 className="text-2xl font-bold text-slate-800 mt-1">
                ${metrics.packagingValuation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Boxes, pouches & shippers</p>
            </div>
            <div className="p-3 bg-purple-50 rounded-lg text-purple-600">
              <Boxes className="w-6 h-6" />
            </div>
          </div>
        </Card>

        <Card className="p-5 border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Finished Goods</p>
              <h3 className="text-2xl font-bold text-slate-800 mt-1">
                ${metrics.finishedGoodsValuation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Warehouse saleable product stock</p>
            </div>
            <div className="p-3 bg-emerald-50 rounded-lg text-emerald-600">
              <Package className="w-6 h-6" />
            </div>
          </div>
        </Card>

        <Card className="p-5 border-l-4 border-l-red-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Low Stock Alerts</p>
              <h3 className="text-2xl font-bold text-red-600 mt-1">{metrics.lowStockCount}</h3>
              <p className="text-xs text-slate-500 mt-0.5">Items at or below reorder limit</p>
            </div>
            <div className="p-3 bg-red-50 rounded-lg text-red-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
        </Card>
      </div>

      {/* Category Tabs & Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg text-xs font-medium">
            {(['All', 'Raw Materials', 'Packaging', 'Finished Goods', 'Low Stock'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  activeTab === tab
                    ? 'bg-white text-red-700 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
                {tab === 'Low Stock' && metrics.lowStockCount > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 bg-red-100 text-red-700 rounded-full text-[10px]">
                    {metrics.lowStockCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by item name, SKU or code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-red-600 focus:border-red-600"
            />
          </div>
        </div>
      </Card>

      {/* Stock Summary Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Item & Code</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Current Stock</th>
                <th className="py-3 px-4 text-right">Reorder Level</th>
                <th className="py-3 px-4 text-right">Valuation Rate</th>
                <th className="py-3 px-4 text-right">Total Valuation</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
                    Loading real-time stock balances...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No inventory records match the current filters.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={`${item.itemType}-${item.id}`} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{item.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{item.code}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px]">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-medium">
                      <span className="text-slate-800 font-semibold">{item.currentStock.toLocaleString()}</span>{' '}
                      <span className="text-slate-500 text-[10px]">{item.unit}</span>
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 font-mono">
                      {item.reorderLevel.toLocaleString()} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 font-mono">
                      ${item.unitRate.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900 font-mono">
                      ${item.stockValuation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {item.status === 'OUT_OF_STOCK' ? (
                        <Badge variant="red">Out of Stock</Badge>
                      ) : item.status === 'LOW_STOCK' ? (
                        <Badge variant="warning">Low Stock</Badge>
                      ) : (
                        <Badge variant="success">In Stock</Badge>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          title="Reconcile against Ledger Movements"
                          onClick={() => handleOpenReconcile(item)}
                          className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        >
                          <FileCheck2 className="w-4 h-4" />
                        </button>
                        <button
                          title="View History in Ledger"
                          onClick={() => navigate(`/inventory/ledger?itemId=${item.id}&itemType=${item.itemType}`)}
                          className="p-1 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                        >
                          <History className="w-4 h-4" />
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

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: RECORD OPENING STOCK                                 */}
      {/* ------------------------------------------------------------- */}
      {showOpeningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-red-700" />
                Record Opening Stock
              </h3>
              <button
                onClick={() => setShowOpeningModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleOpeningSubmit} className="p-5 space-y-4">
              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                  {errorMessage}
                </div>
              )}

              {/* Item Type selection */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Stock Category</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpeningForm((prev) => ({ ...prev, itemType: 'RAW_MATERIAL', itemId: '', unit: '' }));
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg border ${
                      openingForm.itemType === 'RAW_MATERIAL'
                        ? 'bg-red-50 border-red-600 text-red-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Raw Material / Packaging
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpeningForm((prev) => ({ ...prev, itemType: 'PRODUCT', itemId: '', unit: '' }));
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg border ${
                      openingForm.itemType === 'PRODUCT'
                        ? 'bg-red-50 border-red-600 text-red-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Finished Good
                  </button>
                </div>
              </div>

              {/* Select Item */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select {openingForm.itemType === 'RAW_MATERIAL' ? 'Material' : 'Product'} *
                </label>
                <select
                  required
                  value={openingForm.itemId}
                  onChange={(e) => handleOpeningItemChange(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                >
                  <option value="">-- Choose item --</option>
                  {openingForm.itemType === 'RAW_MATERIAL'
                    ? rawMaterialsList.map((rm) => (
                        <option key={rm.id} value={rm.id}>
                          {rm.name} ({rm.code}) - {rm.unit}
                        </option>
                      ))
                    : productsList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku}) - {p.unit}
                        </option>
                      ))}
                </select>
              </div>

              {/* Quantity and Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Opening Quantity *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="e.g. 500"
                    value={openingForm.quantity}
                    onChange={(e) => setOpeningForm((prev) => ({ ...prev, quantity: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit of Measure</label>
                  <input
                    type="text"
                    required
                    readOnly
                    placeholder="Unit"
                    value={openingForm.unit}
                    className="w-full text-xs px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-slate-600 font-mono"
                  />
                </div>
              </div>

              {/* Rate & Reference Doc */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit Valuation Rate ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Rate"
                    value={openingForm.unitRate}
                    onChange={(e) => setOpeningForm((prev) => ({ ...prev, unitRate: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Document Reference</label>
                  <input
                    type="text"
                    placeholder="OP-STOCK-2026"
                    value={openingForm.referenceDocument}
                    onChange={(e) => setOpeningForm((prev) => ({ ...prev, referenceDocument: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Audit Note</label>
                <input
                  type="text"
                  placeholder="e.g. Annual audited warehouse stock count intake"
                  value={openingForm.description}
                  onChange={(e) => setOpeningForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-red-600 focus:outline-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowOpeningModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={formSubmitting}
                  className="bg-red-700 hover:bg-red-800 text-white"
                >
                  {formSubmitting ? 'Recording...' : 'Post to Ledger'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: STOCK ADJUSTMENT WITH AUDIT TRAIL                    */}
      {/* ------------------------------------------------------------- */}
      {showAdjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-amber-600" />
                Stock Adjustment
              </h3>
              <button
                onClick={() => setShowAdjustModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAdjustSubmit} className="p-5 space-y-4">
              {errorMessage && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs">
                  {errorMessage}
                </div>
              )}

              {/* Item Type selection */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Item Category</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustForm((prev) => ({ ...prev, itemType: 'RAW_MATERIAL', itemId: '', unit: '' }));
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg border ${
                      adjustForm.itemType === 'RAW_MATERIAL'
                        ? 'bg-amber-50 border-amber-500 text-amber-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Raw Material / Packaging
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustForm((prev) => ({ ...prev, itemType: 'PRODUCT', itemId: '', unit: '' }));
                    }}
                    className={`py-2 text-xs font-semibold rounded-lg border ${
                      adjustForm.itemType === 'PRODUCT'
                        ? 'bg-amber-50 border-amber-500 text-amber-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Finished Good
                  </button>
                </div>
              </div>

              {/* Select Item */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Select {adjustForm.itemType === 'RAW_MATERIAL' ? 'Material' : 'Product'} *
                </label>
                <select
                  required
                  value={adjustForm.itemId}
                  onChange={(e) => handleAdjustItemChange(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-none"
                >
                  <option value="">-- Choose item --</option>
                  {adjustForm.itemType === 'RAW_MATERIAL'
                    ? rawMaterialsList.map((rm) => (
                        <option key={rm.id} value={rm.id}>
                          {rm.name} ({rm.code}) - Stock: {rm.currentStock} {rm.unit}
                        </option>
                      ))
                    : productsList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku}) - Stock: {p.currentStock ?? 0} {p.unit}
                        </option>
                      ))}
                </select>
              </div>

              {/* Adjustment Direction: Increase vs Decrease */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Adjustment Action *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustForm((prev) => ({ ...prev, adjustmentType: 'INCREASE' }))}
                    className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg border ${
                      adjustForm.adjustmentType === 'INCREASE'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    Increase Stock (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustForm((prev) => ({ ...prev, adjustmentType: 'DECREASE' }))}
                    className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg border ${
                      adjustForm.adjustmentType === 'DECREASE'
                        ? 'bg-red-50 border-red-500 text-red-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <TrendingDown className="w-4 h-4 text-red-600" />
                    Decrease Stock (-)
                  </button>
                </div>
              </div>

              {/* Quantity */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Adjustment Quantity *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="e.g. 25"
                    value={adjustForm.quantity}
                    onChange={(e) => setAdjustForm((prev) => ({ ...prev, quantity: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    required
                    readOnly
                    placeholder="Unit"
                    value={adjustForm.unit}
                    className="w-full text-xs px-3 py-2 bg-slate-100 border border-slate-300 rounded-lg text-slate-600 font-mono"
                  />
                </div>
              </div>

              {/* Justification Reason */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Reason / Justification *</label>
                <select
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm((prev) => ({ ...prev, reason: e.target.value }))}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-none mb-2"
                >
                  <option value="Physical count discrepancy identified during floor inspection">
                    Physical count discrepancy during inspection
                  </option>
                  <option value="Moisture absorption / drying loss during storage">
                    Moisture loss / drying variation
                  </option>
                  <option value="Damaged packaging or transit breakage scrap write-off">
                    Damaged packaging or breakage write-off
                  </option>
                  <option value="Surplus found in secondary warehouse bay">
                    Surplus located in secondary warehouse
                  </option>
                  <option value="Quality testing lab sample consumption">
                    Lab quality test sample consumption
                  </option>
                </select>
              </div>

              {/* Reference Document */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Audit Voucher / Ref</label>
                <input
                  type="text"
                  placeholder="ADJ-2026-001"
                  value={adjustForm.referenceDocument}
                  onChange={(e) => setAdjustForm((prev) => ({ ...prev, referenceDocument: e.target.value }))}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAdjustModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={formSubmitting}
                  className="bg-amber-600 hover:bg-amber-700 text-white"
                >
                  {formSubmitting ? 'Posting...' : 'Post Adjustment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: AUDIT RECONCILIATION MODAL                           */}
      {/* ------------------------------------------------------------- */}
      {showReconModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-600" />
                Ledger Stock Reconciliation
              </h3>
              <button
                onClick={() => setShowReconModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {reconLoading ? (
                <div className="py-8 text-center text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                  Calculating formula: Opening + Receipts - Issues ± Adjustments...
                </div>
              ) : reconData ? (
                <div className="space-y-4">
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                    <p className="text-xs text-slate-500 uppercase tracking-wider">Item Name</p>
                    <p className="text-sm font-bold text-slate-800">{reconData.itemName}</p>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      Total Ledger Movements: {reconData.totalMovementsCount}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 bg-white border border-slate-200 rounded-lg">
                      <span className="text-slate-500 block">Cached Live Balance:</span>
                      <span className="text-base font-bold text-slate-900">
                        {reconData.cachedCurrentStock} {reconData.unit}
                      </span>
                    </div>
                    <div className="p-3 bg-white border border-slate-200 rounded-lg">
                      <span className="text-slate-500 block">Ledger Cumulative Sum:</span>
                      <span className="text-base font-bold text-slate-900">
                        {reconData.ledgerCalculatedStock} {reconData.unit}
                      </span>
                    </div>
                  </div>

                  <div
                    className={`p-4 rounded-lg border flex items-center gap-3 ${
                      reconData.isReconciled
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {reconData.isReconciled ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
                    ) : (
                      <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0" />
                    )}
                    <div>
                      <p className="font-bold text-xs uppercase tracking-wide">
                        {reconData.isReconciled ? 'Ledger 100% Balanced' : 'Variance Detected'}
                      </p>
                      <p className="text-xs">
                        {reconData.isReconciled
                          ? 'Zero variance between cumulative ledger entries and stock balance.'
                          : `Variance of ${reconData.variance} ${reconData.unit} detected.`}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 text-center">No reconciliation data available.</p>
              )}

              <div className="flex justify-end pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setShowReconModal(false)}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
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
