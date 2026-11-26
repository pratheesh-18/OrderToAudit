import assert from 'node:assert';
import test from 'node:test';
import { Role } from '@prisma/client';
import { ReportService } from '../services/report.service';
import { authorize } from '../middleware/auth.middleware';

const ALL_15_REPORT_KEYS = [
  'monthly-sales-register',
  'customer-wise-sales',
  'product-wise-sales',
  'gst-outward-supplies',
  'purchase-register',
  'raw-material-stock',
  'packaging-stock',
  'finished-goods-stock',
  'inventory-movement-ledger',
  'production-report',
  'planned-vs-actual',
  'yield-and-wastage',
  'product-cost',
  'customer-payments',
  'outstanding-receivables',
];

test('Milestone 09: All 15 Reports generate structured database results and support CSV/XLSX/PDF export', async () => {
  for (const key of ALL_15_REPORT_KEYS) {
    const report = await ReportService.generateReport(key, {});
    assert.equal(report.key, key);
    assert.ok(report.title.length > 0);
    assert.ok(report.columns.length > 0, `${key} must define columns`);
    assert.ok(Array.isArray(report.rows), `${key} must return rows array`);
  }

  // Test Exports (CSV, XLSX, PDF) on raw-material-stock
  const csv = await ReportService.exportReport('raw-material-stock', {}, 'csv');
  assert.ok(csv.buffer.toString('utf-8').includes('Material Name'));

  const xlsx = await ReportService.exportReport('raw-material-stock', {}, 'xlsx');
  // XLSX files are ZIP archives starting with 'PK'
  assert.equal(xlsx.buffer.subarray(0, 2).toString(), 'PK');

  const pdf = await ReportService.exportReport('raw-material-stock', {}, 'pdf');
  assert.equal(pdf.buffer.subarray(0, 5).toString(), '%PDF-');
});

test('Milestone 09: Owner Dashboard returns all KPIs and 6 Recharts datasets', async () => {
  const dash = await ReportService.getOwnerDashboard();
  assert.ok(typeof dash.kpis.totalSales === 'number');
  assert.ok(typeof dash.kpis.rawMaterialStockValue === 'number');
  assert.ok(typeof dash.kpis.finishedGoodsStockValue === 'number');
  assert.ok(typeof dash.kpis.outstandingPayments === 'number');
  assert.ok(typeof dash.kpis.lowStockAlertsCount === 'number');

  assert.ok(Array.isArray(dash.charts.monthlySalesTrends));
  assert.ok(Array.isArray(dash.charts.productWiseSales));
  assert.ok(Array.isArray(dash.charts.productionOutput));
  assert.ok(Array.isArray(dash.charts.wastageAnalysis));
  assert.ok(Array.isArray(dash.charts.stockLevels));
  assert.equal(dash.charts.stockLevels.length, 3);
  assert.ok(Array.isArray(dash.charts.revenueAndOutstanding));
});

test('Milestone 09: Auditor role is strictly read-only on write authorization checks', async () => {
  const writeMiddleware = authorize(Role.ADMIN, Role.OWNER);
  let statusCode = 200;
  let nextCalled = false;

  const mockReq: any = { user: { id: 'aud-1', role: Role.AUDITOR } };
  const mockRes: any = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };

  writeMiddleware(mockReq, mockRes, () => {
    nextCalled = true;
  });

  assert.equal(statusCode, 403);
  assert.equal(nextCalled, false);
});
