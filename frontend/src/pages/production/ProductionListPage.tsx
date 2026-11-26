import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Factory,
  Search,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Plus,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { productionService } from '../../services/production.service';
import { ProductService } from '../../services/product.service';
import { ProductionRun } from '../../types/production';
import { Product } from '../../types/masterData';

export const ProductionListPage: React.FC = () => {
  const navigate = useNavigate();

  // State
  const [runs, setRuns] = useState<ProductionRun[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // View modal
  const [selectedRun, setSelectedRun] = useState<ProductionRun | null>(null);
  const [showDetailModal, setShowDetailModal] = useState<boolean>(false);

  const fetchRuns = useCallback(async () => {
    try {
      setLoading(true);
      const res = await productionService.listRuns({
        productId: selectedProductId || undefined,
        yieldStatus: selectedStatus || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        search: searchTerm || undefined,
        page,
        limit: 15,
      });

      setRuns(res.data);
      setTotalPages(res.pagination.totalPages);
      setTotalCount(res.pagination.total);
    } catch (err: any) {
      console.error('Failed to load production runs:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedProductId, selectedStatus, startDate, endDate, searchTerm, page]);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const data = await ProductService.list(undefined, undefined, true);
        setProducts(data);
      } catch (err) {
        console.error('Failed to load products:', err);
      }
    };
    loadProducts();
  }, []);

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedProductId('');
    setSelectedStatus('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Production Batch History"
        subtitle="Historical log of executed production batches, planned vs actual comparisons, and automated variance audit alerts."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/production/run')}
            className="bg-red-700 hover:bg-red-800 text-white"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New Production Run
          </Button>
        }
      />

      {/* Filter Toolbar */}
      <Card className="p-4 border border-slate-200">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          {/* Search Box */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Search Run # / Product
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search PR#, Murukku, Bread..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Product Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Finished Product
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Variance Alert Status */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Yield Alert Status
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              <option value="">All Runs</option>
              <option value="NORMAL">Normal (Within 3%)</option>
              <option value="WARNING">Warning Alerts (&gt;3%)</option>
            </select>
          </div>

          {/* Date Start */}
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

          {/* Date End & Reset */}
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

      {/* Production History Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Run #</th>
                <th className="py-3 px-4">Product & Recipe</th>
                <th className="py-3 px-4">Production Date</th>
                <th className="py-3 px-4 text-center">Batch Scale</th>
                <th className="py-3 px-4 text-right">Planned Yield</th>
                <th className="py-3 px-4 text-right">Actual Output</th>
                <th className="py-3 px-4 text-center">Yield Variance</th>
                <th className="py-3 px-4 text-center">Material Status</th>
                <th className="py-3 px-4">Supervisor</th>
                <th className="py-3 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
                    Loading production history records...
                  </td>
                </tr>
              ) : runs.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    No production runs found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                runs.map((run) => {
                  const plannedNum = Number(run.expectedOutput);
                  const actualNum = Number(run.actualGoodOutput);
                  const yieldVarNum = Number(run.yieldVariancePercentage);
                  const hasMaterialWarning = run.materials?.some((m) => m.status === 'WARNING');

                  return (
                    <tr key={run.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded">
                          {run.runNumber}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800">{run.product?.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          BOM v{run.bom?.version} • {run.product?.sku}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {new Date(run.productionDate).toLocaleDateString()}
                      </td>

                      <td className="py-3 px-4 text-center font-mono font-medium">
                        {Number(run.batchMultiplier)}x ({run.batchQuantity} {run.batchUnit})
                      </td>

                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {plannedNum.toLocaleString()} {run.outputUnit}
                      </td>

                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        {actualNum.toLocaleString()} {run.outputUnit}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {run.yieldStatus === 'WARNING' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800">
                            <TrendingDown className="w-3 h-3 text-red-600" />
                            {yieldVarNum > 0 ? `+${yieldVarNum}%` : `${yieldVarNum}%`} Alert
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            {yieldVarNum > 0 ? `+${yieldVarNum}%` : `${yieldVarNum}%`}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {hasMaterialWarning ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            Material Alert
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                            Standard
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-600">
                        {run.supervisor?.name || 'Production Supervisor'}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <button
                          title="View Planned vs Actual Breakdown"
                          onClick={() => {
                            setSelectedRun(run);
                            setShowDetailModal(true);
                          }}
                          className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded transition-colors inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Breakdown
                        </button>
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
            Showing <span className="font-medium">{runs.length}</span> of{' '}
            <span className="font-medium">{totalCount}</span> production runs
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

      {/* ------------------------------------------------------------- */}
      {/* MODAL: PRODUCTION RUN PLANNED VS ACTUAL BREAKDOWN             */}
      {/* ------------------------------------------------------------- */}
      {showDetailModal && selectedRun && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50 flex-shrink-0">
              <div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <Factory className="w-5 h-5 text-red-700" />
                  Production Run Breakdown: <span className="font-mono text-red-700">{selectedRun.runNumber}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Product: {selectedRun.product?.name} ({selectedRun.product?.sku}) • Date:{' '}
                  {new Date(selectedRun.productionDate).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => setShowDetailModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block uppercase text-[10px] font-semibold">Planned Yield</span>
                  <span className="text-base font-bold text-slate-900 font-mono">
                    {Number(selectedRun.expectedOutput)} {selectedRun.outputUnit}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block uppercase text-[10px] font-semibold">Actual Good Output</span>
                  <span className="text-base font-bold text-slate-900 font-mono">
                    {Number(selectedRun.actualGoodOutput)} {selectedRun.outputUnit}
                  </span>
                </div>
                <div
                  className={`p-3 rounded-lg border ${
                    selectedRun.yieldStatus === 'WARNING'
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <span className="block uppercase text-[10px] font-semibold">Yield Variance %</span>
                  <span className="text-base font-extrabold font-mono">
                    {Number(selectedRun.yieldVariancePercentage) > 0
                      ? `+${Number(selectedRun.yieldVariancePercentage)}%`
                      : `${Number(selectedRun.yieldVariancePercentage)}%`}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block uppercase text-[10px] font-semibold">Inventory Status</span>
                  <span className="mt-1 inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Posted to Stock Ledger
                  </span>
                </div>
              </div>

              {/* Material Consumption Table */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-slate-600" />
                  Material Consumption vs Planned BOM Formulation
                </h4>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                      <tr>
                        <th className="py-2.5 px-3">Material</th>
                        <th className="py-2.5 px-3 text-right">Planned Qty</th>
                        <th className="py-2.5 px-3 text-right">Actual Consumed</th>
                        <th className="py-2.5 px-3 text-right">Damaged Qty</th>
                        <th className="py-2.5 px-3 text-right">Total Deducted</th>
                        <th className="py-2.5 px-3 text-right">Variance %</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                        <th className="py-2.5 px-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedRun.materials?.map((mat) => {
                        const planned = Number(mat.plannedQuantity);
                        const actual = Number(mat.actualQuantity);
                        const damaged = Number(mat.damagedQuantity);
                        const total = Number(mat.totalConsumed);
                        const varPct = Number(mat.variancePercentage);

                        return (
                          <tr
                            key={mat.id}
                            className={mat.status === 'WARNING' ? 'bg-amber-50/40' : ''}
                          >
                            <td className="py-2.5 px-3">
                              <span className="font-semibold text-slate-800">{mat.rawMaterial?.name}</span>
                              <span className="block text-[10px] text-slate-400 font-mono">
                                {mat.rawMaterial?.code} • {mat.isPackaging ? 'Packaging' : mat.rawMaterial?.category}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                              {planned} {mat.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                              {actual} {mat.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                              {damaged > 0 ? (
                                <span className="text-red-600 font-bold">
                                  {damaged} {mat.unit}
                                </span>
                              ) : (
                                '0'
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                              {total} {mat.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold">
                              <span
                                className={
                                  mat.status === 'WARNING'
                                    ? varPct > 0
                                      ? 'text-amber-700 font-bold'
                                      : 'text-red-700 font-bold'
                                    : 'text-slate-600'
                                }
                              >
                                {varPct > 0 ? `+${varPct}%` : `${varPct}%`}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {mat.status === 'WARNING' ? (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                                  Warning (&gt;3%)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  Normal
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">
                              {mat.notes || (damaged > 0 ? `${damaged} damaged items` : '-')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notes */}
              {selectedRun.notes && (
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block uppercase text-[10px] font-semibold">Supervisor Remarks:</span>
                  <p className="text-slate-700 mt-0.5">{selectedRun.notes}</p>
                </div>
              )}
            </div>

            <div className="flex justify-end p-4 border-t border-slate-100 bg-slate-50 flex-shrink-0">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setShowDetailModal(false)}
                className="bg-slate-700 hover:bg-slate-800 text-white"
              >
                Close Breakdown
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
