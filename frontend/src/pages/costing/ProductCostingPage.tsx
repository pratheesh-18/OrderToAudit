import React, { useState, useEffect, useCallback } from 'react';
import {
  Calculator,
  TrendingUp,
  DollarSign,
  Factory,
  Info,
  RefreshCw,
  Eye,
  Edit3,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { costingService } from '../../services/costing.service';
import { CostingDashboardResponse, RunCostDetailRow } from '../../types/costing';
import { useAuth } from '../../hooks/useAuth';

export const ProductCostingPage: React.FC = () => {
  const { user } = useAuth();
  const canEditOverheads =
    user?.role === 'ADMIN' ||
    user?.role === 'AUDITOR' ||
    user?.role === 'OWNER' ||
    user?.role === 'PRODUCTION_SUPERVISOR';

  const [dashboard, setDashboard] = useState<CostingDashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'runs' | 'valuations'>('overview');

  const [selectedRun, setSelectedRun] = useState<RunCostDetailRow | null>(null);
  const [showRunModal, setShowRunModal] = useState<boolean>(false);
  const [isEditingOverheads, setIsEditingOverheads] = useState<boolean>(false);
  const [labourInput, setLabourInput] = useState<string>('0');
  const [gasPowerInput, setGasPowerInput] = useState<string>('0');
  const [otherInput, setOtherInput] = useState<string>('0');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await costingService.getDashboard();
      setDashboard(data);
    } catch (err) {
      console.error('Failed to load costing dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const openRunDetail = (run: RunCostDetailRow) => {
    setSelectedRun(run);
    setLabourInput(run.labourCost.toString());
    setGasPowerInput(run.gasPowerCost.toString());
    setOtherInput(run.otherOverheadCost.toString());
    setIsEditingOverheads(false);
    setShowRunModal(true);
  };

  const handleSaveOverheads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRun) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await costingService.updateRunOverheads(selectedRun.id, {
        labourCost: parseFloat(labourInput) || 0,
        gasPowerCost: parseFloat(gasPowerInput) || 0,
        otherOverheadCost: parseFloat(otherInput) || 0,
      });
      setSuccessMsg(`Overheads updated and unit cost recalculated for ${selectedRun.runNumber}.`);
      setShowRunModal(false);
      fetchDashboard();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to update overheads.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Costing & Profitability"
        subtitle="Weighted average raw material valuation, overhead allocation, and product-wise margin analysis."
        actions={
          <Button variant="outline" size="sm" onClick={fetchDashboard}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh Costing
          </Button>
        }
      />

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Valuation & Overhead Allocation Rule Banner */}
      <Card className="p-4 bg-red-50/50 border border-red-200">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 space-y-1">
            <div className="font-bold text-red-900 uppercase tracking-wider text-[11px]">
              Costing Methodology & Overhead Allocation Rules
            </div>
            <p>
              <strong>1. Raw Material Valuation (Weighted Average):</strong> Every opening balance and purchase receipt
              recalculates the weighted average rate as{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-red-200 font-mono text-[11px]">
                (Existing Stock × Existing Avg Rate + Incoming Qty × Purchase Rate) ÷ Total Stock
              </code>
              . Materials issued to production are valued at this weighted average rate.
            </p>
            <p>
              <strong>2. Unit Costing Formula:</strong>{' '}
              <code className="bg-white px-1.5 py-0.5 rounded border border-red-200 font-mono text-[11px]">
                Cost per Packet = (Raw Material Cost + Packaging Cost + Labour + Gas & Power + Overheads) ÷ Actual Good Output
              </code>
              . Using actual good output ensures yield losses and damaged packaging are accurately absorbed into unit cost.
            </p>
          </div>
        </div>
      </Card>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-l-4 border-l-red-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Total Production Cost</p>
              <h3 className="text-2xl font-bold text-slate-900 font-mono mt-1">
                ₹{(dashboard?.summary.totalProductionSpend || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-3 bg-red-50 rounded-lg text-red-700">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-5 border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Est. Gross Profit</p>
              <h3 className="text-2xl font-bold text-emerald-700 font-mono mt-1">
                ₹{(dashboard?.summary.totalEstimatedProfit || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h3>
            </div>
            <div className="p-3 bg-emerald-50 rounded-lg text-emerald-600">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-5 border-l-4 border-l-blue-600">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Average Margin %</p>
              <h3 className="text-2xl font-bold text-slate-900 font-mono mt-1">
                {dashboard?.summary.averageMarginPercentage || 0}%
              </h3>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg text-blue-600">
              <Calculator className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="p-5 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Runs Costed</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">
                {dashboard?.summary.totalRunsAnalyzed || 0}
              </h3>
            </div>
            <div className="p-3 bg-amber-50 rounded-lg text-amber-600">
              <Factory className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl w-fit text-xs font-semibold">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-lg transition-colors ${
            activeTab === 'overview' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Profitability & Charts
        </button>
        <button
          onClick={() => setActiveTab('runs')}
          className={`px-4 py-2 rounded-lg transition-colors ${
            activeTab === 'runs' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Production Run Cost Details
        </button>
        <button
          onClick={() => setActiveTab('valuations')}
          className={`px-4 py-2 rounded-lg transition-colors ${
            activeTab === 'valuations' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Weighted Avg Material Rates
        </button>
      </div>

      {loading ? (
        <Card className="p-12 text-center text-slate-400 text-xs">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
          Computing weighted average costing and profitability metrics...
        </Card>
      ) : (
        <>
          {/* TAB 1: OVERVIEW CHARTS & PRODUCT PROFITABILITY TABLE */}
          {activeTab === 'overview' && dashboard && (
            <div className="space-y-6">
              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Cost Breakdown Chart */}
                <Card className="p-5 border border-slate-200">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                    Cost Breakdown by Product (₹)
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard.productProfitability}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="productName" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="rawMaterialCost" name="Raw Materials" stackId="a" fill="#B91C1C" />
                        <Bar dataKey="packagingCost" name="Packaging" stackId="a" fill="#D97706" />
                        <Bar dataKey="labourCost" name="Labour" stackId="a" fill="#2563EB" />
                        <Bar dataKey="gasPowerCost" name="Gas & Power" stackId="a" fill="#16A34A" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                {/* Product Profitability Chart */}
                <Card className="p-5 border border-slate-200">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                    Unit Cost vs Selling Price (₹ / Packet)
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard.productProfitability}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="productName" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="avgCostPerUnit" name="Cost / Unit (₹)" fill="#DC2626" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="sellingPrice" name="Selling Price (₹)" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              {/* Product Costing & Profitability Table */}
              <Card className="overflow-hidden border border-slate-200 shadow-sm">
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Product-Wise Costing & Profitability Summary
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4 text-right">Good Output</th>
                        <th className="py-3 px-4 text-right">Total Cost</th>
                        <th className="py-3 px-4 text-right">Cost / Unit</th>
                        <th className="py-3 px-4 text-right">Selling Price</th>
                        <th className="py-3 px-4 text-right">Profit / Unit</th>
                        <th className="py-3 px-4 text-center">Margin %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {dashboard.productProfitability.map((row) => (
                        <tr key={row.productId} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{row.productName}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {row.sku} • {row.runsCount} run(s)
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono">
                            {row.totalUnitsProduced.toLocaleString()} {row.unit}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold">
                            ₹{row.totalProductionCost.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-red-700">
                            ₹{row.avgCostPerUnit.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-800">
                            ₹{row.sellingPrice.toFixed(2)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono font-bold ${
                              row.profitPerUnit >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {row.profitPerUnit >= 0 ? '+' : ''}₹{row.profitPerUnit.toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Badge variant={row.marginPercentage >= 15 ? 'success' : row.marginPercentage >= 0 ? 'warning' : 'red'}>
                              {row.marginPercentage}%
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}

          {/* TAB 2: PRODUCTION RUN COST DETAILS */}
          {activeTab === 'runs' && dashboard && (
            <Card className="overflow-hidden border border-slate-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                      <th className="py-3 px-4">Run #</th>
                      <th className="py-3 px-4">Product</th>
                      <th className="py-3 px-4 text-right">Good Output</th>
                      <th className="py-3 px-4 text-right">Materials + Pkg</th>
                      <th className="py-3 px-4 text-right">Labour + Gas/Power</th>
                      <th className="py-3 px-4 text-right">Total Cost</th>
                      <th className="py-3 px-4 text-right">Cost / Unit</th>
                      <th className="py-3 px-4 text-center">Margin %</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard.runCostDetails.map((run) => (
                      <tr key={run.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono font-bold text-red-700">{run.runNumber}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{run.productName}</div>
                          <div className="text-[10px] text-slate-500">
                            {new Date(run.productionDate).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {run.actualGoodOutput} {run.outputUnit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          ₹{(run.rawMaterialCost + run.packagingCost).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          ₹{(run.labourCost + run.gasPowerCost + run.otherOverheadCost).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold">
                          ₹{run.totalProductionCost.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-red-700">
                          ₹{run.costPerUnit.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Badge variant={run.marginPercentage >= 0 ? 'success' : 'red'}>
                            {run.marginPercentage}%
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => openRunDetail(run)}
                            className="px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Cost Sheet
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 3: WEIGHTED AVERAGE MATERIAL RATES */}
          {activeTab === 'valuations' && dashboard && (
            <Card className="overflow-hidden border border-slate-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                      <th className="py-3 px-4">Material</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Current Stock</th>
                      <th className="py-3 px-4 text-right">Last Purchase Rate</th>
                      <th className="py-3 px-4 text-right">Weighted Avg Rate</th>
                      <th className="py-3 px-4 text-right">Total Valuation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard.rawMaterialValuations.map((rm) => (
                      <tr key={rm.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-800">{rm.name}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{rm.code}</div>
                        </td>
                        <td className="py-3 px-4">{rm.category}</td>
                        <td className="py-3 px-4 text-right font-mono">
                          {rm.currentStock.toLocaleString()} {rm.unit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">₹{rm.lastPurchaseRate.toFixed(2)}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-red-700">
                          ₹{rm.weightedAvgRate.toFixed(3)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                          ₹{rm.stockValue.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* MODAL: PRODUCTION RUN COST SHEET & OVERHEAD ALLOCATION */}
      {showRunModal && selectedRun && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Production Cost Sheet — <span className="font-mono text-red-700">{selectedRun.runNumber}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedRun.productName} • Actual Good Output: {selectedRun.actualGoodOutput}{' '}
                  {selectedRun.outputUnit}
                </p>
              </div>
              <button onClick={() => setShowRunModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Material / Packaging</th>
                      <th className="py-2 px-3 text-right">Consumed Qty</th>
                      <th className="py-2 px-3 text-right">Weighted Avg Rate</th>
                      <th className="py-2 px-3 text-right">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedRun.materials.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 px-3">
                          <span className="font-semibold text-slate-800">{m.name}</span>{' '}
                          <span className="text-[10px] text-slate-400">
                            ({m.isPackaging ? 'Packaging' : 'Raw Material'})
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          {m.totalConsumed} {m.unit}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">₹{m.unitCost.toFixed(3)}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">₹{m.totalCost.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Overheads Panel */}
              <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 uppercase text-[11px]">
                    Direct Production Overheads
                  </span>
                  {canEditOverheads && !isEditingOverheads && (
                    <Button variant="outline" size="sm" onClick={() => setIsEditingOverheads(true)}>
                      <Edit3 className="w-3.5 h-3.5 mr-1" />
                      Allocate Overheads
                    </Button>
                  )}
                </div>

                {isEditingOverheads ? (
                  <form onSubmit={handleSaveOverheads} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium mb-1">Labour Cost (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={labourInput}
                        onChange={(e) => setLabourInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium mb-1">Gas & Power (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={gasPowerInput}
                        onChange={(e) => setGasPowerInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium mb-1">Other Overheads (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={otherInput}
                        onChange={(e) => setOtherInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                      />
                    </div>
                    <div className="sm:col-span-3 flex justify-end gap-2 pt-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setIsEditingOverheads(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary" size="sm" disabled={submitting} className="bg-red-700 text-white">
                        {submitting ? 'Recalculating...' : 'Save & Recalculate Unit Cost'}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <span className="text-slate-500 block">Raw Materials</span>
                      <span className="font-mono font-bold">₹{selectedRun.rawMaterialCost.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Packaging</span>
                      <span className="font-mono font-bold">₹{selectedRun.packagingCost.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Labour</span>
                      <span className="font-mono font-bold">₹{selectedRun.labourCost.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Gas & Power</span>
                      <span className="font-mono font-bold">₹{selectedRun.gasPowerCost.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-slate-600 block">Total Production Cost</span>
                  <span className="text-lg font-extrabold font-mono text-slate-900">
                    ₹{selectedRun.totalProductionCost.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 block">Cost per {selectedRun.outputUnit}</span>
                  <span className="text-lg font-extrabold font-mono text-red-700">
                    ₹{selectedRun.costPerUnit.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600 block">Profit / {selectedRun.outputUnit}</span>
                  <span className="text-lg font-extrabold font-mono text-emerald-700">
                    ₹{selectedRun.profitPerUnit.toFixed(2)} ({selectedRun.marginPercentage}%)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
