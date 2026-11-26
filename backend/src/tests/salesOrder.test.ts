import assert from 'node:assert';
import test from 'node:test';
import { prisma } from '../config/db';
import { SalesOrderService } from '../services/salesOrder.service';

test('Milestone 06: Sales Order creation, customer-specific pricing, and zero stock deduction on create/approve', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const salesman = await prisma.user.findFirst({ where: { role: 'SALESMAN' } });
  const customer = await prisma.customer.findFirst({ where: { isActive: true } });
  assert.ok(admin && salesman && customer, 'Seeded users and customer must exist');

  // Create dedicated test product with 100 packets in stock
  const product = await prisma.product.create({
    data: {
      name: 'Test Masala Khakhra 200g',
      sku: `PROD-KHK-${Date.now()}`,
      category: 'Snacks',
      packSize: '200g',
      sellingPrice: 10.0,
      gstRate: 5.0,
      hsnCode: '1905',
      unit: 'PACKET',
      currentStock: 100,
      reorderLevel: 20,
    },
  });

  // Set customer-specific price of 8.00 (instead of standard 10.00)
  await SalesOrderService.setCustomerPrice(admin.id, {
    customerId: customer.id,
    productId: product.id,
    customPrice: 8.0,
    isActive: true,
  });

  const clientRequestId = `req-${Date.now()}`;

  // 1. Create order for 25 packets
  const { order, isDuplicate } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: customer.id,
    clientRequestId,
    notes: 'Priority morning delivery',
    items: [{ productId: product.id, quantity: 25 }],
  });

  assert.equal(isDuplicate, false);
  assert.equal(order.status, 'PENDING');
  assert.equal(order.isStockDeducted, false);
  // 25 * 8.00 = 200.00 subtotal; 5% GST = 10.00; total = 210.00
  assert.equal(Number(order.subtotal), 200.0);
  assert.equal(Number(order.taxTotal), 10.0);
  assert.equal(Number(order.totalAmount), 210.0);
  assert.equal(order.items[0].isCustomPrice, true);

  // Stock must remain 100 after order creation
  const stockAfterCreate = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  assert.equal(Number(stockAfterCreate.currentStock), 100);

  // 2. Duplicate submission test using same clientRequestId
  const dupResult = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: customer.id,
    clientRequestId,
    items: [{ productId: product.id, quantity: 25 }],
  });
  assert.equal(dupResult.isDuplicate, true);
  assert.equal(dupResult.order.id, order.id);

  // 3. Approve order -> stock still remains 100
  const approved = await SalesOrderService.approveSalesOrder(admin.id, order.id);
  assert.equal(approved.status, 'APPROVED');
  assert.equal(approved.statusHistory.length, 2); // PENDING -> APPROVED

  const stockAfterApprove = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  assert.equal(Number(stockAfterApprove.currentStock), 100);

  // 4. Dispatch order -> stock decreases to 75 and inventory movement created
  const dispatched = await SalesOrderService.dispatchSalesOrder(admin.id, order.id);
  assert.equal(dispatched.status, 'DISPATCHED');
  assert.equal(dispatched.isStockDeducted, true);
  assert.equal(dispatched.statusHistory.length, 3); // PENDING -> APPROVED -> DISPATCHED

  const stockAfterDispatch = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  assert.equal(Number(stockAfterDispatch.currentStock), 75);

  const movements = await prisma.inventoryMovement.findMany({
    where: { referenceDocument: order.orderNumber },
  });
  assert.equal(movements.length, 1);
  assert.equal(movements[0].movementType, 'SALES_DISPATCH');
  assert.equal(Number(movements[0].quantityOut), 25);
  assert.equal(Number(movements[0].balanceAfter), 75);

  // Cleanup
  await prisma.inventoryMovement.deleteMany({ where: { referenceDocument: order.orderNumber } });
  await prisma.auditLog.deleteMany({ where: { entityId: order.id } });
  await prisma.salesOrder.delete({ where: { id: order.id } });
  await prisma.customerPrice.deleteMany({ where: { productId: product.id } });
  await prisma.product.delete({ where: { id: product.id } });
});

test('Milestone 06: Approval blocks insufficient stock, Rejection records reason, and Concurrent Dispatch is safe', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const salesman = await prisma.user.findFirst({ where: { role: 'SALESMAN' } });
  const customer = await prisma.customer.findFirst({ where: { isActive: true } });
  assert.ok(admin && salesman && customer);

  const product = await prisma.product.create({
    data: {
      name: 'Test Spiced Sev 150g',
      sku: `PROD-SEV-${Date.now()}`,
      category: 'Snacks',
      packSize: '150g',
      sellingPrice: 5.0,
      gstRate: 12.0,
      hsnCode: '1905',
      unit: 'PACKET',
      currentStock: 40, // Only 40 packets available
      reorderLevel: 10,
    },
  });

  // 1. Order 60 packets (> 40 available) -> Approval must fail, Rejection must work
  const { order: bigOrder } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: customer.id,
    items: [{ productId: product.id, quantity: 60 }],
  });

  await assert.rejects(
    async () => {
      await SalesOrderService.approveSalesOrder(admin.id, bigOrder.id);
    },
    (err: any) => err.message.includes('Insufficient finished goods stock for approval')
  );

  const rejected = await SalesOrderService.rejectSalesOrder(
    admin.id,
    bigOrder.id,
    'Insufficient finished goods stock for immediate fulfillment'
  );
  assert.equal(rejected.status, 'REJECTED');
  assert.equal(rejected.rejectionReason, 'Insufficient finished goods stock for immediate fulfillment');

  // 2. Concurrent orders competing for 40 packets: two orders of 30 packets each
  const { order: orderA } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: customer.id,
    items: [{ productId: product.id, quantity: 30 }],
  });
  const { order: orderB } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: customer.id,
    items: [{ productId: product.id, quantity: 30 }],
  });

  await SalesOrderService.approveSalesOrder(admin.id, orderA.id);
  await SalesOrderService.approveSalesOrder(admin.id, orderB.id);

  // Dispatch both concurrently -> only 1 can succeed (40 - 30 = 10 left < 30)
  const results = await Promise.allSettled([
    SalesOrderService.dispatchSalesOrder(admin.id, orderA.id),
    SalesOrderService.dispatchSalesOrder(admin.id, orderB.id),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejectedConcurrent = results.filter((r) => r.status === 'rejected');

  assert.equal(fulfilled.length, 1, 'Exactly one concurrent dispatch should succeed');
  assert.equal(rejectedConcurrent.length, 1, 'Second concurrent dispatch must fail safely');

  const finalProd = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  assert.equal(Number(finalProd.currentStock), 10, 'Stock must never go negative under concurrency');

  // Cleanup
  await prisma.inventoryMovement.deleteMany({
    where: { referenceDocument: { in: [orderA.orderNumber, orderB.orderNumber] } },
  });
  await prisma.auditLog.deleteMany({
    where: { entityId: { in: [bigOrder.id, orderA.id, orderB.id] } },
  });
  await prisma.salesOrder.deleteMany({
    where: { id: { in: [bigOrder.id, orderA.id, orderB.id] } },
  });
  await prisma.product.delete({ where: { id: product.id } });
});
