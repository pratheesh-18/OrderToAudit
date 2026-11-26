import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { reportService } from '../services/report.service';
import { CustomerService } from '../services/customer.service';
import { ProductService } from '../services/product.service';
import { ReportDataResponse } from '../types/reporting';
import { Customer, Product } from '../types/masterData';
import { useAuth } from '../hooks/useAuth';

const REPORT_CATALOG: { key: string; label: string; group: string }[] = [
  { key: 'monthly-sales-register', label: '1. Monthly Sales Register', group: 'Sales & GST' },
  { key: 'customer-wise-sales', label: '2. Customer-Wise Sales', group: 'Sales & GST' },
  { key: 'product-wise-sales', label: '3. Product-Wise Sales', group: 'Sales & GST' },
  { key: 'gst-outward-supplies', label: '4. GST Outward Supplies Summary', group: 'Sales & GST' },
  { key: 'purchase-register', label: '5. Purchase Register', group: 'Purchase & Stock' },
  { key: 'raw-material-stock', label: '6. Raw Material Stock Summary', group: 'Purchase & Stock' },
  { key: 'packaging-stock', label: '7. Packaging Stock Summary', group: 'Purchase & Stock' },
  { key: 'finished-goods-stock', label: '8. Finished Goods Stock Summary', group: 'Purchase & Stock' },
  { key: 'inventory-movement-ledger', label: '9. Inventory Movement Ledger', group: 'Purchase & Stock' },
  { key: 'production-report', label: '10. Production Report', group: 'Production & Costing' },
  { key: 'planned-vs-actual', label: '11. Planned vs Actual Consumption', group: 'Production & Costing' },
  { key: 'yield-and-wastage', label: '12. Yield & Wastage Report', group: 'Production & Costing' },
  { key: 'product-cost', label: '13. Product Cost Report', group: 'Production & Costing' },
  { key: 'customer-payments', label: '14. Customer Payments Report', group: 'Receivables' },
  { key: 'outstanding-receivables', label: '15. Outstanding Receivables (Ageing)', group: 'Receivables' },
];

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const isAuditor = user?.role === 'AUDITOR';

  const [selectedKey, setSelectedKey] = useState<string>('monthly-sales-register');
  const [report, setReport] = useState<ReportDataResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Lookups
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  // Filters
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [customerId, setCustomerId] = useState<string>('');
  const [productId, setProductId] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [category, setCategory] = useState<string>('');

  useEffect(() => {
    Promise.all([CustomerService.list(), ProductService.list()])
      .then(([custs, prods]) => {
        setCustomers(custs);
        setProducts(prods);
      })
      .catch(() => {});
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await reportService.getReport(selectedKey, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        customerId: customerId || undefined,
        productId: productId || undefined,
        status: status || undefined,
        category: category || undefined,
      });
      setReport(data);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || err.message || 'Failed to load report.');
    } finally {
      setLoading(false);
    }
  }, [selectedKey, startDate, endDate, customerId, productId, status, category]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExport = async (format: 'xlsx' | 'csv' | 'pdf') => {
    setExporting(format);
    setErrorMsg('');
    try {
      await reportService.exportReport(selectedKey, format, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        customerId: customerId || undefined,
        productId: productId || undefined,
        status: status || undefined,
        category: category || undefined,
      });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || `Failed to export ${format.toUpperCase()} report.`);
    } finally {
      setExporting(null);
    }
  };

  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
    setCustomerId('');
    setProductId('');
    setStatus('');
    setCategory('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit & Business Reports Center"
        subtitle="15 real-time PostgreSQL financial, inventory, production, and receivables reports with Excel, CSV, and PDF exports."
        breadcrumbs={[{ label: 'Reports', href: '/reports' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={exporting !== null || loading}
              onClick={() => handleExport('xlsx')}
              className="border-emerald-300 text-emerald-800 hover:bg-emerald-50"
            >
              <FileSpreadsheet className="w-4 h-4 mr-1.5 text-emerald-600" />
              {exporting === 'xlsx' ? 'Exporting...' : 'Excel'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={exporting !== null || loading}
              onClick={() => handleExport('csv')}
              className="border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-4 h-4 mr-1.5 text-slate-500" />
              {exporting === 'csv' ? 'Exporting...' : 'CSV'}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={exporting !== null || loading}
              onClick={() => handleExport('pdf')}
              className="bg-red-700 hover:bg-red-800 text-white"
            >
              <FileText className="w-4 h-4 mr-1.5" />
              {exporting === 'pdf' ? 'Generating PDF...' : 'PDF'}
            </Button>
          </div>
        }
      />

      {isAuditor && (
        <Card className="p-3.5 bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs text-slate-700">
          <ShieldCheck className="w-5 h-5 text-red-700 shrink-0" />
          <span>
            <strong>Accountant / Auditor Read-Only Mode:</strong> You have full read and export access across all 15
            reports and audit trails. Modifying invoices, purchases, or production transactions is disabled.
          </span>
        </Card>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-red-800 text-xs">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Report Selector & Filters */}
      <Card className="p-4 border border-slate-200 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Select Report (15 Available)
            </label>
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-white focus:ring-1 focus:ring-red-600 focus:outline-none"
            >
              {['Sales & GST', 'Purchase & Stock', 'Production & Costing', 'Receivables'].map((group) => (
                <optgroup key={group} label={group}>
                  {REPORT_CATALOG.filter((r) => r.group === group).map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
            >
              <option value="">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">Product</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
            >
              <option value="">All Products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Transaction Status
            </label>
            <input
              type="text"
              placeholder="e.g. POSTED, WARNING, DRAFT"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
              Material Category
            </label>
            <input
              type="text"
              placeholder="e.g. Ingredients, Packaging"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchReport} className="flex-1 text-xs">
              <RefreshCw className="w-3.5 h-3.5 mr-1" />
              Apply
            </Button>
            <button
              onClick={resetFilters}
              title="Reset Filters"
              className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </Card>

      {/* Report Data Table */}
      <Card className="overflow-hidden border border-slate-200 shadow-sm">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-red-700" />
              {report?.title || 'Loading Report...'}
            </h3>
            {report?.subtitle && <p className="text-xs text-slate-500 mt-0.5">{report.subtitle}</p>}
          </div>

          {report?.summary && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(report.summary).map(([k, v]) => (
                <Badge key={k} variant="neutral">
                  {k}: {v}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/70 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[10px]">
                {report?.columns.map((col) => (
                  <th
                    key={col.key}
                    className={`py-3 px-4 ${
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                    }`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={Math.max(1, report?.columns.length || 1)} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-red-600" />
                    Querying PostgreSQL records...
                  </td>
                </tr>
              ) : !report || report.rows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, report?.columns.length || 1)} className="py-12 text-center text-slate-400">
                    No records found for this report with the active filters.
                  </td>
                </tr>
              ) : (
                report.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70">
                    {report.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`py-2.5 px-4 ${
                          col.align === 'right'
                            ? 'text-right font-mono'
                            : col.align === 'center'
                              ? 'text-center'
                              : 'text-left'
                        }`}
                      >
                        {String(row[col.key] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
