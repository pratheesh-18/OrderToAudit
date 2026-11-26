import assert from 'node:assert';
import test from 'node:test';
import { prisma } from '../config/db';
import { InventoryService } from '../services/inventory.service';
import { PurchaseService } from '../services/purchase.service';
import { BomService } from '../services/bom.service';
import { ProductionService } from '../services/production.service';
import { CostingService } from '../services/costing.service';

test('Milestone 08: Weighted Average Costing Benchmark & Production Costing/Profitability', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const supplier = await prisma.supplier.findFirst({ where: { isActive: true } });
  assert.ok(admin && supplier);

  // 1. Setup Product (Selling Price ₹50/packet)
  const product = await prisma.product.create({
    data: {
      name: 'Costing Benchmark Murukku 200g',
      sku: `PROD-CST-${Date.now()}`,
      category: 'Snacks',
      packSize: '200g',
      sellingPrice: 50.0,
      gstRate: 5.0,
      hsnCode: '1905',
      unit: 'PACKET',
      currentStock: 0,
    },
  });

  // 2. Setup Flour with 0 stock, then Opening 100kg @ ₹42 + Purchase 60kg @ ₹45
  const rmFlour = await prisma.rawMaterial.create({
    data: {
      name: 'Costing Test Flour',
      code: `RM-CFLR-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 42.0,
      weightedAvgRate: 0,
      reorderLevel: 20,
      currentStock: 0,
    },
  });

  await InventoryService.recordOpeningStock(admin.id, {
    itemType: 'RAW_MATERIAL',
    itemId: rmFlour.id,
    quantity: 100,
    unit: 'KG',
    unitRate: 42.0,
    referenceDocument: 'OP-COST-01',
  });

  const po = await PurchaseService.createPurchaseOrder(admin.id, {
    supplierId: supplier.id,
    items: [
      {
        rawMaterialId: rmFlour.id,
        quantity: 60,
        unit: 'KG',
        unitPrice: 45.0,
        taxRate: 0,
      },
    ],
  });
  await PurchaseService.postPurchaseToInventory(admin.id, po.id);

  const flourAfterPurchase = await prisma.rawMaterial.findUniqueOrThrow({ where: { id: rmFlour.id } });
  assert.equal(Number(flourAfterPurchase.currentStock), 160);
  // (100 * 42 + 60 * 45) / 160 = 6900 / 160 = 43.125
  assert.equal(Number(flourAfterPurchase.weightedAvgRate), 43.125);

  // 3. Setup other ingredients & packaging
  const rmOil = await prisma.rawMaterial.create({
    data: {
      name: 'Costing Test Oil',
      code: `RM-COIL-${Date.now()}`,
      category: 'Ingredients',
      unit: 'LITER',
      purchaseRate: 120.0,
      weightedAvgRate: 120.0,
      reorderLevel: 10,
      currentStock: 30,
    },
  });

  const rmSpice = await prisma.rawMaterial.create({
    data: {
      name: 'Costing Test Spice Mix',
      code: `RM-CSPC-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 200.0,
      weightedAvgRate: 200.0,
      reorderLevel: 5,
      currentStock: 10,
    },
  });

  const rmPouch = await prisma.rawMaterial.create({
    data: {
      name: 'Costing Test Pouch',
      code: `RM-CPCH-${Date.now()}`,
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 1.5,
      weightedAvgRate: 1.5,
      reorderLevel: 50,
      currentStock: 500,
    },
  });

  const rmCarton = await prisma.rawMaterial.create({
    data: {
      name: 'Costing Test Carton',
      code: `RM-CCTN-${Date.now()}`,
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 12.0,
      weightedAvgRate: 12.0,
      reorderLevel: 10,
      currentStock: 50,
    },
  });

  const bom = await BomService.createOrReviseBom(admin.id, {
    productId: product.id,
    batchSize: 1,
    batchUnit: 'BATCH',
    expectedYield: 200,
    yieldUnit: 'PACKET',
    items: [
      { rawMaterialId: rmFlour.id, quantity: 40, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmOil.id, quantity: 10, unit: 'LITER', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmSpice.id, quantity: 1.2, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmPouch.id, quantity: 200, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
      { rawMaterialId: rmCarton.id, quantity: 10, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
    ],
  });

  // 4. Execute Production Run with Labour = ₹1,200 & Gas/Power = ₹600
  const run = await ProductionService.createProductionRun(admin.id, {
    productId: product.id,
    bomId: bom.id,
    batchMultiplier: 1,
    batchQuantity: 1,
    batchUnit: 'BATCH',
    actualGoodOutput: 188,
    outputUnit: 'PACKET',
    labourCost: 1200,
    gasPowerCost: 600,
    otherOverheadCost: 0,
    materials: [
      { rawMaterialId: rmFlour.id, actualQuantity: 40, unit: 'KG' },
      { rawMaterialId: rmOil.id, actualQuantity: 10.5, unit: 'LITER' },
      { rawMaterialId: rmSpice.id, actualQuantity: 1.2, unit: 'KG' },
      { rawMaterialId: rmPouch.id, actualQuantity: 188, damagedQuantity: 6, unit: 'PIECE' },
      { rawMaterialId: rmCarton.id, actualQuantity: 9, unit: 'PIECE' },
    ],
  });

  // Flour cost = 40 * 43.125 = 1725.00
  // Oil cost = 10.5 * 120 = 1260.00
  // Spice cost = 1.2 * 200 = 240.00
  // Raw Material Cost = 1725 + 1260 + 240 = 3225.00
  assert.equal(Number(run.rawMaterialCost), 3225.0);

  // Pouches cost = 194 * 1.5 = 291.00
  // Cartons cost = 9 * 12 = 108.00
  // Packaging Cost = 291 + 108 = 399.00
  assert.equal(Number(run.packagingCost), 399.0);
  assert.equal(Number(run.labourCost), 1200.0);
  assert.equal(Number(run.gasPowerCost), 600.0);

  // Total Production Cost = 3225 + 399 + 1200 + 600 = 5424.00
  assert.equal(Number(run.totalProductionCost), 5424.0);

  // Cost per Packet = 5424 / 188 = 28.8511
  assert.equal(Number(run.costPerUnit), 28.8511);

  // 5. Verify Costing Dashboard profitability aggregation
  const dashboard = await CostingService.getCostingDashboard();
  const prodSummary = dashboard.productProfitability.find((p) => p.productId === product.id);
  assert.ok(prodSummary);
  assert.equal(prodSummary.avgCostPerUnit, 28.8511);
  assert.equal(prodSummary.sellingPrice, 50.0);
  assert.equal(prodSummary.profitPerUnit, 21.1489);
  assert.equal(prodSummary.marginPercentage, 42.3);

  // 6. Test Overhead Recalculation
  const updatedRun = await CostingService.updateRunOverheads(admin.id, run.id, {
    labourCost: 1500,
    gasPowerCost: 700,
    otherOverheadCost: 100,
  });
  // New total = 3225 + 399 + 1500 + 700 + 100 = 5924.00
  assert.equal(Number(updatedRun.totalProductionCost), 5924.0);
  assert.equal(Number(updatedRun.costPerUnit), Number((5924 / 188).toFixed(4)));

  // Cleanup
  await prisma.inventoryMovement.deleteMany({
    where: {
      rawMaterialId: { in: [rmFlour.id, rmOil.id, rmSpice.id, rmPouch.id, rmCarton.id] },
    },
  });
  await prisma.inventoryMovement.deleteMany({ where: { productId: product.id } });
  await prisma.productionMaterial.deleteMany({ where: { productionRunId: run.id } });
  await prisma.productionRun.delete({ where: { id: run.id } });
  await prisma.bomItem.deleteMany({ where: { bomId: bom.id } });
  await prisma.bom.delete({ where: { id: bom.id } });
  await prisma.purchaseItem.deleteMany({ where: { purchaseOrderId: po.id } });
  await prisma.purchaseOrder.delete({ where: { id: po.id } });
  await prisma.auditLog.deleteMany({ where: { entityId: { in: [run.id, po.id] } } });
  await prisma.rawMaterial.deleteMany({
    where: { id: { in: [rmFlour.id, rmOil.id, rmSpice.id, rmPouch.id, rmCarton.id] } },
  });
  await prisma.product.delete({ where: { id: product.id } });
});
