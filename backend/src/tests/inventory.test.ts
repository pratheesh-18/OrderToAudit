import assert from 'node:assert';
import test from 'node:test';
import { prisma } from '../config/db';
import { InventoryService } from '../services/inventory.service';
import { PurchaseService } from '../services/purchase.service';

test('Milestone 04: Inventory Opening Stock and Ledger recording', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin, 'Admin user must exist for testing');

  // Create a dedicated test raw material
  const testMaterial = await prisma.rawMaterial.create({
    data: {
      name: 'Organic Sesame Seeds',
      code: `RM-SES-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 180.0,
      reorderLevel: 50.0,
      currentStock: 0,
    },
  });

  // 1. Record Opening Stock
  const openingMovement = await InventoryService.recordOpeningStock(admin.id, {
    itemType: 'RAW_MATERIAL',
    itemId: testMaterial.id,
    quantity: 100,
    unit: 'KG',
    unitRate: 180.0,
    referenceDocument: 'OP-TEST-001',
    description: 'Initial physical inventory opening record',
  });

  assert.equal(openingMovement.movementType, 'OPENING_STOCK');
  assert.equal(Number(openingMovement.quantityIn), 100);
  assert.equal(Number(openingMovement.balanceAfter), 100);

  // Check updated raw material current stock
  const reloadedRM = await prisma.rawMaterial.findUnique({ where: { id: testMaterial.id } });
  assert.equal(Number(reloadedRM?.currentStock), 100);

  // 2. Test Stock Reconciliation
  const recon = await InventoryService.reconcileItemBalance('RAW_MATERIAL', testMaterial.id);
  assert.equal(recon.isReconciled, true);
  assert.equal(recon.variance, 0);
  assert.equal(recon.cachedCurrentStock, 100);
  assert.equal(recon.ledgerCalculatedStock, 100);

  // Clean up
  await prisma.auditLog.deleteMany({ where: { entityId: openingMovement.id } });
  await prisma.inventoryMovement.deleteMany({ where: { rawMaterialId: testMaterial.id } });
  await prisma.rawMaterial.delete({ where: { id: testMaterial.id } });
});

test('Milestone 04: Purchase Order creation, tax calculation and posting to inventory', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const supplier = await prisma.supplier.findFirst();
  assert.ok(admin && supplier, 'Admin and Supplier must exist');

  // Create two raw materials for the purchase test
  const rm1 = await prisma.rawMaterial.create({
    data: {
      name: 'Cardamom Whole Pods',
      code: `RM-CRD-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 1200.0,
      reorderLevel: 10.0,
      currentStock: 5.0,
    },
  });

  const rm2 = await prisma.rawMaterial.create({
    data: {
      name: 'Foil Pouches 250g',
      code: `RM-PCH-${Date.now()}`,
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 2.5,
      reorderLevel: 500.0,
      currentStock: 100.0,
    },
  });

  // 1. Create Purchase Order
  const po = await PurchaseService.createPurchaseOrder(admin.id, {
    supplierId: supplier.id,
    supplierInvoiceNo: 'INV-VEN-2026-99',
    notes: 'Urgent festival season replenishment',
    items: [
      {
        rawMaterialId: rm1.id,
        quantity: 20, // 20 * 1200 = 24000
        unit: 'KG',
        unitPrice: 1200.0,
        taxRate: 5.0, // 1200 tax
      },
      {
        rawMaterialId: rm2.id,
        quantity: 1000, // 1000 * 2.50 = 2500
        unit: 'PIECE',
        unitPrice: 2.5,
        taxRate: 18.0, // 450 tax
      },
    ],
  });

  assert.ok(po.poNumber.startsWith('PO-'));
  assert.equal(po.status, 'DRAFT');
  assert.equal(po.isPostedToInventory, false);
  assert.equal(Number(po.subtotal), 26500.0);
  assert.equal(Number(po.taxTotal), 1650.0);
  assert.equal(Number(po.totalAmount), 28150.0);

  // 2. Post Purchase Order to Inventory
  const postResult = await PurchaseService.postPurchaseToInventory(admin.id, po.id);
  assert.equal(postResult.purchaseOrder.status, 'RECEIVED');
  assert.equal(postResult.purchaseOrder.isPostedToInventory, true);
  assert.equal(postResult.movements.length, 2);

  // Check updated stock:
  // rm1 was 5, now 5 + 20 = 25
  const reloadedRm1 = await prisma.rawMaterial.findUnique({ where: { id: rm1.id } });
  assert.equal(Number(reloadedRm1?.currentStock), 25.0);

  // rm2 was 100, now 100 + 1000 = 1100
  const reloadedRm2 = await prisma.rawMaterial.findUnique({ where: { id: rm2.id } });
  assert.equal(Number(reloadedRm2?.currentStock), 1100.0);

  // 3. Test Duplicate Posting Prevention
  await assert.rejects(
    async () => {
      await PurchaseService.postPurchaseToInventory(admin.id, po.id);
    },
    { message: `Purchase order ${po.poNumber} has already been posted to inventory.` }
  );

  // Clean up
  await prisma.inventoryMovement.deleteMany({
    where: { rawMaterialId: { in: [rm1.id, rm2.id] } },
  });
  await prisma.purchaseItem.deleteMany({ where: { purchaseOrderId: po.id } });
  await prisma.auditLog.deleteMany({ where: { entityId: po.id } });
  await prisma.purchaseOrder.delete({ where: { id: po.id } });
  await prisma.rawMaterial.deleteMany({ where: { id: { in: [rm1.id, rm2.id] } } });
});

