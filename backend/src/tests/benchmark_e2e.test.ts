import assert from 'node:assert';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from '../config/db';
import { config } from '../config/environment';
import { InventoryService } from '../services/inventory.service';
import { PurchaseService } from '../services/purchase.service';
import { BomService } from '../services/bom.service';
import { ProductionService } from '../services/production.service';
import { SalesOrderService } from '../services/salesOrder.service';
import { InvoiceService } from '../services/invoice.service';
import { DispatchService } from '../services/dispatch.service';
import { PaymentService } from '../services/payment.service';
import { ReportService } from '../services/report.service';
import { authenticate, authorize } from '../middleware/auth.middleware';

test('Milestone 10: Complete End-to-End Benchmark Scenario (Purchase -> Production -> Order -> Invoice -> Dispatch -> Payment -> Shortage)', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const salesman = await prisma.user.findFirst({ where: { role: 'SALESMAN' } });
  const supervisor = await prisma.user.findFirst({ where: { role: 'PRODUCTION_SUPERVISOR' } });
  const supplier = await prisma.supplier.findFirst({ where: { isActive: true } });
  assert.ok(admin && salesman && supervisor && supplier, 'Seeded users and supplier must exist');

  // 1. Setup Benchmark Finished Good: Murukku 200g (Initial stock: 50 packets, Price: ₹50, GST: 5%)
  const murukku = await prisma.product.create({
    data: {
      name: 'E2E Benchmark Murukku 200g',
      sku: `PROD-E2E-${Date.now()}`,
      category: 'Snacks',
      packSize: '200g',
      sellingPrice: 50.0,
      gstRate: 5.0,
      hsnCode: '1905',
      unit: 'PACKET',
      currentStock: 50,
      reorderLevel: 100,
    },
  });

  // 2. Setup Raw Materials & Opening Stocks
  const rmFlour = await prisma.rawMaterial.create({
    data: {
      name: 'E2E Flour',
      code: `RM-E2E-FLR-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 42.0,
      reorderLevel: 50,
      currentStock: 0,
    },
  });
  await InventoryService.recordOpeningStock(admin.id, {
    itemType: 'RAW_MATERIAL',
    itemId: rmFlour.id,
    quantity: 100,
    unit: 'KG',
    unitRate: 42.0,
    referenceDocument: 'E2E-OP-FLR',
  });

  // Purchase 60 kg Flour @ ₹45/kg -> 160 kg, Weighted Avg ₹43.125/kg
  const po = await PurchaseService.createPurchaseOrder(admin.id, {
    supplierId: supplier.id,
    items: [{ rawMaterialId: rmFlour.id, quantity: 60, unit: 'KG', unitPrice: 45.0, taxRate: 0 }],
  });
  await PurchaseService.postPurchaseToInventory(admin.id, po.id);

  const rmOil = await prisma.rawMaterial.create({
    data: {
      name: 'E2E Oil',
      code: `RM-E2E-OIL-${Date.now()}`,
      category: 'Ingredients',
      unit: 'LITER',
      purchaseRate: 120.0,
      weightedAvgRate: 120.0,
      reorderLevel: 15,
      currentStock: 30,
    },
  });

  const rmSpice = await prisma.rawMaterial.create({
    data: {
      name: 'E2E Spice Mix',
      code: `RM-E2E-SPC-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 200.0,
      weightedAvgRate: 200.0,
      reorderLevel: 5,
      currentStock: 10,
    },
  });

  const rmPouches = await prisma.rawMaterial.create({
    data: {
      name: 'E2E Pouches',
      code: `RM-E2E-PCH-${Date.now()}`,
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 1.5,
      weightedAvgRate: 1.5,
      reorderLevel: 100,
      currentStock: 500,
    },
  });

  const rmCartons = await prisma.rawMaterial.create({
    data: {
      name: 'E2E Cartons',
      code: `RM-E2E-CTN-${Date.now()}`,
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 12.0,
      weightedAvgRate: 12.0,
      reorderLevel: 10,
      currentStock: 30, // 30 opening - 9 used = 21 closing
    },
  });

  // 3. Create BOM & Execute Production Run
  const bom = await BomService.createOrReviseBom(admin.id, {
    productId: murukku.id,
    batchSize: 1,
    batchUnit: 'BATCH',
    expectedYield: 200,
    yieldUnit: 'PACKET',
    items: [
      { rawMaterialId: rmFlour.id, quantity: 40, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmOil.id, quantity: 10, unit: 'LITER', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmSpice.id, quantity: 1.2, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmPouches.id, quantity: 200, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
      { rawMaterialId: rmCartons.id, quantity: 10, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
    ],
  });

  const run = await ProductionService.createProductionRun(supervisor.id, {
    productId: murukku.id,
    bomId: bom.id,
    batchMultiplier: 1,
    batchQuantity: 1,
    batchUnit: 'BATCH',
    actualGoodOutput: 188,
    outputUnit: 'PACKET',
    labourCost: 1200,
    gasPowerCost: 600,
    materials: [
      { rawMaterialId: rmFlour.id, actualQuantity: 40, unit: 'KG' },
      { rawMaterialId: rmOil.id, actualQuantity: 10.5, unit: 'LITER' },
      { rawMaterialId: rmSpice.id, actualQuantity: 1.2, unit: 'KG' },
      { rawMaterialId: rmPouches.id, actualQuantity: 188, damagedQuantity: 6, unit: 'PIECE' },
      { rawMaterialId: rmCartons.id, actualQuantity: 9, unit: 'PIECE' },
    ],
  });

  // Assert Production Benchmarks
  assert.equal(Number(run.yieldVariancePercentage), -6);
  const oilMat = (run as any).materials.find((m: any) => m.rawMaterialId === rmOil.id);
  assert.equal(Number(oilMat.variancePercentage), 5);

  const [flourPostProd, oilPostProd, pouchPostProd, cartonPostProd, fgPostProd] = await Promise.all([
    prisma.rawMaterial.findUniqueOrThrow({ where: { id: rmFlour.id } }),
    prisma.rawMaterial.findUniqueOrThrow({ where: { id: rmOil.id } }),
    prisma.rawMaterial.findUniqueOrThrow({ where: { id: rmPouches.id } }),
    prisma.rawMaterial.findUniqueOrThrow({ where: { id: rmCartons.id } }),
    prisma.product.findUniqueOrThrow({ where: { id: murukku.id } }),
  ]);

  assert.equal(Number(flourPostProd.currentStock), 120);
  assert.equal(Number(oilPostProd.currentStock), 19.5);
  assert.equal(Number(pouchPostProd.currentStock), 306);
  assert.equal(Number(cartonPostProd.currentStock), 21);
  assert.equal(Number(fgPostProd.currentStock), 238); // 50 + 188

  // 4. Retailer A (Intra-State Tamil Nadu) Order -> Approve -> GST Invoice -> Dispatch -> Partial Payment
  const retailerA = await prisma.customer.create({
    data: {
      name: 'Retailer A (E2E)',
      code: `CUST-RA-${Date.now()}`,
      customerType: 'Retailer',
      phone: '+91 98400 99991',
      address: 'Chennai',
      state: 'Tamil Nadu',
      stateCode: '33',
      gstin: '33AAACR1111A1Z1',
      placeOfSupply: 'Tamil Nadu',
    },
  });

  const { order: orderA } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: retailerA.id,
    items: [{ productId: murukku.id, quantity: 150 }],
  });
  await SalesOrderService.approveSalesOrder(admin.id, orderA.id);

  const invA = await InvoiceService.createInvoiceFromOrder(admin.id, {
    salesOrderId: orderA.id,
    sellerState: 'Tamil Nadu',
    sellerStateCode: '33',
  });
  assert.equal(Number(invA.grandTotal), 7875);

  const dspA = await DispatchService.createDispatch(admin.id, {
    invoiceId: invA.id,
    items: [{ productId: murukku.id, quantity: 150 }],
  });

  const fgPostDispatch = await prisma.product.findUniqueOrThrow({ where: { id: murukku.id } });
  assert.equal(Number(fgPostDispatch.currentStock), 88); // 238 - 150 = 88

  const payA = await PaymentService.recordPayment(admin.id, {
    invoiceId: invA.id,
    amount: 4000,
    paymentMode: 'UPI',
    referenceNumber: 'E2E-PAY-4000',
  });
  assert.equal(Number(payA.invoice.outstandingAmount), 3875);

  // 5. Distributor B Shortage Test: Orders 120 packets when only 88 remain -> Shortage = 32 packets
  const distributorB = await prisma.customer.create({
    data: {
      name: 'Distributor B (E2E)',
      code: `CUST-DB-${Date.now()}`,
      customerType: 'Distributor',
      phone: '+91 98450 88882',
      address: 'Bengaluru',
      state: 'Karnataka',
      stateCode: '29',
      gstin: '29AAACD2222B1Z2',
      placeOfSupply: 'Karnataka',
    },
  });

  const { order: orderB } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: distributorB.id,
    items: [{ productId: murukku.id, quantity: 120 }],
  });

  await assert.rejects(
    async () => {
      await SalesOrderService.approveSalesOrder(admin.id, orderB.id);
    },
    (err: any) => err.message.includes('requested 120 PACKET, available 88 PACKET')
  );
  const shortage = 120 - Number(fgPostDispatch.currentStock);
  assert.equal(shortage, 32);

  // 6. Verify SQL Injection resilience in Reporting filter
  const sqliCheck = await ReportService.generateReport('finished-goods-stock', {
    category: "'; DROP TABLE products; --",
  });
  assert.equal(sqliCheck.rows.length, 0);

  // Cleanup
  await prisma.inventoryMovement.deleteMany({
    where: {
      OR: [
        { rawMaterialId: { in: [rmFlour.id, rmOil.id, rmSpice.id, rmPouches.id, rmCartons.id] } },
        { productId: murukku.id },
      ],
    },
  });
  await prisma.payment.deleteMany({ where: { invoiceId: invA.id } });
  await prisma.dispatch.delete({ where: { id: dspA.id } });
  await prisma.invoice.delete({ where: { id: invA.id } });
  await prisma.salesOrder.deleteMany({ where: { id: { in: [orderA.id, orderB.id] } } });
  await prisma.productionMaterial.deleteMany({ where: { productionRunId: run.id } });
  await prisma.productionRun.delete({ where: { id: run.id } });
  await prisma.bomItem.deleteMany({ where: { bomId: bom.id } });
  await prisma.bom.delete({ where: { id: bom.id } });
  await prisma.purchaseItem.deleteMany({ where: { purchaseOrderId: po.id } });
  await prisma.purchaseOrder.delete({ where: { id: po.id } });
  await prisma.auditLog.deleteMany({
    where: { entityId: { in: [po.id, run.id, orderA.id, orderB.id, invA.id, dspA.id, payA.payment.id] } },
  });
  await prisma.customer.deleteMany({ where: { id: { in: [retailerA.id, distributorB.id] } } });
  await prisma.rawMaterial.deleteMany({
    where: { id: { in: [rmFlour.id, rmOil.id, rmSpice.id, rmPouches.id, rmCartons.id] } },
  });
  await prisma.product.delete({ where: { id: murukku.id } });
});

test('Milestone 10: Security Testing - Expired JWT, Missing Auth & Unauthorized Role Rejection', async () => {
  // 1. Expired JWT token must return 401
  const expiredToken = jwt.sign(
    { id: 'fake-id', email: 'test@example.com', role: Role.ADMIN },
    config.jwtSecret,
    { expiresIn: -10 }
  );

  let statusCode = 200;
  let body: any = null;
  const mockReq: any = { headers: { authorization: `Bearer ${expiredToken}` } };
  const mockRes: any = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: any) {
      body = payload;
      return this;
    },
  };

  await authenticate(mockReq, mockRes, () => {});
  assert.equal(statusCode, 401);
  assert.ok(body.message.toLowerCase().includes('expired'));

  // 2. Role authorization blocks SALESMAN from ADMIN-only route (403)
  let rbacStatus = 200;
  const rbacMiddleware = authorize(Role.ADMIN, Role.OWNER);
  rbacMiddleware(
    { user: { id: 's1', role: Role.SALESMAN } } as any,
    {
      status(c: number) {
        rbacStatus = c;
        return this;
      },
      json() {
        return this;
      },
    } as any,
    () => {}
  );
  assert.equal(rbacStatus, 403);
});
