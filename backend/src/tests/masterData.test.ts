import assert from 'node:assert';
import test from 'node:test';
import { ProductService } from '../services/product.service';
import { CustomerService } from '../services/customer.service';
import { SupplierService } from '../services/supplier.service';
import { RawMaterialService } from '../services/rawMaterial.service';
import { BomService } from '../services/bom.service';
import { prisma } from '../config/db';

test('Master Data: Product CRUD and duplicate SKU enforcement', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin);

  const testSku = `SKU-TST-${Date.now()}`;
  const product = await ProductService.createProduct(admin.id, {
    name: 'Test Multigrain Rusk',
    sku: testSku,
    category: 'Bakery',
    packSize: '300g Pack',
    sellingPrice: 2.75,
    gstRate: 5.0,
    hsnCode: '1905',
    unit: 'PACKET',
  });

  assert.equal(product.sku, testSku);
  assert.equal(Number(product.sellingPrice), 2.75);

  // Test duplicate SKU rejection
  await assert.rejects(
    async () => {
      await ProductService.createProduct(admin.id, {
        name: 'Another Product',
        sku: testSku,
        category: 'Bakery',
        packSize: '300g Pack',
        sellingPrice: 3.0,
        gstRate: 5.0,
        hsnCode: '1905',
        unit: 'PACKET',
      });
    },
    { message: `Product with SKU code '${testSku}' already exists.` }
  );

  // Update
  const updated = await ProductService.updateProduct(admin.id, product.id, {
    sellingPrice: 3.25,
  });
  assert.equal(Number(updated.sellingPrice), 3.25);

  // Toggle status
  const deactivated = await ProductService.toggleProductStatus(admin.id, product.id, false);
  assert.equal(deactivated.isActive, false);

  // Clean up
  await prisma.auditLog.deleteMany({ where: { entityId: product.id } });
  await prisma.product.delete({ where: { id: product.id } });
});

test('Master Data: Customer CRUD and duplicate code enforcement', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin);

  const testCode = `CUST-TST-${Date.now()}`;
  const customer = await CustomerService.createCustomer(admin.id, {
    name: 'National Distribution Ltd',
    code: testCode,
    customerType: 'Distributor',
    phone: '+91 99000 88888',
    address: 'Warehouse Zone B, Hyderabad',
    state: 'Telangana',
    stateCode: '36',
    gstin: '36AAACN9999M1Z3',
    placeOfSupply: 'Telangana',
  });

  assert.equal(customer.code, testCode);
  assert.equal(customer.customerType, 'Distributor');

  // Test duplicate code rejection
  await assert.rejects(
    async () => {
      await CustomerService.createCustomer(admin.id, {
        name: 'Duplicate Entity',
        code: testCode,
        customerType: 'Retailer',
        phone: '+91 99000 77777',
        address: 'Nowhere',
        state: 'Telangana',
        stateCode: '36',
        placeOfSupply: 'Telangana',
      });
    },
    { message: `Customer code '${testCode}' is already registered.` }
  );

  // Clean up
  await prisma.auditLog.deleteMany({ where: { entityId: customer.id } });
  await prisma.customer.delete({ where: { id: customer.id } });
});

test('Master Data: Raw Material CRUD and low stock filtering', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin);

  const testCode = `RM-TST-${Date.now()}`;
  const material = await RawMaterialService.createRawMaterial(admin.id, {
    name: 'Cane Sugar Crystal Grade',
    code: testCode,
    category: 'Ingredients',
    unit: 'KG',
    purchaseRate: 0.65,
    reorderLevel: 200,
    currentStock: 150, // below reorder level
  });

  assert.equal(material.code, testCode);

  // Query low stock materials
  const lowStock = await RawMaterialService.listRawMaterials(undefined, true);
  const found = lowStock.some((m) => m.id === material.id);
  assert.ok(found, 'Material below reorder level should appear in low stock query');

  // Clean up
  await prisma.auditLog.deleteMany({ where: { entityId: material.id } });
  await prisma.rawMaterial.delete({ where: { id: material.id } });
});

test('Master Data: BOM Recipe creation and versioning revision management', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  assert.ok(admin);

  const product = await prisma.product.create({
    data: {
      name: 'BOM Test Product',
      sku: `PROD-BOM-TST-${Date.now()}`,
      category: 'Bakery',
      packSize: '100g',
      sellingPrice: 5.0,
      gstRate: 5.0,
      hsnCode: '1905',
      unit: 'PACKET',
    },
  });
  const rawMaterial = await prisma.rawMaterial.findFirst();
  assert.ok(product && rawMaterial);

  // Create initial BOM version
  const bomV1 = await BomService.createOrReviseBom(admin.id, {
    productId: product.id,
    batchSize: 100,
    batchUnit: 'KG',
    expectedYield: 240,
    yieldUnit: 'PACKET',
    items: [
      {
        rawMaterialId: rawMaterial.id,
        quantity: 50,
        unit: 'KG',
        isPackaging: false,
        scrapPercentage: 1.0,
      },
    ],
  });

  assert.ok(bomV1.version >= 1);
  assert.equal(bomV1.isActive, true);

  // Revise BOM: must increment version and mark previous version inactive
  const bomV2 = await BomService.createOrReviseBom(admin.id, {
    productId: product.id,
    batchSize: 100,
    batchUnit: 'KG',
    expectedYield: 242,
    yieldUnit: 'PACKET',
    items: [
      {
        rawMaterialId: rawMaterial.id,
        quantity: 52,
        unit: 'KG',
        isPackaging: false,
        scrapPercentage: 0.5,
      },
    ],
  });

  assert.equal(bomV2.version, bomV1.version + 1, 'New revision version must be previous + 1');
  assert.equal(bomV2.isActive, true, 'New revision must be active');

  // Verify previous version was marked inactive
  const reloadedV1 = await prisma.bom.findUnique({ where: { id: bomV1.id } });
  assert.equal(reloadedV1?.isActive, false, 'Prior version must be marked inactive');

  // Clean up test revisions
  await prisma.bomItem.deleteMany({ where: { bomId: { in: [bomV1.id, bomV2.id] } } });
  await prisma.auditLog.deleteMany({ where: { entityId: { in: [bomV1.id, bomV2.id] } } });
  await prisma.bom.deleteMany({ where: { id: { in: [bomV1.id, bomV2.id] } } });
  await prisma.product.delete({ where: { id: product.id } });
});
