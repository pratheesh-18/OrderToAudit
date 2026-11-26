import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Order-to-Audit database for Milestone 03 (Master Data)...');

  const adminPass = await bcrypt.hash('admin123', 10);
  const salesPass = await bcrypt.hash('sales123', 10);
  const supervisorPass = await bcrypt.hash('supervisor123', 10);
  const auditorPass = await bcrypt.hash('auditor123', 10);
  const ownerPass = await bcrypt.hash('owner123', 10);
  const staffPass = await bcrypt.hash('staff123', 10);

  // 1. Users & RBAC
  const admin = await prisma.user.upsert({
    where: { email: 'admin@ordertoaudit.com' },
    update: { passwordHash: adminPass, isActive: true },
    create: {
      email: 'admin@ordertoaudit.com',
      name: 'System Administrator',
      passwordHash: adminPass,
      role: Role.ADMIN,
      department: 'Executive Operations',
      phone: '+91 98765 43210',
    },
  });

  await prisma.user.upsert({
    where: { email: 'auditor@ordertoaudit.com' },
    update: { passwordHash: auditorPass, isActive: true },
    create: {
      email: 'auditor@ordertoaudit.com',
      name: 'Pratheesh P.S (Lead Auditor)',
      passwordHash: auditorPass,
      role: Role.AUDITOR,
      department: 'Quality & Audit Compliance',
      phone: '+91 98765 43211',
    },
  });

  const supervisor = await prisma.user.upsert({
    where: { email: 'supervisor@ordertoaudit.com' },
    update: { passwordHash: supervisorPass, isActive: true },
    create: {
      email: 'supervisor@ordertoaudit.com',
      name: 'Production Supervisor Kumar',
      passwordHash: supervisorPass,
      role: Role.PRODUCTION_SUPERVISOR,
      department: 'Food Manufacturing & Processing',
      phone: '+91 98765 43212',
    },
  });

  const salesUser = await prisma.user.upsert({
    where: { email: 'sales@ordertoaudit.com' },
    update: { passwordHash: salesPass, isActive: true },
    create: {
      email: 'sales@ordertoaudit.com',
      name: 'Vikram Singh (Field Sales)',
      passwordHash: salesPass,
      role: Role.SALESMAN,
      department: 'Sales & Distribution',
      phone: '+91 98765 43213',
    },
  });

  await prisma.user.upsert({
    where: { email: 'owner@ordertoaudit.com' },
    update: { passwordHash: ownerPass, isActive: true },
    create: {
      email: 'owner@ordertoaudit.com',
      name: 'Rajesh Sharma (Managing Director)',
      passwordHash: ownerPass,
      role: Role.OWNER,
      department: 'Executive Board',
      phone: '+91 98765 43214',
    },
  });

  await prisma.user.upsert({
    where: { email: 'deactivated@ordertoaudit.com' },
    update: { passwordHash: staffPass, isActive: false },
    create: {
      email: 'deactivated@ordertoaudit.com',
      name: 'Deactivated Former Employee',
      passwordHash: staffPass,
      role: Role.SALESMAN,
      department: 'Sales & Distribution',
      isActive: false,
      phone: '+91 98765 43215',
    },
  });

  // 2. RAW MATERIALS MASTER
  const rmFlour = await prisma.rawMaterial.upsert({
    where: { code: 'RM-WHT-FLR' },
    update: {},
    create: {
      code: 'RM-WHT-FLR',
      name: 'Hard Red Winter Wheat Flour Grade A',
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 0.85,
      reorderLevel: 500,
      currentStock: 2400,
      isActive: true,
    },
  });

  const rmOil = await prisma.rawMaterial.upsert({
    where: { code: 'RM-SUN-OIL' },
    update: {},
    create: {
      code: 'RM-SUN-OIL',
      name: 'Refined High-Oleic Sunflower Oil',
      category: 'Ingredients',
      unit: 'LITER',
      purchaseRate: 2.10,
      reorderLevel: 200,
      currentStock: 850,
      isActive: true,
    },
  });

  const rmSalt = await prisma.rawMaterial.upsert({
    where: { code: 'RM-YST-SLT' },
    update: {},
    create: {
      code: 'RM-YST-SLT',
      name: 'Active Dry Yeast & Sea Salt Premix',
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 3.40,
      reorderLevel: 50,
      currentStock: 180,
      isActive: true,
    },
  });

  const rmChoco = await prisma.rawMaterial.upsert({
    where: { code: 'RM-CHO-CHP' },
    update: {},
    create: {
      code: 'RM-CHO-CHP',
      name: 'Dark Chocolate Drops (54% Cocoa)',
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 6.80,
      reorderLevel: 100,
      currentStock: 320,
      isActive: true,
    },
  });

  const rmButter = await prisma.rawMaterial.upsert({
    where: { code: 'RM-BTR-UNS' },
    update: {},
    create: {
      code: 'RM-BTR-UNS',
      name: 'Pure Creamery Unsalted Butter',
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 5.20,
      reorderLevel: 150,
      currentStock: 450,
      isActive: true,
    },
  });

  const rmPouch = await prisma.rawMaterial.upsert({
    where: { code: 'RM-PCH-BRD' },
    update: {},
    create: {
      code: 'RM-PCH-BRD',
      name: 'Micro-Perforated Bread Freshness Pouch',
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 0.08,
      reorderLevel: 2000,
      currentStock: 8500,
      isActive: true,
    },
  });

  const rmBox = await prisma.rawMaterial.upsert({
    where: { code: 'RM-BOX-CKI' },
    update: {},
    create: {
      code: 'RM-BOX-CKI',
      name: 'Food-Grade Printed Cookie Carton Box',
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 0.22,
      reorderLevel: 1000,
      currentStock: 4200,
      isActive: true,
    },
  });

  const rmCarton = await prisma.rawMaterial.upsert({
    where: { code: 'RM-CTN-SHP' },
    update: {},
    create: {
      code: 'RM-CTN-SHP',
      name: 'Corrugated Master Shipping Shipper (24 units)',
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 1.15,
      reorderLevel: 200,
      currentStock: 900,
      isActive: true,
    },
  });

  // 3. PRODUCTS MASTER
  const prodBread = await prisma.product.upsert({
    where: { sku: 'PROD-BRD-400' },
    update: {},
    create: {
      sku: 'PROD-BRD-400',
      name: 'Artisan Whole Wheat Sandwich Bread',
      category: 'Bakery',
      description: 'Slow-fermented 100% whole wheat sliced loaf with crisp crust and soft crumb.',
      packSize: '400g Loaf',
      sellingPrice: 3.50,
      gstRate: 5.00,
      hsnCode: '1905',
      unit: 'PACKET',
      isActive: true,
    },
  });

  const prodCookie = await prisma.product.upsert({
    where: { sku: 'PROD-CKI-200' },
    update: {},
    create: {
      sku: 'PROD-CKI-200',
      name: 'Choco Chip Butter Cookies',
      category: 'Bakery & Confectionery',
      description: 'Rich dairy butter cookies studded with premium Belgian dark chocolate chips.',
      packSize: '200g Box',
      sellingPrice: 4.25,
      gstRate: 12.00,
      hsnCode: '1905',
      unit: 'BOX',
      isActive: true,
    },
  });

  const prodAtta = await prisma.product.upsert({
    where: { sku: 'PROD-FLR-05K' },
    update: {},
    create: {
      sku: 'PROD-FLR-05K',
      name: 'Organic Stoneground Atta',
      category: 'Flours & Grains',
      description: 'Chakki fresh stoneground whole wheat flour retaining 100% germ and dietary fiber.',
      packSize: '5kg Sack',
      sellingPrice: 8.90,
      gstRate: 5.00,
      hsnCode: '1101',
      unit: 'PACKET',
      isActive: true,
    },
  });

  const prodSourdough = await prisma.product.upsert({
    where: { sku: 'PROD-SRD-500' },
    update: {},
    create: {
      sku: 'PROD-SRD-500',
      name: 'Traditional Sourdough Round Boule',
      category: 'Bakery',
      description: 'Handcrafted sourdough fermented for 36 hours with wild starter cultures.',
      packSize: '500g Boule',
      sellingPrice: 5.75,
      gstRate: 5.00,
      hsnCode: '1905',
      unit: 'PIECE',
      isActive: true,
    },
  });

  // 4. CUSTOMERS MASTER
  await prisma.customer.upsert({
    where: { code: 'CUST-RET-01' },
    update: {},
    create: {
      code: 'CUST-RET-01',
      name: 'Metro Supermarkets Chain Ltd',
      customerType: 'Distributor',
      phone: '+91 98201 11222',
      email: 'orders@metrosupermarkets.com',
      address: 'Plot 42, Central Logistics Park, Navi Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      gstin: '27AAACM1234F1Z5',
      placeOfSupply: 'Maharashtra',
      isActive: true,
    },
  });

  await prisma.customer.upsert({
    where: { code: 'CUST-RET-02' },
    update: {},
    create: {
      code: 'CUST-RET-02',
      name: 'Green Leaf Organic Grocers',
      customerType: 'Retailer',
      phone: '+91 98450 33444',
      email: 'purchase@greenleafgrocers.in',
      address: '128 Indiranagar 100ft Road, Bengaluru',
      state: 'Karnataka',
      stateCode: '29',
      gstin: '29AABCG5678K1ZR',
      placeOfSupply: 'Karnataka',
      isActive: true,
    },
  });

  await prisma.customer.upsert({
    where: { code: 'CUST-DST-03' },
    update: {},
    create: {
      code: 'CUST-DST-03',
      name: 'Southern Provisions Wholesale Hub',
      customerType: 'Distributor',
      phone: '+91 94440 55666',
      email: 'supply@southernprovisions.com',
      address: '77 Mount Road, T. Nagar, Chennai',
      state: 'Tamil Nadu',
      stateCode: '33',
      gstin: '33AAECS9012L1Z9',
      placeOfSupply: 'Tamil Nadu',
      isActive: true,
    },
  });

  await prisma.customer.upsert({
    where: { code: 'CUST-RET-04' },
    update: {},
    create: {
      code: 'CUST-RET-04',
      name: 'Heritage Food Stores Ltd',
      customerType: 'Retailer',
      phone: '+91 98110 77888',
      email: 'accounts@heritagefoodstores.com',
      address: '14 Barakhamba Road, Connaught Place, New Delhi',
      state: 'Delhi',
      stateCode: '07',
      gstin: '07AABCH3456N1ZX',
      placeOfSupply: 'Delhi',
      isActive: true,
    },
  });

  // 5. SUPPLIERS MASTER
  await prisma.supplier.upsert({
    where: { code: 'SUPP-ML-01' },
    update: {},
    create: {
      code: 'SUPP-ML-01',
      name: 'Golden Grain Mills Ltd',
      contactPerson: 'Mr. Suresh Agarwal',
      phone: '+91 98230 44555',
      email: 'sales@goldengrainmills.com',
      address: 'Industrial Area Phase 2, Pune',
      state: 'Maharashtra',
      gstin: '27AAACG7890M1Z2',
      isActive: true,
    },
  });

  await prisma.supplier.upsert({
    where: { code: 'SUPP-OIL-02' },
    update: {},
    create: {
      code: 'SUPP-OIL-02',
      name: 'Purity Agro Refineries',
      contactPerson: 'Ms. Neha Patel',
      phone: '+91 98790 66777',
      email: 'commercial@purityagro.com',
      address: 'GIDC Industrial Estate, Vadodara',
      state: 'Gujarat',
      gstin: '24AAECP2345Q1Z8',
      isActive: true,
    },
  });

  await prisma.supplier.upsert({
    where: { code: 'SUPP-PKG-03' },
    update: {},
    create: {
      code: 'SUPP-PKG-03',
      name: 'EcoPack Polymer Solutions',
      contactPerson: 'Mr. David Fernandes',
      phone: '+91 98330 88999',
      email: 'contact@ecopackpolymer.com',
      address: 'MIDC Andheri East, Mumbai',
      state: 'Maharashtra',
      gstin: '27AABCE9876P1ZV',
      isActive: true,
    },
  });

  // 6. BOM RECIPES
  // Recipe for Bread
  const existingBreadBom = await prisma.bom.findFirst({
    where: { productId: prodBread.id, version: 1 },
  });

  if (!existingBreadBom) {
    await prisma.bom.create({
      data: {
        productId: prodBread.id,
        version: 1,
        isActive: true,
        batchSize: 100,
        batchUnit: 'KG',
        expectedYield: 240,
        yieldUnit: 'PACKET',
        packagingNotes: 'Pack in 400g micro-perforated food-grade bags, seal with twist tie, pack 24 packs per shipper carton.',
        notes: 'Standard 400g whole wheat sandwich loaf standard recipe formulation.',
        items: {
          create: [
            { rawMaterialId: rmFlour.id, quantity: 65, unit: 'KG', isPackaging: false, scrapPercentage: 0.5 },
            { rawMaterialId: rmOil.id, quantity: 3, unit: 'LITER', isPackaging: false, scrapPercentage: 0 },
            { rawMaterialId: rmSalt.id, quantity: 2.5, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
            { rawMaterialId: rmPouch.id, quantity: 242, unit: 'PIECE', isPackaging: true, scrapPercentage: 0.8 },
            { rawMaterialId: rmCarton.id, quantity: 10, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
          ],
        },
      },
    });
  }

  // Recipe for Cookies
  const existingCookieBom = await prisma.bom.findFirst({
    where: { productId: prodCookie.id, version: 1 },
  });

  if (!existingCookieBom) {
    await prisma.bom.create({
      data: {
        productId: prodCookie.id,
        version: 1,
        isActive: true,
        batchSize: 50,
        batchUnit: 'KG',
        expectedYield: 245,
        yieldUnit: 'BOX',
        packagingNotes: 'Pack 200g in moisture-barrier tray sealed inside branded outer display carton.',
        notes: 'Premium Belgian choco chip butter cookie standard batch formulation.',
        items: {
          create: [
            { rawMaterialId: rmFlour.id, quantity: 24, unit: 'KG', isPackaging: false, scrapPercentage: 0.5 },
            { rawMaterialId: rmButter.id, quantity: 14, unit: 'KG', isPackaging: false, scrapPercentage: 0.2 },
            { rawMaterialId: rmChoco.id, quantity: 10, unit: 'KG', isPackaging: false, scrapPercentage: 0.1 },
            { rawMaterialId: rmBox.id, quantity: 248, unit: 'PIECE', isPackaging: true, scrapPercentage: 1.2 },
          ],
        },
      },
    });
  }

  // 7. INVENTORY OPENING BALANCES & MOVEMENTS
  console.log('Seeding initial stock movements and opening balances...');

  // Update finished goods current stock & reorder levels
  await prisma.product.update({
    where: { id: prodBread.id },
    data: { currentStock: 350, reorderLevel: 100 },
  });
  await prisma.product.update({
    where: { id: prodCookie.id },
    data: { currentStock: 420, reorderLevel: 80 },
  });
  await prisma.product.update({
    where: { id: prodAtta.id },
    data: { currentStock: 180, reorderLevel: 50 },
  });
  await prisma.product.update({
    where: { id: prodSourdough.id },
    data: { currentStock: 90, reorderLevel: 40 },
  });

  const existingMovements = await prisma.inventoryMovement.count();
  if (existingMovements === 0) {
    // Record Opening Stock movements for Raw Materials
    await prisma.inventoryMovement.createMany({
      data: [
        {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmFlour.id,
          itemName: rmFlour.name,
          itemCode: rmFlour.code,
          itemCategory: rmFlour.category,
          movementType: 'OPENING_STOCK',
          quantityIn: 2500,
          quantityOut: 0,
          balanceAfter: 2500,
          unit: rmFlour.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Audited initial opening balance for financial year',
        },
        {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmOil.id,
          itemName: rmOil.name,
          itemCode: rmOil.code,
          itemCategory: rmOil.category,
          movementType: 'OPENING_STOCK',
          quantityIn: 400,
          quantityOut: 0,
          balanceAfter: 400,
          unit: rmOil.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Audited initial opening balance for financial year',
        },
        {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmButter.id,
          itemName: rmButter.name,
          itemCode: rmButter.code,
          itemCategory: rmButter.category,
          movementType: 'OPENING_STOCK',
          quantityIn: 250,
          quantityOut: 0,
          balanceAfter: 250,
          unit: rmButter.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Audited initial opening balance for financial year',
        },
        {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmPouch.id,
          itemName: rmPouch.name,
          itemCode: rmPouch.code,
          itemCategory: rmPouch.category,
          movementType: 'OPENING_STOCK',
          quantityIn: 5000,
          quantityOut: 0,
          balanceAfter: 5000,
          unit: rmPouch.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Audited packaging inventory opening balance',
        },
        {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmBox.id,
          itemName: rmBox.name,
          itemCode: rmBox.code,
          itemCategory: rmBox.category,
          movementType: 'OPENING_STOCK',
          quantityIn: 3000,
          quantityOut: 0,
          balanceAfter: 3000,
          unit: rmBox.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Audited packaging inventory opening balance',
        },
        // Finished Goods Opening Stocks
        {
          itemType: 'PRODUCT',
          productId: prodBread.id,
          itemName: prodBread.name,
          itemCode: prodBread.sku,
          itemCategory: 'Finished Goods',
          movementType: 'OPENING_STOCK',
          quantityIn: 350,
          quantityOut: 0,
          balanceAfter: 350,
          unit: prodBread.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Finished goods batch warehouse inventory',
        },
        {
          itemType: 'PRODUCT',
          productId: prodCookie.id,
          itemName: prodCookie.name,
          itemCode: prodCookie.sku,
          itemCategory: 'Finished Goods',
          movementType: 'OPENING_STOCK',
          quantityIn: 420,
          quantityOut: 0,
          balanceAfter: 420,
          unit: prodCookie.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Finished goods batch warehouse inventory',
        },
        {
          itemType: 'PRODUCT',
          productId: prodAtta.id,
          itemName: prodAtta.name,
          itemCode: prodAtta.sku,
          itemCategory: 'Finished Goods',
          movementType: 'OPENING_STOCK',
          quantityIn: 180,
          quantityOut: 0,
          balanceAfter: 180,
          unit: prodAtta.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Finished goods batch warehouse inventory',
        },
        {
          itemType: 'PRODUCT',
          productId: prodSourdough.id,
          itemName: prodSourdough.name,
          itemCode: prodSourdough.sku,
          itemCategory: 'Finished Goods',
          movementType: 'OPENING_STOCK',
          quantityIn: 90,
          quantityOut: 0,
          balanceAfter: 90,
          unit: prodSourdough.unit,
          referenceDocument: 'OP-STOCK-2026',
          referenceType: 'OPENING_STOCK',
          userId: admin.id,
          description: 'Finished goods batch warehouse inventory',
        },
      ],
    });
  }

  // 8. PURCHASE ORDERS & POSTED INVENTORY
  const suppGrain = await prisma.supplier.findFirst({ where: { code: 'SUPP-ML-01' } });
  const suppPack = await prisma.supplier.findFirst({ where: { code: 'SUPP-PKG-03' } });

  if (suppGrain) {
    const existingPo1 = await prisma.purchaseOrder.findFirst({
      where: { poNumber: 'PO-2026-0001' },
    });

    if (!existingPo1) {
      const po1 = await prisma.purchaseOrder.create({
        data: {
          poNumber: 'PO-2026-0001',
          supplierId: suppGrain.id,
          supplierInvoiceNo: 'GGM-INV-9921',
          status: 'RECEIVED',
          subtotal: 1125.0, // 2500 * 0.45
          taxTotal: 56.25,   // 5% GST
          totalAmount: 1181.25,
          notes: 'Bulk wheat grain consignment delivered and quality verified.',
          isPostedToInventory: true,
          postedAt: new Date(),
          createdById: admin.id,
          items: {
            create: [
              {
                rawMaterialId: rmFlour.id,
                quantity: 2500,
                unit: 'KG',
                unitPrice: 0.45,
                taxRate: 5.0,
                taxAmount: 56.25,
                totalAmount: 1181.25,
              },
            ],
          },
        },
      });

      // Also record the Purchase Receipt movement for PO-2026-0001
      await prisma.inventoryMovement.create({
        data: {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmFlour.id,
          itemName: rmFlour.name,
          itemCode: rmFlour.code,
          itemCategory: rmFlour.category,
          movementType: 'PURCHASE_RECEIPT',
          quantityIn: 2500,
          quantityOut: 0,
          balanceAfter: 5000,
          unit: rmFlour.unit,
          referenceDocument: po1.poNumber,
          referenceType: 'PURCHASE_ORDER',
          referenceId: po1.id,
          userId: admin.id,
          description: `Purchase receipt from Golden Grain Mills Ltd (Inv: GGM-INV-9921)`,
        },
      });

      // Update currentStock for flour to 5000
      await prisma.rawMaterial.update({
        where: { id: rmFlour.id },
        data: { currentStock: 5000 },
      });
    }
  }

  if (suppPack) {
    const existingPo2 = await prisma.purchaseOrder.findFirst({
      where: { poNumber: 'PO-2026-0002' },
    });

    if (!existingPo2) {
      await prisma.purchaseOrder.create({
        data: {
          poNumber: 'PO-2026-0002',
          supplierId: suppPack.id,
          supplierInvoiceNo: 'EP-BILL-4410',
          status: 'DRAFT',
          subtotal: 440.0, // 2000 pouches * 0.08 + 1000 boxes * 0.28
          taxTotal: 79.20, // 18% GST
          totalAmount: 519.20,
          notes: 'Awaiting warehouse inspection before posting to inventory ledger.',
          isPostedToInventory: false,
          createdById: admin.id,
          items: {
            create: [
              {
                rawMaterialId: rmPouch.id,
                quantity: 2000,
                unit: 'PIECE',
                unitPrice: 0.08,
                taxRate: 18.0,
                taxAmount: 28.80,
                totalAmount: 188.80,
              },
              {
                rawMaterialId: rmBox.id,
                quantity: 1000,
                unit: 'PIECE',
                unitPrice: 0.28,
                taxRate: 18.0,
                taxAmount: 50.40,
                totalAmount: 330.40,
              },
            ],
          },
        },
      });
    }
  }

  // 9. MILESTONE 05: MANDATORY BENCHMARK MURUKKU PRODUCTION RUN
  console.log('Seeding Benchmark Murukku 200g Product, Recipe and Production Run...');

  const prodMurukku = await prisma.product.upsert({
    where: { sku: 'PROD-MRK-200' },
    update: {},
    create: {
      sku: 'PROD-MRK-200',
      name: 'Murukku 200g',
      category: 'Snacks & Savouries',
      description: 'Traditional crunchy South Indian savoury snack made with rice flour and aromatic spices.',
      packSize: '200g Packet',
      sellingPrice: 1.85,
      gstRate: 12.0,
      hsnCode: '1905',
      unit: 'PACKET',
      currentStock: 238, // 50 initial + 188 actual output
      reorderLevel: 100,
      isActive: true,
    },
  });

  const rmFlourMrk = await prisma.rawMaterial.upsert({
    where: { code: 'RM-FLR-MRK' },
    update: {},
    create: {
      code: 'RM-FLR-MRK',
      name: 'Rice & Urad Flour Blend',
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 0.90,
      reorderLevel: 50,
      currentStock: 120, // 100 initial + 60 purchase - 40 consumed
      isActive: true,
    },
  });

  const rmOilMrk = await prisma.rawMaterial.upsert({
    where: { code: 'RM-OIL-MRK' },
    update: {},
    create: {
      code: 'RM-OIL-MRK',
      name: 'Refined Groundnut Frying Oil',
      category: 'Ingredients',
      unit: 'LITER',
      purchaseRate: 2.20,
      reorderLevel: 20,
      currentStock: 19.5, // 30 initial - 10.5 consumed
      isActive: true,
    },
  });

  const rmSpiceMrk = await prisma.rawMaterial.upsert({
    where: { code: 'RM-SPC-MRK' },
    update: {},
    create: {
      code: 'RM-SPC-MRK',
      name: 'Murukku Special Spice Mix',
      category: 'Ingredients',
      unit: 'KG',
      purchaseRate: 3.50,
      reorderLevel: 5,
      currentStock: 8.8, // 10 initial - 1.2 consumed
      isActive: true,
    },
  });

  const rmPouchMrk = await prisma.rawMaterial.upsert({
    where: { code: 'RM-PCH-MRK' },
    update: {},
    create: {
      code: 'RM-PCH-MRK',
      name: 'Murukku 200g Metallic Pouches',
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 0.05,
      reorderLevel: 100,
      currentStock: 306, // 500 initial - 194 consumed
      isActive: true,
    },
  });

  const rmCartonMrk = await prisma.rawMaterial.upsert({
    where: { code: 'RM-CTN-MRK' },
    update: {},
    create: {
      code: 'RM-CTN-MRK',
      name: 'Murukku Outer Shipper Carton (20 units)',
      category: 'Packaging',
      unit: 'PIECE',
      purchaseRate: 0.85,
      reorderLevel: 15,
      currentStock: 41, // 50 initial - 9 consumed
      isActive: true,
    },
  });

  // Murukku BOM Recipe (1 Batch formulation)
  let bomMurukku = await prisma.bom.findFirst({
    where: { productId: prodMurukku.id, version: 1 },
  });

  if (!bomMurukku) {
    bomMurukku = await prisma.bom.create({
      data: {
        productId: prodMurukku.id,
        version: 1,
        isActive: true,
        batchSize: 1,
        batchUnit: 'BATCH',
        expectedYield: 200,
        yieldUnit: 'PACKET',
        packagingNotes: 'Pack in 200g nitrogen flushed printed pouches, 20 units per outer shipper box.',
        notes: 'Standard Murukku 200g production batch formulation (Benchmark recipe).',
        items: {
          create: [
            { rawMaterialId: rmFlourMrk.id, quantity: 40, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
            { rawMaterialId: rmOilMrk.id, quantity: 10, unit: 'LITER', isPackaging: false, scrapPercentage: 0 },
            { rawMaterialId: rmSpiceMrk.id, quantity: 1.2, unit: 'KG', isPackaging: false, scrapPercentage: 0 },
            { rawMaterialId: rmPouchMrk.id, quantity: 200, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
            { rawMaterialId: rmCartonMrk.id, quantity: 10, unit: 'PIECE', isPackaging: true, scrapPercentage: 0 },
          ],
        },
      },
    });
  }

  // Benchmark Production Run PR-2026-0001
  const existingRun = await prisma.productionRun.findFirst({
    where: { runNumber: 'PR-2026-0001' },
  });

  if (!existingRun && bomMurukku) {
    await prisma.productionRun.create({
      data: {
        runNumber: 'PR-2026-0001',
        productId: prodMurukku.id,
        bomId: bomMurukku.id,
        batchMultiplier: 1,
        batchQuantity: 1,
        batchUnit: 'BATCH',
        expectedOutput: 200,
        actualGoodOutput: 188,
        outputUnit: 'PACKET',
        yieldVariancePercentage: -6.00,
        yieldStatus: 'WARNING', // -6% exceeds 3% tolerance
        status: 'COMPLETED',
        isPostedToInventory: true,
        productionDate: new Date(),
        supervisorId: supervisor.id,
        notes: 'Benchmark Murukku 200g batch run. Oil high consumption warning (+5%) and yield shortfall warning (-6%).',
        materials: {
          create: [
            {
              rawMaterialId: rmFlourMrk.id,
              isPackaging: false,
              plannedQuantity: 40,
              actualQuantity: 40,
              damagedQuantity: 0,
              scrapQuantity: 0,
              totalConsumed: 40,
              unit: 'KG',
              varianceQuantity: 0,
              variancePercentage: 0.0,
              status: 'NORMAL',
            },
            {
              rawMaterialId: rmOilMrk.id,
              isPackaging: false,
              plannedQuantity: 10,
              actualQuantity: 10.5,
              damagedQuantity: 0,
              scrapQuantity: 0,
              totalConsumed: 10.5,
              unit: 'LITER',
              varianceQuantity: 0.5,
              variancePercentage: 5.0,
              status: 'WARNING', // +5% exceeds 3% tolerance
            },
            {
              rawMaterialId: rmSpiceMrk.id,
              isPackaging: false,
              plannedQuantity: 1.2,
              actualQuantity: 1.2,
              damagedQuantity: 0,
              scrapQuantity: 0,
              totalConsumed: 1.2,
              unit: 'KG',
              varianceQuantity: 0,
              variancePercentage: 0.0,
              status: 'NORMAL',
            },
            {
              rawMaterialId: rmPouchMrk.id,
              isPackaging: true,
              plannedQuantity: 200,
              actualQuantity: 188,
              damagedQuantity: 6,
              scrapQuantity: 0,
              totalConsumed: 194,
              unit: 'PIECE',
              varianceQuantity: -6,
              variancePercentage: -3.0,
              status: 'NORMAL',
              notes: '6 damaged pouches in packing sealer machine',
            },
            {
              rawMaterialId: rmCartonMrk.id,
              isPackaging: true,
              plannedQuantity: 10,
              actualQuantity: 9,
              damagedQuantity: 0,
              scrapQuantity: 0,
              totalConsumed: 9,
              unit: 'PIECE',
              varianceQuantity: -1,
              variancePercentage: -10.0,
              status: 'WARNING',
            },
          ],
        },
      },
    });

    // Record inventory movements for the benchmark run
    await prisma.inventoryMovement.createMany({
      data: [
        {
          itemType: 'PRODUCT',
          productId: prodMurukku.id,
          itemName: prodMurukku.name,
          itemCode: prodMurukku.sku,
          itemCategory: 'Finished Goods',
          movementType: 'PRODUCTION_RECEIPT',
          quantityIn: 188,
          quantityOut: 0,
          balanceAfter: 238,
          unit: 'PACKET',
          referenceDocument: 'PR-2026-0001',
          referenceType: 'PRODUCTION_RUN',
          userId: supervisor.id,
          description: 'Benchmark production run good output (+188 packets)',
        },
        {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmOilMrk.id,
          itemName: rmOilMrk.name,
          itemCode: rmOilMrk.code,
          itemCategory: rmOilMrk.category,
          movementType: 'PRODUCTION_ISSUE',
          quantityIn: 0,
          quantityOut: 10.5,
          balanceAfter: 19.5,
          unit: 'LITER',
          referenceDocument: 'PR-2026-0001',
          referenceType: 'PRODUCTION_RUN',
          userId: supervisor.id,
          description: 'Frying oil consumption (-10.5 L)',
        },
        {
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rmFlourMrk.id,
          itemName: rmFlourMrk.name,
          itemCode: rmFlourMrk.code,
          itemCategory: rmFlourMrk.category,
          movementType: 'PRODUCTION_ISSUE',
          quantityIn: 0,
          quantityOut: 40,
          balanceAfter: 120,
          unit: 'KG',
          referenceDocument: 'PR-2026-0001',
          referenceType: 'PRODUCTION_RUN',
          userId: supervisor.id,
          description: 'Flour blend consumption (-40 kg)',
        },
      ],
    });
  }

  // 10. MILESTONE 06: CUSTOMER PRICING & SALES ORDERS
  console.log('Seeding Customer-Specific Pricing and Sales Orders...');
  const firstCustomer = await prisma.customer.findFirst({ where: { isActive: true } });
  const secondCustomer = await prisma.customer.findFirst({
    where: { isActive: true, id: { not: firstCustomer?.id } },
  });

  if (firstCustomer) {
    await prisma.customerPrice.upsert({
      where: {
        customerId_productId: {
          customerId: firstCustomer.id,
          productId: prodMurukku.id,
        },
      },
      update: {},
      create: {
        customerId: firstCustomer.id,
        productId: prodMurukku.id,
        customPrice: 1.65, // Special distributor rate (standard 1.85)
        isActive: true,
      },
    });

    const existingSo1 = await prisma.salesOrder.findFirst({ where: { orderNumber: 'SO-2026-0001' } });
    if (!existingSo1) {
      await prisma.salesOrder.create({
        data: {
          orderNumber: 'SO-2026-0001',
          customerId: firstCustomer.id,
          salesmanId: salesUser.id,
          status: 'PENDING',
          subtotal: 82.5, // 50 * 1.65
          taxTotal: 9.9,  // 12% GST
          totalAmount: 92.4,
          notes: 'Weekly distributor replenishment - urgent dispatch requested.',
          isStockDeducted: false,
          items: {
            create: [
              {
                productId: prodMurukku.id,
                quantity: 50,
                unit: 'PACKET',
                unitPrice: 1.65,
                isCustomPrice: true,
                gstRate: 12.0,
                taxAmount: 9.9,
                lineTotal: 92.4,
              },
            ],
          },
          statusHistory: {
            create: [
              {
                fromStatus: null,
                toStatus: 'PENDING',
                changedById: salesUser.id,
                reason: 'Order submitted by salesman',
              },
            ],
          },
        },
      });
    }

    const existingSo2 = await prisma.salesOrder.findFirst({ where: { orderNumber: 'SO-2026-0002' } });
    if (!existingSo2) {
      await prisma.salesOrder.create({
        data: {
          orderNumber: 'SO-2026-0002',
          customerId: (secondCustomer || firstCustomer).id,
          salesmanId: salesUser.id,
          status: 'APPROVED',
          approvedById: admin.id,
          approvedAt: new Date(),
          subtotal: 140.0, // 40 * 3.50
          taxTotal: 7.0,   // 5% GST
          totalAmount: 147.0,
          notes: 'Morning bakery route order.',
          isStockDeducted: false,
          items: {
            create: [
              {
                productId: prodBread.id,
                quantity: 40,
                unit: 'PACKET',
                unitPrice: 3.5,
                isCustomPrice: false,
                gstRate: 5.0,
                taxAmount: 7.0,
                lineTotal: 147.0,
              },
            ],
          },
          statusHistory: {
            create: [
              {
                fromStatus: null,
                toStatus: 'PENDING',
                changedById: salesUser.id,
                reason: 'Order submitted by salesman',
              },
              {
                fromStatus: 'PENDING',
                toStatus: 'APPROVED',
                changedById: admin.id,
                reason: 'Stock verified and order approved by Admin',
              },
            ],
          },
        },
      });
    }
  }

  console.log('Master data, Inventory, Purchases, Production Benchmark and Sales Orders seeded successfully!');
}

main()
  .catch((e) => {
    console.error('Master data seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
