import assert from 'node:assert';
import test from 'node:test';
import { prisma } from '../config/db';
import { ProductionService } from '../services/production.service';
import { BomService } from '../services/bom.service';

test('Milestone 05: Mandatory Benchmark - Murukku 200g Production Run with Variance Alerts and Inventory Balances', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin, 'Admin user must exist for testing');

  // 1. Setup Benchmark Product: Murukku 200 g (Initial Stock: 50 packets)
  const murukkuProduct = await prisma.product.create({
    data: {
      name: 'South Indian Murukku 200g',
      sku: `PROD-MRK-${Date.now()}`,
      category: 'Snacks & Savouries',
      packSize: '200g Packet',
      sellingPrice: 1.85,
      gstRate: 12.0,
      hsnCode: '1905',
      unit: 'PACKET',
      currentStock: 50.0, // Expected initial finished goods = 50 packets
      reorderLevel: 100.0,
    },
  });

  // 2. Setup Benchmark Raw Materials
  // Flour: initial 100 kg + simulated purchase of 60 kg = 160 kg
  const rmFlour = await prisma.rawMaterial.create({
    data: {
      name: 'Rice Flour & Urad Flour Blend',
      code: `RM-FLR-MRK-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 45.0,
      reorderLevel: 50.0,
      currentStock: 160.0, // 100 + 60 = 160 kg
    },
  });

  // Oil: initial 30 litres
  const rmOil = await prisma.rawMaterial.create({
    data: {
      name: 'Refined Groundnut Frying Oil',
      code: `RM-OIL-MRK-${Date.now()}`,
      category: 'Ingredients',
      unit: 'LITER',
      purchaseRate: 135.0,
      reorderLevel: 20.0,
      currentStock: 30.0, // Initial = 30 L
    },
  });

  // Spice Mix: initial 10 kg
  const rmSpice = await prisma.rawMaterial.create({
    data: {
      name: 'Sesame, Asafoetida & Red Chilli Seasoning',
      code: `RM-SPC-MRK-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 220.0,
      reorderLevel: 5.0,
      currentStock: 10.0,
    },
  });

  // Pouches: initial 500 pieces
  const rmPouches = await prisma.rawMaterial.create({
    data: {
      name: 'Murukku 200g Nitrogen Flush Pouches',
      code: `RM-PCH-MRK-${Date.now()}`,
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 1.5,
      reorderLevel: 100.0,
      currentStock: 500.0,
    },
  });

  // Cartons: initial 50 pieces
  const rmCartons = await prisma.rawMaterial.create({
    data: {
      name: 'Outer Corrugated Box (20 units/ctn)',
      code: `RM-CTN-MRK-${Date.now()}`,
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 12.0,
      reorderLevel: 10.0,
      currentStock: 50.0,
    },
  });

  // 3. Setup Benchmark BOM Recipe
  // 1 Batch formulation:
  // Expected output: 200 packets
  // Flour: 40 kg
  // Oil: 10 L
  // Spice mix: 1.2 kg
  // Pouches: 200 pieces
  // Cartons: 10 pieces
  const bom = await BomService.createOrReviseBom(admin.id, {
    productId: murukkuProduct.id,
    batchSize: 1,
    batchUnit: 'BATCH',
    expectedYield: 200,
    yieldUnit: 'PACKET',
    packagingNotes: 'Pack 200g in nitrogen-flushed printed metallic pouch, 20 pouches per outer carton.',
    items: [
      { rawMaterialId: rmFlour.id, quantity: 40, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmOil.id, quantity: 10, unit: 'LITER', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmSpice.id, quantity: 1.2, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
      { rawMaterialId: rmPouches.id, quantity: 200, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
      { rawMaterialId: rmCartons.id, quantity: 10, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
    ],
  });

  assert.ok(bom.id);
  assert.equal(Number(bom.expectedYield), 200);

  // 4. Verify BOM Requirements API Calculation
  const reqs = await ProductionService.getBomRequirements(murukkuProduct.id, bom.id, 1);
  assert.equal(reqs.expectedOutput, 200);
  assert.equal(reqs.materials.length, 5);

  // 5. Execute Production Run with Actual Benchmark Data:
  // Actual:
  // Flour: 40 kg
  // Oil: 10.5 L
  // Spice mix: 1.2 kg
  // Good output: 188 packets
  // Damaged pouches: 6
  // Cartons used: 9
  const run = await ProductionService.createProductionRun(admin.id, {
    productId: murukkuProduct.id,
    bomId: bom.id,
    batchMultiplier: 1,
    batchQuantity: 1,
    batchUnit: 'BATCH',
    actualGoodOutput: 188,
    outputUnit: 'PACKET',
    tolerancePercentage: 3.0, // Standard 3% tolerance
    notes: 'Benchmark test production run for Murukku 200g',
    materials: [
      {
        rawMaterialId: rmFlour.id,
        actualQuantity: 40,
        damagedQuantity: 0,
        scrapQuantity: 0,
        unit: 'KG',
      },
      {
        rawMaterialId: rmOil.id,
        actualQuantity: 10.5,
        damagedQuantity: 0,
        scrapQuantity: 0,
        unit: 'LITER',
      },
      {
        rawMaterialId: rmSpice.id,
        actualQuantity: 1.2,
        damagedQuantity: 0,
        scrapQuantity: 0,
        unit: 'KG',
      },
      {
        rawMaterialId: rmPouches.id,
        actualQuantity: 188, // 188 used in good output
        damagedQuantity: 6,   // 6 damaged pouches
        scrapQuantity: 0,
        unit: 'PIECE',
      },
      {
        rawMaterialId: rmCartons.id,
        actualQuantity: 9,
        damagedQuantity: 0,
        scrapQuantity: 0,
        unit: 'PIECE',
      },
    ],
  });

  assert.ok(run.id);
  assert.ok(run.runNumber.startsWith('PR-'));
  assert.equal(run.isPostedToInventory, true);
  assert.equal(run.status, 'COMPLETED');

  // -------------------------------------------------------------
  // VERIFY BENCHMARK VARIANCE ALERTS (Tolerance = 3%)
  // -------------------------------------------------------------
  // Yield Variance: ((188 - 200) / 200) * 100 = -6.00%
  assert.equal(Number(run.yieldVariancePercentage), -6.0);
  assert.equal(run.yieldStatus, 'WARNING', 'Yield variance of -6% must trigger WARNING alert (>3% tolerance)');

  // Oil Variance: ((10.5 - 10) / 10) * 100 = +5.00%
  const oilLine = (run as any).materials.find((m: any) => m.rawMaterialId === rmOil.id);
  assert.ok(oilLine);
  assert.equal(Number(oilLine.plannedQuantity), 10.0);
  assert.equal(Number(oilLine.actualQuantity), 10.5);
  assert.equal(Number(oilLine.varianceQuantity), 0.5);
  assert.equal(Number(oilLine.variancePercentage), 5.0);
  assert.equal(oilLine.status, 'WARNING', 'Oil variance of +5% must trigger WARNING alert (>3% tolerance)');

  // Flour Variance: ((40 - 40) / 40) * 100 = 0.00%
  const flourLine = (run as any).materials.find((m: any) => m.rawMaterialId === rmFlour.id);
  assert.ok(flourLine);
  assert.equal(Number(flourLine.variancePercentage), 0.0);
  assert.equal(flourLine.status, 'NORMAL');

  // Spice Mix Variance: ((1.2 - 1.2) / 1.2) * 100 = 0.00%
  const spiceLine = (run as any).materials.find((m: any) => m.rawMaterialId === rmSpice.id);
  assert.ok(spiceLine);
  assert.equal(Number(spiceLine.variancePercentage), 0.0);
  assert.equal(spiceLine.status, 'NORMAL');

  // Cartons Variance: ((9 - 10) / 10) * 100 = -10.00%
  const cartonLine = (run as any).materials.find((m: any) => m.rawMaterialId === rmCartons.id);
  assert.ok(cartonLine);
  assert.equal(Number(cartonLine.variancePercentage), -10.0);
  assert.equal(cartonLine.status, 'WARNING');

  // -------------------------------------------------------------
  // VERIFY CLOSING STOCK BALANCES
  // -------------------------------------------------------------
  // 1. Finished Goods: 50 initial + 188 actual good output = 238 packets
  const reloadedProduct = await prisma.product.findUnique({ where: { id: murukkuProduct.id } });
  assert.equal(Number(reloadedProduct?.currentStock), 238.0, 'Finished goods closing stock must be exactly 238');

  // 2. Oil Closing Balance: 30 initial - 10.5 consumed = 19.5 litres
  const reloadedOil = await prisma.rawMaterial.findUnique({ where: { id: rmOil.id } });
  assert.equal(Number(reloadedOil?.currentStock), 19.5, 'Oil closing stock must be exactly 19.5 litres');

  // 3. Flour Closing Balance after purchase and production: 100 + 60 - 40 = 120 kg
  const reloadedFlour = await prisma.rawMaterial.findUnique({ where: { id: rmFlour.id } });
  assert.equal(Number(reloadedFlour?.currentStock), 120.0, 'Flour closing stock must be exactly 120 kg');

  // 4. Pouches: 500 initial - (188 good + 6 damaged) = 306 pieces
  const reloadedPouches = await prisma.rawMaterial.findUnique({ where: { id: rmPouches.id } });
  assert.equal(Number(reloadedPouches?.currentStock), 306.0, 'Pouches closing stock must be exactly 306 pieces');

  // 5. Cartons: 50 initial - 9 used = 41 pieces
  const reloadedCartons = await prisma.rawMaterial.findUnique({ where: { id: rmCartons.id } });
  assert.equal(Number(reloadedCartons?.currentStock), 41.0, 'Cartons closing stock must be exactly 41 pieces');

  // -------------------------------------------------------------
  // VERIFY INVENTORY MOVEMENTS LEDGER AUDIT TRAIL
  // -------------------------------------------------------------
  const movements = await prisma.inventoryMovement.findMany({
    where: { referenceDocument: run.runNumber },
  });

  // 5 materials issued + 1 finished goods received = 6 movements
  assert.equal(movements.length, 6);

  const fgReceipt = movements.find((m) => m.itemType === 'PRODUCT');
  assert.ok(fgReceipt);
  assert.equal(fgReceipt.movementType, 'PRODUCTION_RECEIPT');
  assert.equal(Number(fgReceipt.quantityIn), 188.0);
  assert.equal(Number(fgReceipt.balanceAfter), 238.0);

  const oilIssue = movements.find((m) => m.rawMaterialId === rmOil.id);
  assert.ok(oilIssue);
  assert.equal(oilIssue.movementType, 'PRODUCTION_ISSUE');
  assert.equal(Number(oilIssue.quantityOut), 10.5);
  assert.equal(Number(oilIssue.balanceAfter), 19.5);

  const flourIssue = movements.find((m) => m.rawMaterialId === rmFlour.id);
  assert.ok(flourIssue);
  assert.equal(flourIssue.movementType, 'PRODUCTION_ISSUE');
  assert.equal(Number(flourIssue.quantityOut), 40.0);
  assert.equal(Number(flourIssue.balanceAfter), 120.0);

  // Clean up
  await prisma.inventoryMovement.deleteMany({ where: { referenceDocument: run.runNumber } });
  await prisma.productionMaterial.deleteMany({ where: { productionRunId: run.id } });
  await prisma.productionRun.delete({ where: { id: run.id } });
  await prisma.bomItem.deleteMany({ where: { bomId: bom.id } });
  await prisma.bom.delete({ where: { id: bom.id } });
  await prisma.rawMaterial.deleteMany({
    where: { id: { in: [rmFlour.id, rmOil.id, rmSpice.id, rmPouches.id, rmCartons.id] } },
  });
  await prisma.product.delete({ where: { id: murukkuProduct.id } });
});

test('Milestone 05: Batch Multiplier scaling for multi-batch production', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin);

  const product = await prisma.product.findFirst({ where: { isActive: true } });
  const rawMat = await prisma.rawMaterial.findFirst({ where: { isActive: true } });
  assert.ok(product && rawMat);

  // 1-item BOM with expected output 100
  const bom = await BomService.createOrReviseBom(admin.id, {
    productId: product.id,
    batchSize: 1,
    batchUnit: 'BATCH',
    expectedYield: 100,
    yieldUnit: 'PACKET',
    items: [{ rawMaterialId: rawMat.id, quantity: 25, unit: rawMat.unit, isPackaging: false, scrapPercentage: 0 }],
  });

  // Verify that for 3 batches (multiplier = 3), expected output is 300 and planned material is 75
  const reqs3 = await ProductionService.getBomRequirements(product.id, bom.id, 3);
  assert.equal(reqs3.expectedOutput, 300);
  assert.equal(reqs3.batchMultiplier, 3);
  assert.equal(reqs3.materials[0].plannedQuantity, 75);

  // Clean up
  await prisma.bomItem.deleteMany({ where: { bomId: bom.id } });
  await prisma.bom.delete({ where: { id: bom.id } });
});

