import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { prisma } from '../config/db';
import { CostingService } from './costing.service';

export interface ReportFilter {
  startDate?: string;
  endDate?: string;
  customerId?: string;
  productId?: string;
  status?: string;
  category?: string;
}

export interface ReportColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

export interface ReportResult {
  key: string;
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: Record<string, any>[];
  summary: Record<string, string | number>;
}

function buildDateRange(startDate?: string, endDate?: string): Prisma.DateTimeFilter | undefined {
  if (!startDate && !endDate) return undefined;
  const range: Prisma.DateTimeFilter = {};
  if (startDate) range.gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.lte = end;
  }
  return range;
}

export class ReportService {
  /**
   * Owner Executive Dashboard: Real-time KPIs & 6 Recharts datasets
   */
  static async getOwnerDashboard() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      todaysOrders,
      pendingOrders,
      invoices,
      rawMaterials,
      products,
      productionRuns,
      costingData,
      payments,
    ] = await Promise.all([
      prisma.salesOrder.findMany({ where: { orderDate: { gte: startOfToday } } }),
      prisma.salesOrder.findMany({ where: { status: 'PENDING' } }),
      prisma.invoice.findMany({
        where: { status: 'POSTED' },
        include: { items: true },
        orderBy: { invoiceDate: 'asc' },
      }),
      prisma.rawMaterial.findMany({ where: { isActive: true } }),
      prisma.product.findMany({ where: { isActive: true } }),
      prisma.productionRun.findMany({
        include: { product: true, materials: true },
        orderBy: { productionDate: 'asc' },
      }),
      CostingService.getCostingDashboard(),
      prisma.payment.findMany({ orderBy: { paymentDate: 'asc' } }),
    ]);

    const todaysOrdersValue = Number(
      todaysOrders.reduce((s, o) => s + Number(o.totalAmount), 0).toFixed(2)
    );
    const pendingOrdersValue = Number(
      pendingOrders.reduce((s, o) => s + Number(o.totalAmount), 0).toFixed(2)
    );
    const totalSales = Number(
      invoices.reduce((s, inv) => s + Number(inv.grandTotal), 0).toFixed(2)
    );
    const outstandingPayments = Number(
      invoices.reduce((s, inv) => s + Number(inv.outstandingAmount), 0).toFixed(2)
    );

    const rmOnly = rawMaterials.filter((r) => !r.category.toLowerCase().includes('pack'));
    const pkgOnly = rawMaterials.filter((r) => r.category.toLowerCase().includes('pack'));

    const rawMaterialStockValue = Number(
      rmOnly
        .reduce((s, r) => {
          const rate = Number(r.weightedAvgRate) > 0 ? Number(r.weightedAvgRate) : Number(r.purchaseRate);
          return s + Number(r.currentStock) * rate;
        }, 0)
        .toFixed(2)
    );

    const packagingStockValue = Number(
      pkgOnly
        .reduce((s, r) => {
          const rate = Number(r.weightedAvgRate) > 0 ? Number(r.weightedAvgRate) : Number(r.purchaseRate);
          return s + Number(r.currentStock) * rate;
        }, 0)
        .toFixed(2)
    );

    const finishedGoodsStockValue = Number(
      products.reduce((s, p) => s + Number(p.currentStock) * Number(p.sellingPrice), 0).toFixed(2)
    );

    const lowStockRm = rawMaterials.filter((r) => Number(r.currentStock) <= Number(r.reorderLevel));
    const lowStockProd = products.filter(
      (p) => Number(p.reorderLevel) > 0 && Number(p.currentStock) <= Number(p.reorderLevel)
    );
    const lowStockAlertsCount = lowStockRm.length + lowStockProd.length;

    const totalUnitsProduced = Number(
      productionRuns.reduce((s, r) => s + Number(r.actualGoodOutput), 0).toFixed(2)
    );
    const varianceAlertsCount = productionRuns.filter(
      (r) => r.yieldStatus === 'WARNING' || r.materials.some((m) => m.status === 'WARNING')
    ).length;

    // Chart 1 & 6: Monthly Sales, Revenue & Outstanding Trends
    const monthMap = new Map<string, { month: string; sales: number; collected: number; outstanding: number }>();
    for (const inv of invoices) {
      const d = new Date(inv.invoiceDate);
      const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      const entry = monthMap.get(label) || { month: label, sales: 0, collected: 0, outstanding: 0 };
      entry.sales = Number((entry.sales + Number(inv.grandTotal)).toFixed(2));
      entry.collected = Number((entry.collected + Number(inv.paidAmount)).toFixed(2));
      entry.outstanding = Number((entry.outstanding + Number(inv.outstandingAmount)).toFixed(2));
      monthMap.set(label, entry);
    }
    const monthlyTrends = Array.from(monthMap.values());

    // Chart 2: Product-wise Sales
    const prodSalesMap = new Map<string, { product: string; revenue: number; quantity: number }>();
    for (const inv of invoices) {
      for (const item of inv.items) {
        const entry = prodSalesMap.get(item.productName) || {
          product: item.productName,
          revenue: 0,
          quantity: 0,
        };
        entry.revenue = Number((entry.revenue + Number(item.lineTotal)).toFixed(2));
        entry.quantity = Number((entry.quantity + Number(item.quantity)).toFixed(2));
        prodSalesMap.set(item.productName, entry);
      }
    }

    // Chart 3: Production Output by Product
    const prodOutMap = new Map<string, { product: string; expected: number; actual: number }>();
    for (const run of productionRuns) {
      const entry = prodOutMap.get(run.product.name) || {
        product: run.product.name,
        expected: 0,
        actual: 0,
      };
      entry.expected = Number((entry.expected + Number(run.expectedOutput)).toFixed(2));
      entry.actual = Number((entry.actual + Number(run.actualGoodOutput)).toFixed(2));
      prodOutMap.set(run.product.name, entry);
    }

    // Chart 4: Wastage Analysis per Run
    const wastageAnalysis = productionRuns.slice(-10).map((run) => ({
      runNumber: run.runNumber,
      product: run.product.name,
      yieldVariancePct: Number(run.yieldVariancePercentage),
      damagedQty: Number(
        run.materials.reduce((s, m) => s + Number(m.damagedQuantity), 0).toFixed(2)
      ),
      scrapQty: Number(run.materials.reduce((s, m) => s + Number(m.scrapQuantity), 0).toFixed(2)),
    }));

    // Chart 5: Stock Levels by Category
    const stockLevels = [
      {
        category: 'Raw Materials',
        valuation: rawMaterialStockValue,
        itemCount: rmOnly.length,
        lowStockCount: rmOnly.filter((r) => Number(r.currentStock) <= Number(r.reorderLevel)).length,
      },
      {
        category: 'Packaging',
        valuation: packagingStockValue,
        itemCount: pkgOnly.length,
        lowStockCount: pkgOnly.filter((r) => Number(r.currentStock) <= Number(r.reorderLevel)).length,
      },
      {
        category: 'Finished Goods',
        valuation: finishedGoodsStockValue,
        itemCount: products.length,
        lowStockCount: lowStockProd.length,
      },
    ];

    return {
      kpis: {
        todaysOrdersCount: todaysOrders.length,
        todaysOrdersValue,
        totalSales,
        pendingOrdersCount: pendingOrders.length,
        pendingOrdersValue,
        rawMaterialStockValue,
        packagingStockValue,
        finishedGoodsStockValue,
        productionRunsCount: productionRuns.length,
        totalUnitsProduced,
        varianceAlertsCount,
        averageMarginPercentage: costingData.summary.averageMarginPercentage,
        totalProductionSpend: costingData.summary.totalProductionSpend,
        outstandingPayments,
        totalPaymentsCollected: Number(
          payments.reduce((s, p) => s + Number(p.amount), 0).toFixed(2)
        ),
        lowStockAlertsCount,
      },
      charts: {
        monthlySalesTrends: monthlyTrends,
        productWiseSales: Array.from(prodSalesMap.values()),
        productionOutput: Array.from(prodOutMap.values()),
        wastageAnalysis,
        stockLevels,
        revenueAndOutstanding: monthlyTrends,
      },
    };
  }

  /**
   * Unified generator for all 15 milestone reports with live PostgreSQL filters
   */
  static async generateReport(reportKey: string, filters: ReportFilter): Promise<ReportResult> {
    const dateRange = buildDateRange(filters.startDate, filters.endDate);

    switch (reportKey) {
      case 'monthly-sales-register': {
        const invoices = await prisma.invoice.findMany({
          where: {
            ...(dateRange ? { invoiceDate: dateRange } : {}),
            ...(filters.customerId ? { customerId: filters.customerId } : {}),
            ...(filters.status ? { status: filters.status as any } : {}),
          },
          orderBy: { invoiceDate: 'desc' },
        });
        const total = invoices.reduce((s, i) => s + Number(i.grandTotal), 0);
        return {
          key: reportKey,
          title: 'Monthly Sales Register',
          subtitle: 'Chronological register of posted and cancelled GST sales invoices.',
          columns: [
            { key: 'invoiceNumber', label: 'Invoice #' },
            { key: 'invoiceDate', label: 'Date' },
            { key: 'customerName', label: 'Customer' },
            { key: 'customerGstin', label: 'GSTIN' },
            { key: 'taxableTotal', label: 'Taxable (₹)', align: 'right' },
            { key: 'cgstTotal', label: 'CGST (₹)', align: 'right' },
            { key: 'sgstTotal', label: 'SGST (₹)', align: 'right' },
            { key: 'igstTotal', label: 'IGST (₹)', align: 'right' },
            { key: 'grandTotal', label: 'Grand Total (₹)', align: 'right' },
            { key: 'status', label: 'Status' },
          ],
          rows: invoices.map((i) => ({
            invoiceNumber: i.invoiceNumber,
            invoiceDate: new Date(i.invoiceDate).toISOString().split('T')[0],
            customerName: i.customerName,
            customerGstin: i.customerGstin || 'Unregistered',
            taxableTotal: Number(i.taxableTotal).toFixed(2),
            cgstTotal: Number(i.cgstTotal).toFixed(2),
            sgstTotal: Number(i.sgstTotal).toFixed(2),
            igstTotal: Number(i.igstTotal).toFixed(2),
            grandTotal: Number(i.grandTotal).toFixed(2),
            status: i.status,
          })),
          summary: { TotalInvoices: invoices.length, TotalValueINR: Number(total.toFixed(2)) },
        };
      }

      case 'customer-wise-sales': {
        const invoices = await prisma.invoice.findMany({
          where: {
            status: 'POSTED',
            ...(dateRange ? { invoiceDate: dateRange } : {}),
            ...(filters.customerId ? { customerId: filters.customerId } : {}),
          },
          include: { customer: true },
        });
        const map = new Map<string, any>();
        for (const inv of invoices) {
          const cur = map.get(inv.customerId) || {
            customerCode: inv.customer.code,
            customerName: inv.customer.name,
            customerType: inv.customer.customerType,
            state: inv.customer.state,
            invoiceCount: 0,
            taxableTotal: 0,
            taxTotal: 0,
            grandTotal: 0,
            paidAmount: 0,
            outstandingAmount: 0,
          };
          cur.invoiceCount += 1;
          cur.taxableTotal += Number(inv.taxableTotal);
          cur.taxTotal += Number(inv.taxTotal);
          cur.grandTotal += Number(inv.grandTotal);
          cur.paidAmount += Number(inv.paidAmount);
          cur.outstandingAmount += Number(inv.outstandingAmount);
          map.set(inv.customerId, cur);
        }
        const rows = Array.from(map.values()).map((r) => ({
          ...r,
          taxableTotal: r.taxableTotal.toFixed(2),
          taxTotal: r.taxTotal.toFixed(2),
          grandTotal: r.grandTotal.toFixed(2),
          paidAmount: r.paidAmount.toFixed(2),
          outstandingAmount: r.outstandingAmount.toFixed(2),
        }));
        return {
          key: reportKey,
          title: 'Customer-Wise Sales Summary',
          subtitle: 'Aggregated sales revenue, GST, and collections grouped by customer.',
          columns: [
            { key: 'customerCode', label: 'Code' },
            { key: 'customerName', label: 'Customer Name' },
            { key: 'customerType', label: 'Type' },
            { key: 'state', label: 'State' },
            { key: 'invoiceCount', label: 'Invoices', align: 'right' },
            { key: 'taxableTotal', label: 'Taxable (₹)', align: 'right' },
            { key: 'taxTotal', label: 'GST (₹)', align: 'right' },
            { key: 'grandTotal', label: 'Total Sales (₹)', align: 'right' },
            { key: 'paidAmount', label: 'Paid (₹)', align: 'right' },
            { key: 'outstandingAmount', label: 'Outstanding (₹)', align: 'right' },
          ],
          rows,
          summary: { Customers: rows.length },
        };
      }

      case 'product-wise-sales': {
        const items = await prisma.invoiceItem.findMany({
          where: {
            invoice: {
              status: 'POSTED',
              ...(dateRange ? { invoiceDate: dateRange } : {}),
              ...(filters.customerId ? { customerId: filters.customerId } : {}),
            },
            ...(filters.productId ? { productId: filters.productId } : {}),
          },
          include: { product: true },
        });
        const map = new Map<string, any>();
        for (const item of items) {
          const cur = map.get(item.productId) || {
            sku: item.sku,
            productName: item.productName,
            category: item.product.category,
            unit: item.unit,
            quantitySold: 0,
            taxableValue: 0,
            taxTotal: 0,
            lineTotal: 0,
          };
          cur.quantitySold += Number(item.quantity);
          cur.taxableValue += Number(item.taxableValue);
          cur.taxTotal += Number(item.cgstAmount) + Number(item.sgstAmount) + Number(item.igstAmount);
          cur.lineTotal += Number(item.lineTotal);
          map.set(item.productId, cur);
        }
        const rows = Array.from(map.values()).map((r) => ({
          ...r,
          quantitySold: r.quantitySold.toFixed(2),
          taxableValue: r.taxableValue.toFixed(2),
          taxTotal: r.taxTotal.toFixed(2),
          lineTotal: r.lineTotal.toFixed(2),
        }));
        return {
          key: reportKey,
          title: 'Product-Wise Sales Report',
          subtitle: 'Volume and revenue breakdown by finished product SKU.',
          columns: [
            { key: 'sku', label: 'SKU' },
            { key: 'productName', label: 'Product' },
            { key: 'category', label: 'Category' },
            { key: 'quantitySold', label: 'Qty Sold', align: 'right' },
            { key: 'unit', label: 'Unit' },
            { key: 'taxableValue', label: 'Taxable (₹)', align: 'right' },
            { key: 'taxTotal', label: 'GST (₹)', align: 'right' },
            { key: 'lineTotal', label: 'Total Sales (₹)', align: 'right' },
          ],
          rows,
          summary: { ProductsSold: rows.length },
        };
      }

      case 'gst-outward-supplies': {
        const invoices = await prisma.invoice.findMany({
          where: {
            status: 'POSTED',
            ...(dateRange ? { invoiceDate: dateRange } : {}),
            ...(filters.customerId ? { customerId: filters.customerId } : {}),
          },
        });
        const intra = invoices.filter((i) => !i.isInterstate);
        const inter = invoices.filter((i) => i.isInterstate);
        const summarize = (label: string, list: typeof invoices) => ({
          supplyType: label,
          invoiceCount: list.length,
          taxableTotal: list.reduce((s, i) => s + Number(i.taxableTotal), 0).toFixed(2),
          cgstTotal: list.reduce((s, i) => s + Number(i.cgstTotal), 0).toFixed(2),
          sgstTotal: list.reduce((s, i) => s + Number(i.sgstTotal), 0).toFixed(2),
          igstTotal: list.reduce((s, i) => s + Number(i.igstTotal), 0).toFixed(2),
          taxTotal: list.reduce((s, i) => s + Number(i.taxTotal), 0).toFixed(2),
          grandTotal: list.reduce((s, i) => s + Number(i.grandTotal), 0).toFixed(2),
        });
        const rows = [
          summarize('Intra-State (CGST + SGST)', intra),
          summarize('Interstate (IGST)', inter),
        ];
        return {
          key: reportKey,
          title: 'GST Outward Supplies Summary',
          subtitle: 'GSTR-1 style tax summary split by Intra-State and Interstate supplies.',
          columns: [
            { key: 'supplyType', label: 'Supply Type' },
            { key: 'invoiceCount', label: 'Invoices', align: 'right' },
            { key: 'taxableTotal', label: 'Taxable Value (₹)', align: 'right' },
            { key: 'cgstTotal', label: 'CGST (₹)', align: 'right' },
            { key: 'sgstTotal', label: 'SGST (₹)', align: 'right' },
            { key: 'igstTotal', label: 'IGST (₹)', align: 'right' },
            { key: 'taxTotal', label: 'Total Tax (₹)', align: 'right' },
            { key: 'grandTotal', label: 'Invoice Value (₹)', align: 'right' },
          ],
          rows,
          summary: { TotalInvoices: invoices.length },
        };
      }

      case 'purchase-register': {
        const purchases = await prisma.purchaseOrder.findMany({
          where: {
            ...(dateRange ? { orderDate: dateRange } : {}),
            ...(filters.status ? { status: filters.status as any } : {}),
          },
          include: { supplier: true },
          orderBy: { orderDate: 'desc' },
        });
        return {
          key: reportKey,
          title: 'Purchase Register',
          subtitle: 'Raw material & packaging procurement register with tax & posting status.',
          columns: [
            { key: 'poNumber', label: 'PO #' },
            { key: 'orderDate', label: 'Date' },
            { key: 'supplierName', label: 'Supplier' },
            { key: 'supplierInvoiceNo', label: 'Vendor Bill #' },
            { key: 'subtotal', label: 'Subtotal (₹)', align: 'right' },
            { key: 'taxTotal', label: 'GST (₹)', align: 'right' },
            { key: 'totalAmount', label: 'Total (₹)', align: 'right' },
            { key: 'status', label: 'Status' },
          ],
          rows: purchases.map((p) => ({
            poNumber: p.poNumber,
            orderDate: new Date(p.orderDate).toISOString().split('T')[0],
            supplierName: p.supplier.name,
            supplierInvoiceNo: p.supplierInvoiceNo || '-',
            subtotal: Number(p.subtotal).toFixed(2),
            taxTotal: Number(p.taxTotal).toFixed(2),
            totalAmount: Number(p.totalAmount).toFixed(2),
            status: p.status,
          })),
          summary: { PurchaseOrders: purchases.length },
        };
      }

      case 'raw-material-stock':
      case 'packaging-stock': {
        const isPackagingReport = reportKey === 'packaging-stock';
        const materials = await prisma.rawMaterial.findMany({
          where: {
            isActive: true,
            ...(filters.category ? { category: { contains: filters.category, mode: 'insensitive' } } : {}),
          },
          orderBy: { name: 'asc' },
        });
        const filtered = materials.filter((m) =>
          isPackagingReport
            ? m.category.toLowerCase().includes('pack')
            : !m.category.toLowerCase().includes('pack')
        );
        return {
          key: reportKey,
          title: isPackagingReport ? 'Packaging Stock Summary' : 'Raw Material Stock Summary',
          subtitle: isPackagingReport
            ? 'Live stock balances and weighted average valuation for packaging items.'
            : 'Live stock balances and weighted average valuation for raw ingredients.',
          columns: [
            { key: 'code', label: 'Code' },
            { key: 'name', label: 'Material Name' },
            { key: 'category', label: 'Category' },
            { key: 'currentStock', label: 'Current Stock', align: 'right' },
            { key: 'reorderLevel', label: 'Reorder Level', align: 'right' },
            { key: 'unit', label: 'Unit' },
            { key: 'weightedAvgRate', label: 'Avg Rate (₹)', align: 'right' },
            { key: 'stockValue', label: 'Stock Value (₹)', align: 'right' },
            { key: 'stockStatus', label: 'Status' },
          ],
          rows: filtered.map((m) => {
            const stock = Number(m.currentStock);
            const reorder = Number(m.reorderLevel);
            const rate = Number(m.weightedAvgRate) > 0 ? Number(m.weightedAvgRate) : Number(m.purchaseRate);
            return {
              code: m.code,
              name: m.name,
              category: m.category,
              currentStock: stock.toFixed(2),
              reorderLevel: reorder.toFixed(2),
              unit: m.unit,
              weightedAvgRate: rate.toFixed(3),
              stockValue: (stock * rate).toFixed(2),
              stockStatus: stock <= 0 ? 'OUT_OF_STOCK' : stock <= reorder ? 'LOW_STOCK' : 'NORMAL',
            };
          }),
          summary: { ItemsCount: filtered.length },
        };
      }

      case 'finished-goods-stock': {
        const products = await prisma.product.findMany({
          where: {
            isActive: true,
            ...(filters.productId ? { id: filters.productId } : {}),
            ...(filters.category ? { category: { contains: filters.category, mode: 'insensitive' } } : {}),
          },
          orderBy: { name: 'asc' },
        });
        return {
          key: reportKey,
          title: 'Finished Goods Stock Summary',
          subtitle: 'Saleable warehouse stock balances and selling valuation by SKU.',
          columns: [
            { key: 'sku', label: 'SKU' },
            { key: 'name', label: 'Product Name' },
            { key: 'category', label: 'Category' },
            { key: 'currentStock', label: 'Current Stock', align: 'right' },
            { key: 'reorderLevel', label: 'Reorder Level', align: 'right' },
            { key: 'unit', label: 'Unit' },
            { key: 'sellingPrice', label: 'Selling Price (₹)', align: 'right' },
            { key: 'stockValue', label: 'Stock Value (₹)', align: 'right' },
          ],
          rows: products.map((p) => {
            const stock = Number(p.currentStock);
            const price = Number(p.sellingPrice);
            return {
              sku: p.sku,
              name: p.name,
              category: p.category,
              currentStock: stock.toFixed(2),
              reorderLevel: Number(p.reorderLevel).toFixed(2),
              unit: p.unit,
              sellingPrice: price.toFixed(2),
              stockValue: (stock * price).toFixed(2),
            };
          }),
          summary: { TotalSKUs: products.length },
        };
      }

      case 'inventory-movement-ledger': {
        const movements = await prisma.inventoryMovement.findMany({
          where: {
            ...(dateRange ? { transactionDate: dateRange } : {}),
            ...(filters.productId ? { productId: filters.productId } : {}),
            ...(filters.category ? { itemCategory: { contains: filters.category, mode: 'insensitive' } } : {}),
            ...(filters.status ? { movementType: filters.status as any } : {}),
          },
          orderBy: { transactionDate: 'desc' },
          take: 500,
        });
        return {
          key: reportKey,
          title: 'Inventory Movement Ledger',
          subtitle: 'Auditable stock ledger of all inflows, production issues, dispatches, and adjustments.',
          columns: [
            { key: 'transactionDate', label: 'Date' },
            { key: 'referenceDocument', label: 'Ref Doc #' },
            { key: 'itemCode', label: 'Code' },
            { key: 'itemName', label: 'Item Name' },
            { key: 'itemCategory', label: 'Category' },
            { key: 'movementType', label: 'Type' },
            { key: 'quantityIn', label: 'In (+)', align: 'right' },
            { key: 'quantityOut', label: 'Out (-)', align: 'right' },
            { key: 'balanceAfter', label: 'Balance', align: 'right' },
            { key: 'unit', label: 'Unit' },
          ],
          rows: movements.map((m) => ({
            transactionDate: new Date(m.transactionDate).toISOString().split('T')[0],
            referenceDocument: m.referenceDocument,
            itemCode: m.itemCode,
            itemName: m.itemName,
            itemCategory: m.itemCategory,
            movementType: m.movementType,
            quantityIn: Number(m.quantityIn).toFixed(2),
            quantityOut: Number(m.quantityOut).toFixed(2),
            balanceAfter: Number(m.balanceAfter).toFixed(2),
            unit: m.unit,
          })),
          summary: { MovementsListed: movements.length },
        };
      }

      case 'production-report': {
        const runs = await prisma.productionRun.findMany({
          where: {
            ...(dateRange ? { productionDate: dateRange } : {}),
            ...(filters.productId ? { productId: filters.productId } : {}),
            ...(filters.status ? { yieldStatus: filters.status } : {}),
          },
          include: { product: true, bom: true },
          orderBy: { productionDate: 'desc' },
        });
        return {
          key: reportKey,
          title: 'Production Summary Report',
          subtitle: 'Batch execution summary with expected vs good output and unit costs.',
          columns: [
            { key: 'runNumber', label: 'Run #' },
            { key: 'productionDate', label: 'Date' },
            { key: 'productName', label: 'Product' },
            { key: 'bomVersion', label: 'BOM' },
            { key: 'expectedOutput', label: 'Expected', align: 'right' },
            { key: 'actualGoodOutput', label: 'Good Output', align: 'right' },
            { key: 'yieldVariancePercentage', label: 'Yield Var %', align: 'right' },
            { key: 'totalProductionCost', label: 'Total Cost (₹)', align: 'right' },
            { key: 'costPerUnit', label: 'Cost/Unit (₹)', align: 'right' },
            { key: 'yieldStatus', label: 'Status' },
          ],
          rows: runs.map((r) => ({
            runNumber: r.runNumber,
            productionDate: new Date(r.productionDate).toISOString().split('T')[0],
            productName: r.product.name,
            bomVersion: `v${r.bom.version}`,
            expectedOutput: Number(r.expectedOutput).toFixed(2),
            actualGoodOutput: Number(r.actualGoodOutput).toFixed(2),
            yieldVariancePercentage: `${Number(r.yieldVariancePercentage)}%`,
            totalProductionCost: Number(r.totalProductionCost).toFixed(2),
            costPerUnit: Number(r.costPerUnit).toFixed(2),
            yieldStatus: r.yieldStatus,
          })),
          summary: { ProductionRuns: runs.length },
        };
      }

      case 'planned-vs-actual': {
        const mats = await prisma.productionMaterial.findMany({
          where: {
            productionRun: {
              ...(dateRange ? { productionDate: dateRange } : {}),
              ...(filters.productId ? { productId: filters.productId } : {}),
            },
            ...(filters.status ? { status: filters.status } : {}),
          },
          include: {
            productionRun: { include: { product: true } },
            rawMaterial: true,
          },
          orderBy: { productionRun: { productionDate: 'desc' } },
        });
        return {
          key: reportKey,
          title: 'Planned vs Actual Material Consumption',
          subtitle: 'Line-by-line BOM planned quantity vs actual floor consumption and variance alerts.',
          columns: [
            { key: 'runNumber', label: 'Run #' },
            { key: 'productName', label: 'Product' },
            { key: 'materialName', label: 'Material' },
            { key: 'plannedQuantity', label: 'Planned', align: 'right' },
            { key: 'actualQuantity', label: 'Actual', align: 'right' },
            { key: 'damagedQuantity', label: 'Damaged', align: 'right' },
            { key: 'totalConsumed', label: 'Total Used', align: 'right' },
            { key: 'unit', label: 'Unit' },
            { key: 'variancePercentage', label: 'Variance %', align: 'right' },
            { key: 'status', label: 'Status' },
          ],
          rows: mats.map((m) => ({
            runNumber: m.productionRun.runNumber,
            productName: m.productionRun.product.name,
            materialName: m.rawMaterial.name,
            plannedQuantity: Number(m.plannedQuantity).toFixed(2),
            actualQuantity: Number(m.actualQuantity).toFixed(2),
            damagedQuantity: Number(m.damagedQuantity).toFixed(2),
            totalConsumed: Number(m.totalConsumed).toFixed(2),
            unit: m.unit,
            variancePercentage: `${Number(m.variancePercentage)}%`,
            status: m.status,
          })),
          summary: { MaterialLines: mats.length },
        };
      }

      case 'yield-and-wastage': {
        const runs = await prisma.productionRun.findMany({
          where: {
            ...(dateRange ? { productionDate: dateRange } : {}),
            ...(filters.productId ? { productId: filters.productId } : {}),
          },
          include: { product: true, materials: true },
          orderBy: { productionDate: 'desc' },
        });
        return {
          key: reportKey,
          title: 'Yield & Wastage Analysis Report',
          subtitle: 'Yield variance percentages, damaged packaging counts, and scrap wastage by production run.',
          columns: [
            { key: 'runNumber', label: 'Run #' },
            { key: 'productionDate', label: 'Date' },
            { key: 'productName', label: 'Product' },
            { key: 'expectedOutput', label: 'Expected', align: 'right' },
            { key: 'actualGoodOutput', label: 'Actual Good', align: 'right' },
            { key: 'yieldVariancePercentage', label: 'Yield Var %', align: 'right' },
            { key: 'damagedQty', label: 'Damaged Qty', align: 'right' },
            { key: 'scrapQty', label: 'Scrap Qty', align: 'right' },
            { key: 'yieldStatus', label: 'Alert Status' },
          ],
          rows: runs.map((r) => ({
            runNumber: r.runNumber,
            productionDate: new Date(r.productionDate).toISOString().split('T')[0],
            productName: r.product.name,
            expectedOutput: Number(r.expectedOutput).toFixed(2),
            actualGoodOutput: Number(r.actualGoodOutput).toFixed(2),
            yieldVariancePercentage: `${Number(r.yieldVariancePercentage)}%`,
            damagedQty: r.materials.reduce((s, m) => s + Number(m.damagedQuantity), 0).toFixed(2),
            scrapQty: r.materials.reduce((s, m) => s + Number(m.scrapQuantity), 0).toFixed(2),
            yieldStatus: r.yieldStatus,
          })),
          summary: { RunsAnalyzed: runs.length },
        };
      }

      case 'product-cost': {
        const costing = await CostingService.getCostingDashboard();
        const filtered = filters.productId
          ? costing.productProfitability.filter((p) => p.productId === filters.productId)
          : costing.productProfitability;
        return {
          key: reportKey,
          title: 'Product Cost & Profitability Report',
          subtitle: 'Unit cost using weighted average material rates + overheads vs selling price & margin.',
          columns: [
            { key: 'sku', label: 'SKU' },
            { key: 'productName', label: 'Product' },
            { key: 'totalUnitsProduced', label: 'Good Units', align: 'right' },
            { key: 'rawMaterialCost', label: 'Raw Mat (₹)', align: 'right' },
            { key: 'packagingCost', label: 'Packaging (₹)', align: 'right' },
            { key: 'overheads', label: 'Overheads (₹)', align: 'right' },
            { key: 'avgCostPerUnit', label: 'Cost/Unit (₹)', align: 'right' },
            { key: 'sellingPrice', label: 'Selling Price (₹)', align: 'right' },
            { key: 'profitPerUnit', label: 'Profit/Unit (₹)', align: 'right' },
            { key: 'marginPercentage', label: 'Margin %', align: 'right' },
          ],
          rows: filtered.map((p) => ({
            sku: p.sku,
            productName: p.productName,
            totalUnitsProduced: p.totalUnitsProduced.toFixed(2),
            rawMaterialCost: p.rawMaterialCost.toFixed(2),
            packagingCost: p.packagingCost.toFixed(2),
            overheads: (p.labourCost + p.gasPowerCost + p.otherOverheadCost).toFixed(2),
            avgCostPerUnit: p.avgCostPerUnit.toFixed(2),
            sellingPrice: p.sellingPrice.toFixed(2),
            profitPerUnit: p.profitPerUnit.toFixed(2),
            marginPercentage: `${p.marginPercentage}%`,
          })),
          summary: { ProductsCosted: filtered.length },
        };
      }

      case 'customer-payments': {
        const payments = await prisma.payment.findMany({
          where: {
            ...(dateRange ? { paymentDate: dateRange } : {}),
            ...(filters.customerId ? { customerId: filters.customerId } : {}),
            ...(filters.status ? { paymentMode: filters.status as any } : {}),
          },
          include: { invoice: true, customer: true, recordedBy: true },
          orderBy: { paymentDate: 'desc' },
        });
        return {
          key: reportKey,
          title: 'Customer Payments Report',
          subtitle: 'Detailed register of partial and full invoice settlements received.',
          columns: [
            { key: 'paymentNumber', label: 'Payment #' },
            { key: 'paymentDate', label: 'Date' },
            { key: 'invoiceNumber', label: 'Invoice #' },
            { key: 'customerName', label: 'Customer' },
            { key: 'paymentMode', label: 'Mode' },
            { key: 'referenceNumber', label: 'Ref / UTR' },
            { key: 'amount', label: 'Amount Paid (₹)', align: 'right' },
            { key: 'recordedBy', label: 'Recorded By' },
          ],
          rows: payments.map((p) => ({
            paymentNumber: p.paymentNumber,
            paymentDate: new Date(p.paymentDate).toISOString().split('T')[0],
            invoiceNumber: p.invoice.invoiceNumber,
            customerName: p.customer.name,
            paymentMode: p.paymentMode,
            referenceNumber: p.referenceNumber || '-',
            amount: Number(p.amount).toFixed(2),
            recordedBy: p.recordedBy?.name || 'Admin',
          })),
          summary: {
            PaymentsCount: payments.length,
            TotalCollectedINR: Number(payments.reduce((s, p) => s + Number(p.amount), 0).toFixed(2)),
          },
        };
      }

      case 'outstanding-receivables': {
        const invoices = await prisma.invoice.findMany({
          where: {
            status: 'POSTED',
            outstandingAmount: { gt: 0 },
            ...(dateRange ? { invoiceDate: dateRange } : {}),
            ...(filters.customerId ? { customerId: filters.customerId } : {}),
          },
          orderBy: { invoiceDate: 'asc' },
        });
        const nowMs = Date.now();
        return {
          key: reportKey,
          title: 'Outstanding Receivables with Ageing',
          subtitle: 'Unpaid and partially paid posted GST invoices categorized into ageing buckets.',
          columns: [
            { key: 'invoiceNumber', label: 'Invoice #' },
            { key: 'invoiceDate', label: 'Invoice Date' },
            { key: 'customerName', label: 'Customer' },
            { key: 'grandTotal', label: 'Invoice Total (₹)', align: 'right' },
            { key: 'paidAmount', label: 'Paid (₹)', align: 'right' },
            { key: 'outstandingAmount', label: 'Outstanding (₹)', align: 'right' },
            { key: 'daysOutstanding', label: 'Age (Days)', align: 'right' },
            { key: 'ageingBucket', label: 'Ageing Bucket' },
          ],
          rows: invoices.map((inv) => {
            const days = Math.max(0, Math.floor((nowMs - new Date(inv.invoiceDate).getTime()) / 86400000));
            const bucket =
              days <= 30 ? '0-30 Days' : days <= 60 ? '31-60 Days' : days <= 90 ? '61-90 Days' : '90+ Days';
            return {
              invoiceNumber: inv.invoiceNumber,
              invoiceDate: new Date(inv.invoiceDate).toISOString().split('T')[0],
              customerName: inv.customerName,
              grandTotal: Number(inv.grandTotal).toFixed(2),
              paidAmount: Number(inv.paidAmount).toFixed(2),
              outstandingAmount: Number(inv.outstandingAmount).toFixed(2),
              daysOutstanding: days,
              ageingBucket: bucket,
            };
          }),
          summary: {
            OpenInvoices: invoices.length,
            TotalOutstandingINR: Number(
              invoices.reduce((s, i) => s + Number(i.outstandingAmount), 0).toFixed(2)
            ),
          },
        };
      }

      default:
        throw new Error(`Unknown report key: ${reportKey}`);
    }
  }

  /**
   * Export filtered report results to CSV, Excel (.xlsx), or PDF (.pdf)
   */
  static async exportReport(
    reportKey: string,
    filters: ReportFilter,
    format: 'csv' | 'xlsx' | 'pdf'
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const report = await this.generateReport(reportKey, filters);
    const baseName = `${reportKey}-${new Date().toISOString().split('T')[0]}`;

    if (format === 'csv') {
      const escapeCsv = (val: any) => {
        const str = val === null || val === undefined ? '' : String(val);
        return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
      };
      const header = report.columns.map((c) => escapeCsv(c.label)).join(',');
      const lines = report.rows.map((row) =>
        report.columns.map((c) => escapeCsv(row[c.key])).join(',')
      );
      const csv = [header, ...lines].join('\r\n');
      return {
        buffer: Buffer.from(csv, 'utf-8'),
        contentType: 'text/csv; charset=utf-8',
        filename: `${baseName}.csv`,
      };
    }

    if (format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(report.title.slice(0, 31));

      sheet.addRow([report.title]);
      sheet.getRow(1).font = { bold: true, size: 14, color: { argb: 'FFB91C1C' } };
      sheet.addRow([report.subtitle]);
      sheet.addRow([]);

      const headerRow = sheet.addRow(report.columns.map((c) => c.label));
      headerRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB91C1C' } };
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      });

      for (const row of report.rows) {
        sheet.addRow(report.columns.map((c) => row[c.key] ?? ''));
      }

      sheet.columns.forEach((col) => {
        col.width = 18;
      });

      const arrayBuffer = await workbook.xlsx.writeBuffer();
      return {
        buffer: Buffer.from(arrayBuffer),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${baseName}.xlsx`,
      };
    }

    // PDF Export
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () =>
        resolve({
          buffer: Buffer.concat(chunks),
          contentType: 'application/pdf',
          filename: `${baseName}.pdf`,
        })
      );
      doc.on('error', reject);

      doc.fillColor('#B91C1C').fontSize(15).font('Helvetica-Bold').text(report.title, 30, 30);
      doc.fillColor('#475569').fontSize(9).font('Helvetica').text(report.subtitle, 30, 50);
      doc.text(`Generated: ${new Date().toLocaleString()} | Rows: ${report.rows.length}`, 30, 63);

      const startX = 30;
      const usableWidth = 780;
      const colWidth = usableWidth / Math.max(1, report.columns.length);
      let y = 85;

      const drawHeader = () => {
        doc.rect(startX, y, usableWidth, 20).fill('#B91C1C');
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.5);
        report.columns.forEach((col, idx) => {
          doc.text(col.label, startX + idx * colWidth + 3, y + 6, {
            width: colWidth - 6,
            align: col.align || 'left',
          });
        });
        y += 23;
      };

      drawHeader();
      doc.font('Helvetica').fillColor('#1E293B').fontSize(7.5);

      for (const row of report.rows) {
        if (y > 540) {
          doc.addPage({ margin: 30, size: 'A4', layout: 'landscape' });
          y = 35;
          drawHeader();
          doc.font('Helvetica').fillColor('#1E293B').fontSize(7.5);
        }
        report.columns.forEach((col, idx) => {
          doc.text(String(row[col.key] ?? ''), startX + idx * colWidth + 3, y, {
            width: colWidth - 6,
            align: col.align || 'left',
          });
        });
        y += 18;
        doc.moveTo(startX, y - 3).lineTo(startX + usableWidth, y - 3).strokeColor('#E2E8F0').stroke();
      }

      doc.end();
    });
  }
}
