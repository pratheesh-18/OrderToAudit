import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  ShoppingCart,
  Clock,
  Layers,
  Package,
  Factory,
  AlertTriangle,
  Calculator,
  CreditCard,
  BellRing,
  RefreshCw,
  FileBarChart2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { reportService } from '../../services/report.service';
import { OwnerDashboardData } from '../../types/reporting';

export const OwnerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<OwnerDashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await reportService.getOwnerDashboard();
      setData(res);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to load executive dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Business Overview"
        subtitle="Real-time executive analytics across sales, inventory, production yield, product costing, and receivables."
        breadcrumbs={[{ label: 'Owner Dashboard', href: '/owner/dashboard' }]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchDashboard}>
              <RefreshCw className="w-4 h-4 mr-1.5" />
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/reports')}
              className="bg-red-700 hover:bg-red-800 text-white"
            >
              <FileBarChart2 className="w-4 h-4 mr-1.5" />
              Open 15 Reports
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-800 text-xs">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <Card className="p-12 text-center text-slate-400 text-xs">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
          Aggregating live PostgreSQL KPIs and analytics...
        </Card>
      ) : (
        data &&
        k && (
          <>
            {/* 10 Executive KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <Card className="p-4 border-l-4 border-l-red-700">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Today's Orders</span>
                  <ShoppingCart className="w-4 h-4 text-red-700" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{k.todaysOrdersCount}</div>
                <div className="text-xs font-mono text-slate-500">₹{k.todaysOrdersValue.toFixed(2)}</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-emerald-600">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Total Sales</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-emerald-700 font-mono mt-1">
                  ₹{k.totalSales.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Posted GST Invoices</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-amber-500">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Pending Orders</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{k.pendingOrdersCount}</div>
                <div className="text-xs font-mono text-slate-500">₹{k.pendingOrdersValue.toFixed(2)}</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-blue-600">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Raw Material Stock</span>
                  <Layers className="w-4 h-4 text-blue-600" />
                </div>
                <div className="text-xl font-bold text-slate-900 font-mono mt-1">
                  ₹{k.rawMaterialStockValue.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Weighted Avg Value</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-emerald-700">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Finished Goods Stock</span>
                  <Package className="w-4 h-4 text-emerald-700" />
                </div>
                <div className="text-xl font-bold text-slate-900 font-mono mt-1">
                  ₹{k.finishedGoodsStockValue.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Saleable Inventory</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-slate-700">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Production Summary</span>
                  <Factory className="w-4 h-4 text-slate-700" />
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{k.productionRunsCount} Runs</div>
                <div className="text-xs text-slate-500">{k.totalUnitsProduced} good units</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-red-600">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Variance Alerts</span>
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                </div>
                <div className="text-2xl font-bold text-red-700 mt-1">{k.varianceAlertsCount}</div>
                <div className="text-xs text-slate-500">Runs exceeding ±3%</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-indigo-600">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Product Cost & Margin</span>
                  <Calculator className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-2xl font-bold text-slate-900 font-mono mt-1">
                  {k.averageMarginPercentage}%
                </div>
                <div className="text-xs font-mono text-slate-500">Spend: ₹{k.totalProductionSpend.toFixed(2)}</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-red-800">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Outstanding Payments</span>
                  <CreditCard className="w-4 h-4 text-red-800" />
                </div>
                <div className="text-xl font-bold text-red-700 font-mono mt-1">
                  ₹{k.outstandingPayments.toLocaleString()}
                </div>
                <div className="text-xs text-slate-500">Collected: ₹{k.totalPaymentsCollected.toFixed(2)}</div>
              </Card>

              <Card className="p-4 border-l-4 border-l-amber-600">
                <div className="flex justify-between items-center text-xs font-semibold text-slate-500 uppercase">
                  <span>Low-Stock Alerts</span>
                  <BellRing className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-amber-700 mt-1">{k.lowStockAlertsCount}</div>
                <div className="text-xs text-slate-500">Items at/below reorder</div>
              </Card>
            </div>

            {/* 6 Recharts Business Visualizations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Chart 1: Monthly Sales Trends */}
              <Card className="p-5 border border-slate-200">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                  1. Monthly Sales Trends (₹)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.charts.monthlySalesTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="sales"
                        name="Total Sales (₹)"
                        stroke="#B91C1C"
                        fill="#FEE2E2"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Chart 2: Product-Wise Sales */}
              <Card className="p-5 border border-slate-200">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                  2. Product-Wise Sales Revenue (₹)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.productWiseSales}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="product" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="revenue" name="Revenue (₹)" fill="#B91C1C" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Chart 3: Production Output */}
              <Card className="p-5 border border-slate-200">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                  3. Production Output (Expected vs Actual Good)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.productionOutput}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="product" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="expected" name="Expected Output" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="actual" name="Actual Good Output" fill="#16A34A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Chart 4: Wastage Analysis */}
              <Card className="p-5 border border-slate-200">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                  4. Wastage & Yield Variance Analysis
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.wastageAnalysis}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="runNumber" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="damagedQty" name="Damaged Qty" fill="#DC2626" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="scrapQty" name="Scrap Qty" fill="#D97706" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Chart 5: Stock Levels */}
              <Card className="p-5 border border-slate-200">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                  5. Inventory Stock Valuation by Category (₹)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.stockLevels}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="valuation" name="Valuation (₹)" fill="#B91C1C" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              {/* Chart 6: Revenue and Outstanding Trends */}
              <Card className="p-5 border border-slate-200">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4">
                  6. Revenue Collected vs Outstanding Trends (₹)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.charts.revenueAndOutstanding}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="collected"
                        name="Collected (₹)"
                        stroke="#16A34A"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="outstanding"
                        name="Outstanding (₹)"
                        stroke="#DC2626"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
};