test('Milestone 04: Stock Adjustment with Negative Stock Prevention', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin);

  const testMaterial = await prisma.rawMaterial.create({
    data: {
      name: 'Dry Active Yeast',
      code: `RM-YST-${Date.now()}`,
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 250.0,
      reorderLevel: 20.0,
      currentStock: 30.0,
    },
  });

  // 1. Adjustment Increase (+15)
  const increaseMov = await InventoryService.recordStockAdjustment(admin.id, {
    itemType: 'RAW_MATERIAL',
    itemId: testMaterial.id,
    adjustmentType: 'INCREASE',
    quantity: 15,
    unit: 'KG',
    reason: 'Surplus found during quarterly shelf stock count',
  });

  assert.equal(Number(increaseMov.balanceAfter), 45.0);
  assert.equal(Number(increaseMov.quantityIn), 15.0);

  // 2. Adjustment Decrease (-10)
  const decreaseMov = await InventoryService.recordStockAdjustment(admin.id, {
    itemType: 'RAW_MATERIAL',
    itemId: testMaterial.id,
    adjustmentType: 'DECREASE',
    quantity: 10,
    unit: 'KG',
    reason: 'Moisture ingress spoilage discarded',
  });

  assert.equal(Number(decreaseMov.balanceAfter), 35.0);
  assert.equal(Number(decreaseMov.quantityOut), 10.0);

  // 3. Negative Stock Prevention: Attempt to decrease by 50 when stock is only 35
  await assert.rejects(
    async () => {
      await InventoryService.recordStockAdjustment(admin.id, {
        itemType: 'RAW_MATERIAL',
        itemId: testMaterial.id,
        adjustmentType: 'DECREASE',
        quantity: 50,
        unit: 'KG',
        reason: 'Attempted excessive write-off',
      });
    },
    (err: any) => {
      return err.message.includes('Insufficient stock: Cannot decrease 50 KG');
    }
  );

  // Clean up
  await prisma.auditLog.deleteMany({
    where: { entityId: { in: [increaseMov.id, decreaseMov.id] } },
  });
  await prisma.inventoryMovement.deleteMany({ where: { rawMaterialId: testMaterial.id } });
  await prisma.rawMaterial.delete({ where: { id: testMaterial.id } });
});