test('Milestone 05: Production Run rejects when raw material stock is insufficient', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin);

  const product = await prisma.product.findFirst({ where: { isActive: true } });
  assert.ok(product);

  const scarceMat = await prisma.rawMaterial.create({
    data: {
      name: 'Scarce Saffron Extract',
      code: `RM-SAF-${Date.now()}`,
      category: 'Ingredients',
      unit: 'GRAM',
      purchaseRate: 500.0,
      reorderLevel: 50.0,
      currentStock: 10.0, // Only 10g in stock
    },
  });

  const bom = await BomService.createOrReviseBom(admin.id, {
    productId: product.id,
    batchSize: 1,
    batchUnit: 'BATCH',
    expectedYield: 50,
    yieldUnit: 'PACKET',
    items: [{ rawMaterialId: scarceMat.id, quantity: 5, unit: 'GRAM', isPackaging: false, scrapPercentage: 0 }],
  });

  // Attempt to consume 50g when current stock is only 10g
  await assert.rejects(
    async () => {
      await ProductionService.createProductionRun(admin.id, {
        productId: product.id,
        bomId: bom.id,
        batchMultiplier: 1,
        batchQuantity: 1,
        batchUnit: 'BATCH',
        actualGoodOutput: 50,
        outputUnit: 'PACKET',
        materials: [
          {
            rawMaterialId: scarceMat.id,
            actualQuantity: 50, // exceeds 10g
            damagedQuantity: 0,
            scrapQuantity: 0,
            unit: 'GRAM',
          },
        ],
      });
    },
    (err: any) => {
      return err.message.includes('Insufficient stock for');
    }
  );

  // Clean up
  await prisma.bomItem.deleteMany({ where: { bomId: bom.id } });
  await prisma.bom.delete({ where: { id: bom.id } });
  await prisma.rawMaterial.delete({ where: { id: scarceMat.id } });
});
