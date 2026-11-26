import assert from 'node:assert';
import test from 'node:test';
import { prisma } from '../config/db';
import { SalesOrderService } from '../services/salesOrder.service';
import { InvoiceService } from '../services/invoice.service';
import { DispatchService } from '../services/dispatch.service';
import { PaymentService } from '../services/payment.service';

test('Milestone 07: GST Benchmark (Intra-state TN CGST/SGST vs Interstate KA IGST), Partial Dispatch & Payment Benchmark', async () => {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
  const salesman = await prisma.user.findFirst({ where: { role: 'SALESMAN' } });
  assert.ok(admin && salesman, 'Admin and Salesman must exist');

  // Create Benchmark Product: ₹50, 5% GST, 500 packets in stock
  const product = await prisma.product.create({
    data: {
      name: 'Benchmark Millet Rusk 250g',
      sku: `PROD-RST-${Date.now()}`,
      category: 'Bakery',
      packSize: '250g',
      sellingPrice: 50.0,
      gstRate: 5.0,
      hsnCode: '1905',
      unit: 'PACKET',
      currentStock: 500,
      reorderLevel: 50,
    },
  });

  // Create Tamil Nadu Customer (Intra-State, Code 33)
  const tnCustomer = await prisma.customer.create({
    data: {
      name: 'Chennai Retail Mart',
      code: `CUST-TN-${Date.now()}`,
      customerType: 'Retailer',
      phone: '+91 98400 11111',
      address: 'T. Nagar, Chennai',
      state: 'Tamil Nadu',
      stateCode: '33',
      gstin: '33AAACC1234D1Z1',
      placeOfSupply: 'Tamil Nadu',
    },
  });

  // Create Karnataka Customer (Interstate, Code 29)
  const kaCustomer = await prisma.customer.create({
    data: {
      name: 'Bengaluru Foods Distributor',
      code: `CUST-KA-${Date.now()}`,
      customerType: 'Distributor',
      phone: '+91 98450 22222',
      address: 'Indiranagar, Bengaluru',
      state: 'Karnataka',
      stateCode: '29',
      gstin: '29AAACB5678E1Z2',
      placeOfSupply: 'Karnataka',
    },
  });

  // -------------------------------------------------------------
  // 1. TAMIL NADU INTRA-STATE BENCHMARK (Qty 150 * ₹50 = ₹7,500, 5% GST)
  // -------------------------------------------------------------
  const { order: tnOrder } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: tnCustomer.id,
    items: [{ productId: product.id, quantity: 150 }],
  });
  await SalesOrderService.approveSalesOrder(admin.id, tnOrder.id);

  const tnInvoice = await InvoiceService.createInvoiceFromOrder(admin.id, {
    salesOrderId: tnOrder.id,
    sellerState: 'Tamil Nadu',
    sellerStateCode: '33',
  });

  assert.equal(tnInvoice.isInterstate, false);
  assert.equal(Number(tnInvoice.taxableTotal), 7500.0);
  assert.equal(Number(tnInvoice.cgstTotal), 187.5); // 2.5%
  assert.equal(Number(tnInvoice.sgstTotal), 187.5); // 2.5%
  assert.equal(Number(tnInvoice.igstTotal), 0.0);
  assert.equal(Number(tnInvoice.grandTotal), 7875.0);
  assert.equal(Number(tnInvoice.outstandingAmount), 7875.0);

  // Verify PDF generation works cleanly
  const pdfResult = await InvoiceService.generateInvoicePdfBuffer(tnInvoice.id);
  assert.ok(pdfResult.buffer.length > 500);
  assert.equal(pdfResult.buffer.subarray(0, 5).toString(), '%PDF-');

  // -------------------------------------------------------------
  // 2. KARNATAKA INTERSTATE BENCHMARK (Qty 150 * ₹50 = ₹7,500, 5% IGST)
  // -------------------------------------------------------------
  const { order: kaOrder } = await SalesOrderService.createSalesOrder(salesman.id, {
    customerId: kaCustomer.id,
    items: [{ productId: product.id, quantity: 150 }],
  });
  await SalesOrderService.approveSalesOrder(admin.id, kaOrder.id);

  const kaInvoice = await InvoiceService.createInvoiceFromOrder(admin.id, {
    salesOrderId: kaOrder.id,
    sellerState: 'Tamil Nadu',
    sellerStateCode: '33',
  });

  assert.equal(kaInvoice.isInterstate, true);
  assert.equal(Number(kaInvoice.taxableTotal), 7500.0);
  assert.equal(Number(kaInvoice.cgstTotal), 0.0);
  assert.equal(Number(kaInvoice.sgstTotal), 0.0);
  assert.equal(Number(kaInvoice.igstTotal), 375.0); // 5.0%
  assert.equal(Number(kaInvoice.grandTotal), 7875.0);

  // -------------------------------------------------------------
  // 3. PARTIAL DISPATCH & STOCK DEDUCTION VERIFICATION
  // -------------------------------------------------------------
  const dsp1 = await DispatchService.createDispatch(admin.id, {
    invoiceId: tnInvoice.id,
    vehicleNumber: 'TN-01-AB-1234',
    transporter: 'FastTrack Logistics',
    items: [{ productId: product.id, quantity: 90 }],
  });
  assert.ok(dsp1.dispatchNumber.startsWith('DSP-'));

  let prodAfterDsp1 = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  assert.equal(Number(prodAfterDsp1.currentStock), 410); // 500 - 90

  // Prevent dispatch beyond remaining 60 packets
  await assert.rejects(
    async () => {
      await DispatchService.createDispatch(admin.id, {
        invoiceId: tnInvoice.id,
        items: [{ productId: product.id, quantity: 70 }],
      });
    },
    (err: any) => err.message.includes('exceeds remaining undelivered quantity')
  );

  // Dispatch remaining 60 packets
  const dsp2 = await DispatchService.createDispatch(admin.id, {
    invoiceId: tnInvoice.id,
    vehicleNumber: 'TN-01-AB-5678',
    items: [{ productId: product.id, quantity: 60 }],
  });

  const prodAfterDsp2 = await prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  assert.equal(Number(prodAfterDsp2.currentStock), 350); // 500 - 150

  const reloadedTnOrder = await prisma.salesOrder.findUniqueOrThrow({ where: { id: tnOrder.id } });
  assert.equal(reloadedTnOrder.status, 'DISPATCHED');

  // -------------------------------------------------------------
  // 4. PAYMENT BENCHMARK: Invoice ₹7,875 - Payment ₹4,000 = ₹3,875 Outstanding
  // -------------------------------------------------------------
  const pay1 = await PaymentService.recordPayment(admin.id, {
    invoiceId: tnInvoice.id,
    amount: 4000.0,
    paymentMode: 'UPI',
    referenceNumber: 'UTR-4000-TN',
  });

  assert.equal(Number(pay1.invoice.paidAmount), 4000.0);
  assert.equal(Number(pay1.invoice.outstandingAmount), 3875.0);
  assert.equal(pay1.invoice.paymentStatus, 'PARTIALLY_PAID');

  const pay2 = await PaymentService.recordPayment(admin.id, {
    invoiceId: tnInvoice.id,
    amount: 3875.0,
    paymentMode: 'NEFT_RTGS',
    referenceNumber: 'NEFT-3875-TN',
  });

  assert.equal(Number(pay2.invoice.paidAmount), 7875.0);
  assert.equal(Number(pay2.invoice.outstandingAmount), 0.0);
  assert.equal(pay2.invoice.paymentStatus, 'PAID');

  // -------------------------------------------------------------
  // 5. CREDIT NOTE CANCELLATION (Cancel KA Invoice)
  // -------------------------------------------------------------
  const { invoice: cancelledKaInv, creditNote } = await InvoiceService.cancelInvoiceWithCreditNote(
    admin.id,
    kaInvoice.id,
    'Customer requested cancellation prior to dispatch'
  );
  assert.equal(cancelledKaInv.status, 'CANCELLED_BY_CREDIT_NOTE');
  assert.equal(Number(cancelledKaInv.outstandingAmount), 0);
  assert.ok(creditNote.creditNoteNumber.startsWith('CN/'));

  // Recording payment on cancelled invoice must fail
  await assert.rejects(
    async () => {
      await PaymentService.recordPayment(admin.id, {
        invoiceId: kaInvoice.id,
        amount: 100,
        paymentMode: 'CASH',
      });
    },
    (err: any) => err.message.includes('cancelled invoice')
  );

  // Cleanup all test entities
  await prisma.inventoryMovement.deleteMany({
    where: { referenceDocument: { in: [dsp1.dispatchNumber, dsp2.dispatchNumber] } },
  });
  await prisma.payment.deleteMany({ where: { invoiceId: tnInvoice.id } });
  await prisma.dispatch.deleteMany({ where: { id: { in: [dsp1.id, dsp2.id] } } });
  await prisma.creditNote.delete({ where: { id: creditNote.id } });
  await prisma.invoice.deleteMany({ where: { id: { in: [tnInvoice.id, kaInvoice.id] } } });
  await prisma.auditLog.deleteMany({
    where: {
      entityId: {
        in: [tnOrder.id, kaOrder.id, tnInvoice.id, kaInvoice.id, dsp1.id, dsp2.id, pay1.payment.id, pay2.payment.id],
      },
    },
  });
  await prisma.salesOrder.deleteMany({ where: { id: { in: [tnOrder.id, kaOrder.id] } } });
  await prisma.customer.deleteMany({ where: { id: { in: [tnCustomer.id, kaCustomer.id] } } });
  await prisma.product.delete({ where: { id: product.id } });
});
