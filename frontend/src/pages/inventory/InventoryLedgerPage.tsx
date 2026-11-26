import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Boxes,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { inventoryService } from '../../services/inventory.service';
import { InventoryMovement, MovementType } from '../../types/inventory';

export const InventoryLedgerPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // URL query params
  const initialItemId = searchParams.get('itemId') || undefined;
  const initialItemType = (searchParams.get('itemType') as 'RAW_MATERIAL' | 'PRODUCT') || undefined;

  // State
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedType, setSelectedType] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const fetchLedger = useCallback(async () => {
    try {
      setLoading(true);
      const res = await inventoryService.getLedger({
        itemId: initialItemId,
        itemType: initialItemType,
        movementType: selectedType || undefined,
        category: selectedCategory || undefined,
        search: searchTerm || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit: 15,
      });

      setMovements(res.data);
      setTotalPages(res.pagination.totalPages);
      setTotalCount(res.pagination.total);
    } catch (err: any) {
      console.error('Failed to load inventory ledger:', err);
    } finally {
      setLoading(false);
    }
  }, [initialItemId, initialItemType, selectedType, selectedCategory, searchTerm, startDate, endDate, page]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedType('');
    setSelectedCategory('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const getMovementBadge = (type: MovementType) => {
    switch (type) {
      case 'OPENING_STOCK':
        return <Badge variant="neutral">Opening Stock</Badge>;
      case 'PURCHASE_RECEIPT':
        return <Badge variant="success">Purchase Receipt</Badge>;
      case 'PRODUCTION_ISSUE':
        return <Badge variant="warning">Production Issue</Badge>;
      case 'PRODUCTION_RECEIPT':
        return <Badge variant="success">Production Output</Badge>;
      case 'SALES_DISPATCH':
        return <Badge variant="red">Sales Dispatch</Badge>;
      case 'STOCK_ADJUSTMENT':
        return <Badge variant="info">Stock Adjustment</Badge>;
      default:
        return <Badge variant="neutral">{type}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Inventory Movements Ledger"
        subtitle="Immutable audit trail of every stock inflow, production issue, receipt, and warehouse adjustment."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/summary')}
            className="border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <Boxes className="w-4 h-4 mr-1.5 text-slate-500" />
            Back to Stock Summary
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <Card className="p-4 border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          {/* Search Box */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Search Document / Item
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search PO#, Ref#, Item Name..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Movement Type */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Movement Type
            </label>
            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              <option value="">All Movement Types</option>
              <option value="OPENING_STOCK">Opening Stock</option>
              <option value="PURCHASE_RECEIPT">Purchase Receipt</option>
              <option value="PRODUCTION_ISSUE">Production Issue</option>
              <option value="PRODUCTION_RECEIPT">Production Output</option>
              <option value="SALES_DISPATCH">Sales Dispatch</option>
              <option value="STOCK_ADJUSTMENT">Stock Adjustment</option>
            </select>
          </div>

          {/* Category */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              <option value="">All Categories</option>
              <option value="Ingredients">Ingredients</option>
              <option value="Packaging">Packaging</option>
              <option value="Finished Goods">Finished Goods</option>
            </select>
          </div>

          {/* Date Range Start */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
            />
          </div>

          {/* Date Range End & Reset */}
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                To Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2 py-1 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
            <button
              onClick={resetFilters}
              title="Reset Filters"
              className="p-1.5 mt-5 text-slate-400 hover:text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {/* Ledger Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Ref Document</th>
                <th className="py-3 px-4">Item & Code</th>
                <th className="py-3 px-4">Movement Type</th>
                <th className="py-3 px-4 text-right">Qty In (+)</th>
                <th className="py-3 px-4 text-right">Qty Out (-)</th>
                <th className="py-3 px-4 text-right">Balance After</th>
                <th className="py-3 px-4">Logged By</th>
                <th className="py-3 px-4">Description / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
                    Fetching inventory ledger movements...
                  </td>
                </tr>
              ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No inventory movement records found matching the criteria.
                  </td>
                </tr>
              ) : (
                movements.map((mov) => {
                  const qtyInNum = Number(mov.quantityIn);
                  const qtyOutNum = Number(mov.quantityOut);
                  const balanceNum = Number(mov.balanceAfter);

                  return (
                    <tr key={mov.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        <div className="font-medium text-slate-700">
                          {new Date(mov.transactionDate).toLocaleDateString()}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(mov.transactionDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                          {mov.referenceDocument}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{mov.itemName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {mov.itemCode} <span className="text-slate-400">• {mov.itemCategory}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">{getMovementBadge(mov.movementType)}</td>
                      <td className="py-3 px-4 text-right font-mono">
                        {qtyInNum > 0 ? (
                          <span className="text-emerald-700 font-semibold flex items-center justify-end gap-0.5">
                            <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                            +{qtyInNum.toLocaleString()} {mov.unit}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono">
                        {qtyOutNum > 0 ? (
                          <span className="text-red-700 font-semibold flex items-center justify-end gap-0.5">
                            <ArrowUpRight className="w-3.5 h-3.5 text-red-600" />
                            -{qtyOutNum.toLocaleString()} {mov.unit}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                        {balanceNum.toLocaleString()} {mov.unit}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {mov.user?.name || 'System Auto'}
                      </td>
                      <td className="py-3 px-4 text-slate-500 max-w-xs truncate" title={mov.description || ''}>
                        {mov.description || '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
          <div>
            Showing <span className="font-medium">{movements.length}</span> of{' '}
            <span className="font-medium">{totalCount}</span> entries
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1 border border-slate-200 rounded bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-medium text-slate-700">
              Page {page} of {totalPages || 1}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1 border border-slate-200 rounded bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};
