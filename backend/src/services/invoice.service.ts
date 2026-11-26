import { Prisma } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { prisma } from '../config/db';
import { CreateInvoiceFromOrderInput } from '../validators/billing.validator';

export class InvoiceService {
  static readonly DEFAULT_SELLER = {
    name: 'Order-to-Audit Foods Pvt. Ltd.',
    address: 'Plot 42, SIDCO Industrial Estate, Ambattur, Chennai, Tamil Nadu - 600098',
    state: 'Tamil Nadu',
    stateCode: '33',
    gstin: '33AABCO1234M1Z5',
  };

  /**
   * Compute Indian Financial Year (Apr - Mar), e.g., "2026-27"
   */
  static getFinancialYear(date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = date.getMonth(); // 0 = Jan, 3 = Apr
    if (month >= 3) {
      return `${year}-${(year + 1).toString().slice(-2)}`;
    }
    return `${year - 1}-${year.toString().slice(-2)}`;
  }

  private static async generateInvoiceNumber(
    tx: Prisma.TransactionClient,
    financialYear: string
  ): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1007)`;
    const prefix = `INV/${financialYear}/`;
    const last = await tx.invoice.findFirst({
      where: { financialYear, invoiceNumber: { startsWith: prefix } },
      orderBy: { invoiceNumber: 'desc' },
      select: { invoiceNumber: true },
    });

    let nextSeq = 1;
    if (last) {
      const parts = last.invoiceNumber.split('/');
      const lastNum = parseInt(parts[2] || '0', 10);
      if (!isNaN(lastNum)) nextSeq = lastNum + 1;
    }
    return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
  }

  private static async generateCreditNoteNumber(
    tx: Prisma.TransactionClient,
    financialYear: string
  ): Promise<string> {
    const prefix = `CN/${financialYear}/`;
    const last = await tx.creditNote.findFirst({
      where: { financialYear, creditNoteNumber: { startsWith: prefix } },
      orderBy: { creditNoteNumber: 'desc' },
      select: { creditNoteNumber: true },
    });

    let nextSeq = 1;
    if (last) {
      const parts = last.creditNoteNumber.split('/');
      const lastNum = parseInt(parts[2] || '0', 10);
      if (!isNaN(lastNum)) nextSeq = lastNum + 1;
    }
    return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
  }

  /**
   * Pure GST calculation helper for decimal-safe intra-state vs interstate tax splitting
   */
  static calculateGstLine(
    quantity: number,
    rate: number,
    gstRate: number,
    isInterstate: boolean
  ) {
    const qtyDec = new Prisma.Decimal(quantity);
    const rateDec = new Prisma.Decimal(rate);
    const gstDec = new Prisma.Decimal(gstRate);

    const taxableValue = new Prisma.Decimal(qtyDec.mul(rateDec).toFixed(2));
    let cgstRate = new Prisma.Decimal(0);
    let sgstRate = new Prisma.Decimal(0);
    let igstRate = new Prisma.Decimal(0);
    let cgstAmount = new Prisma.Decimal(0);
    let sgstAmount = new Prisma.Decimal(0);
    let igstAmount = new Prisma.Decimal(0);

    if (isInterstate) {
      igstRate = gstDec;
      igstAmount = new Prisma.Decimal(taxableValue.mul(igstRate).div(100).toFixed(2));
    } else {
      cgstRate = gstDec.div(2);
      sgstRate = gstDec.div(2);
      cgstAmount = new Prisma.Decimal(taxableValue.mul(cgstRate).div(100).toFixed(2));
      sgstAmount = new Prisma.Decimal(taxableValue.mul(sgstRate).div(100).toFixed(2));
    }

    const lineTotal = taxableValue.plus(cgstAmount).plus(sgstAmount).plus(igstAmount);

    return {
      taxableValue,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate,
      igstAmount,
      lineTotal,
    };
  }

  /**
   * Generate GST Invoice from an Approved Sales Order
   */
  static async createInvoiceFromOrder(userId: string, data: CreateInvoiceFromOrderInput) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findUnique({
        where: { id: data.salesOrderId },
        include: {
          customer: true,
          items: { include: { product: true } },
          invoices: { where: { status: 'POSTED' } },
        },
      });

      if (!order) throw new Error('Sales order not found.');
      if (order.invoices.length > 0) {
        throw new Error(
          `Sales order ${order.orderNumber} already has an active posted invoice (${order.invoices[0].invoiceNumber}).`
        );
      }
      if (order.status !== 'APPROVED' && order.status !== 'DISPATCHED') {
        throw new Error(
          `Only APPROVED sales orders can be invoiced. Current status: ${order.status}.`
        );
      }

      const invoiceDate = data.invoiceDate ? new Date(data.invoiceDate) : new Date();
      const financialYear = this.getFinancialYear(invoiceDate);
      const invoiceNumber = await this.generateInvoiceNumber(tx, financialYear);

      const sellerState = data.sellerState || this.DEFAULT_SELLER.state;
      const sellerStateCode = data.sellerStateCode || this.DEFAULT_SELLER.stateCode;
      const isInterstate = sellerStateCode.trim() !== order.customer.stateCode.trim();

      let taxableTotal = new Prisma.Decimal(0);
      let cgstTotal = new Prisma.Decimal(0);
      let sgstTotal = new Prisma.Decimal(0);
      let igstTotal = new Prisma.Decimal(0);

      const invoiceItemsData: Prisma.InvoiceItemCreateWithoutInvoiceInput[] = [];

      for (const item of order.items) {
        const calc = this.calculateGstLine(
          Number(item.quantity),
          Number(item.unitPrice),
          Number(item.product.gstRate),
          isInterstate
        );

        taxableTotal = taxableTotal.plus(calc.taxableValue);
        cgstTotal = cgstTotal.plus(calc.cgstAmount);
        sgstTotal = sgstTotal.plus(calc.sgstAmount);
        igstTotal = igstTotal.plus(calc.igstAmount);

        invoiceItemsData.push({
          product: { connect: { id: item.productId } },
          productName: item.product.name,
          sku: item.product.sku,
          hsnCode: item.product.hsnCode,
          quantity: item.quantity,
          dispatchedQuantity: order.isStockDeducted ? item.quantity : new Prisma.Decimal(0),
          unit: item.unit,
          rate: item.unitPrice,
          taxableValue: calc.taxableValue,
          gstRate: item.product.gstRate,
          cgstRate: calc.cgstRate,
          cgstAmount: calc.cgstAmount,
          sgstRate: calc.sgstRate,
          sgstAmount: calc.sgstAmount,
          igstRate: calc.igstRate,
          igstAmount: calc.igstAmount,
          lineTotal: calc.lineTotal,
        });
      }

      const taxTotal = cgstTotal.plus(sgstTotal).plus(igstTotal);
      const grandTotal = taxableTotal.plus(taxTotal);

      const invoice = await tx.invoice.create({
        data: {
          invoiceNumber,
          financialYear,
          invoiceDate,
          salesOrderId: order.id,
          customerId: order.customerId,
          sellerName: this.DEFAULT_SELLER.name,
          sellerAddress: this.DEFAULT_SELLER.address,
          sellerState,
          sellerStateCode,
          sellerGstin: this.DEFAULT_SELLER.gstin,
          customerName: order.customer.name,
          customerAddress: order.customer.address,
          customerState: order.customer.state,
          customerStateCode: order.customer.stateCode,
          customerGstin: order.customer.gstin,
          placeOfSupply: order.customer.placeOfSupply,
          isInterstate,
          taxableTotal: new Prisma.Decimal(taxableTotal.toFixed(2)),
          cgstTotal: new Prisma.Decimal(cgstTotal.toFixed(2)),
          sgstTotal: new Prisma.Decimal(sgstTotal.toFixed(2)),
          igstTotal: new Prisma.Decimal(igstTotal.toFixed(2)),
          taxTotal: new Prisma.Decimal(taxTotal.toFixed(2)),
          grandTotal: new Prisma.Decimal(grandTotal.toFixed(2)),
          paidAmount: new Prisma.Decimal(0),
          outstandingAmount: new Prisma.Decimal(grandTotal.toFixed(2)),
          status: 'POSTED',
          paymentStatus: 'UNPAID',
          notes: data.notes,
          createdById: userId,
          items: { create: invoiceItemsData },
        },
        include: {
          customer: true,
          salesOrder: true,
          items: { include: { product: true } },
          creditNote: true,
          payments: true,
        },
      });

      // Transition APPROVED order to INVOICED (keep DISPATCHED if already dispatched)
      if (order.status === 'APPROVED') {
        await tx.salesOrder.update({
          where: { id: order.id },
          data: {
            status: 'INVOICED',
            statusHistory: {
              create: {
                fromStatus: 'APPROVED',
                toStatus: 'INVOICED',
                changedById: userId,
                reason: `GST Invoice ${invoiceNumber} generated`,
              },
            },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          action: 'CREATE_GST_INVOICE',
          entityType: 'Invoice',
          entityId: invoice.id,
          userId,
          metadata: {
            invoiceNumber,
            financialYear,
            salesOrderNumber: order.orderNumber,
            isInterstate,
            grandTotal: grandTotal.toNumber(),
          },
        },
      });

      return invoice;
    });
  }

  /**
   * Cancel a posted GST Invoice through a Credit Note (never delete posted invoices)
   */
  static async cancelInvoiceWithCreditNote(userId: string, invoiceId: string, reason: string) {
    return prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: invoiceId },
        include: { creditNote: true },
      });

      if (!invoice) throw new Error('Invoice not found.');
      if (invoice.status === 'CANCELLED_BY_CREDIT_NOTE' || invoice.creditNote) {
        throw new Error(`Invoice ${invoice.invoiceNumber} is already cancelled by a credit note.`);
      }
      if (Number(invoice.paidAmount) > 0) {
        throw new Error(
          `Cannot cancel invoice ${invoice.invoiceNumber} because ₹${Number(invoice.paidAmount).toFixed(2)} in payments has already been recorded.`
        );
      }

      const creditNoteNumber = await this.generateCreditNoteNumber(tx, invoice.financialYear);

      const creditNote = await tx.creditNote.create({
        data: {
          creditNoteNumber,
          financialYear: invoice.financialYear,
          invoiceId: invoice.id,
          reason,
          creditAmount: invoice.grandTotal,
          issuedById: userId,
        },
      });

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          status: 'CANCELLED_BY_CREDIT_NOTE',
          outstandingAmount: new Prisma.Decimal(0),
        },
        include: {
          customer: true,
          salesOrder: true,
          items: true,
          creditNote: { include: { issuedBy: { select: { id: true, name: true, role: true } } } },
          payments: true,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'CANCEL_INVOICE_CREDIT_NOTE',
          entityType: 'Invoice',
          entityId: invoice.id,
          userId,
          metadata: {
            invoiceNumber: invoice.invoiceNumber,
            creditNoteNumber,
            reason,
            creditAmount: Number(invoice.grandTotal),
          },
        },
      });

      return { invoice: updatedInvoice, creditNote };
    });
  }

  static async listInvoices(filters: {
    status?: string;
    paymentStatus?: string;
    financialYear?: string;
    customerId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InvoiceWhereInput = {};
    if (filters.status) where.status = filters.status as any;
    if (filters.paymentStatus) where.paymentStatus = filters.paymentStatus as any;
    if (filters.financialYear) where.financialYear = filters.financialYear;
    if (filters.customerId) where.customerId = filters.customerId;

    if (filters.search) {
      where.OR = [
        { invoiceNumber: { contains: filters.search, mode: 'insensitive' } },
        { customerName: { contains: filters.search, mode: 'insensitive' } },
        { customerGstin: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const [total, invoices] = await Promise.all([
      prisma.invoice.count({ where }),
      prisma.invoice.findMany({
        where,
        orderBy: { invoiceDate: 'desc' },
        skip,
        take: limit,
        include: {
          customer: { select: { id: true, name: true, code: true, state: true, stateCode: true } },
          salesOrder: { select: { id: true, orderNumber: true, status: true } },
          items: true,
          creditNote: true,
          payments: true,
        },
      }),
    ]);

    return {
      data: invoices,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  static async getInvoiceById(id: string) {
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        salesOrder: true,
        createdBy: { select: { id: true, name: true, role: true } },
        items: { include: { product: true } },
        creditNote: { include: { issuedBy: { select: { id: true, name: true, role: true } } } },
        payments: {
          orderBy: { paymentDate: 'desc' },
          include: { recordedBy: { select: { id: true, name: true } } },
        },
        dispatches: {
          orderBy: { dispatchDate: 'desc' },
          include: { items: true },
        },
      },
    });
    if (!invoice) throw new Error('Invoice not found.');
    return invoice;
  }

  /**
   * Generate downloadable PDF Buffer for a GST Tax Invoice
   */
  static async generateInvoicePdfBuffer(invoiceId: string): Promise<{ buffer: Buffer; filename: string }> {
    const inv = await this.getInvoiceById(invoiceId);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => {
        const buffer = Buffer.concat(chunks);
        const safeName = inv.invoiceNumber.replace(/\//g, '-');
        resolve({ buffer, filename: `${safeName}.pdf` });
      });
      doc.on('error', reject);

      // Header
      doc.fillColor('#B91C1C').fontSize(18).font('Helvetica-Bold').text('TAX INVOICE', { align: 'right' });
      doc.fillColor('#1E293B').fontSize(14).text(inv.sellerName, 40, 40);
      doc.fontSize(9).font('Helvetica').fillColor('#475569').text(inv.sellerAddress, 40, 58, { width: 300 });
      doc.text(`GSTIN: ${inv.sellerGstin} | State: ${inv.sellerState} (${inv.sellerStateCode})`, 40, 84);

      if (inv.status === 'CANCELLED_BY_CREDIT_NOTE') {
        doc
          .fillColor('#DC2626')
          .fontSize(11)
          .font('Helvetica-Bold')
          .text(`CANCELLED BY CREDIT NOTE: ${inv.creditNote?.creditNoteNumber || ''}`, 40, 102);
      }

      // Invoice Meta Box
      doc.moveTo(40, 120).lineTo(555, 120).strokeColor('#CBD5E1').stroke();
      doc.fillColor('#1E293B').fontSize(9).font('Helvetica-Bold');
      doc.text(`Invoice No: ${inv.invoiceNumber}`, 40, 130);
      doc.text(`Financial Year: ${inv.financialYear}`, 40, 144);
      doc.text(`Invoice Date: ${new Date(inv.invoiceDate).toLocaleDateString()}`, 40, 158);
      doc.text(
        `Supply Type: ${inv.isInterstate ? 'Interstate (IGST)' : 'Intra-State (CGST + SGST)'}`,
        40,
        172
      );

      // Bill To Box
      doc.font('Helvetica-Bold').text('Billed To:', 320, 130);
      doc.font('Helvetica').text(inv.customerName, 320, 144);
      doc.text(inv.customerAddress, 320, 158, { width: 235 });
      doc.text(
        `State: ${inv.customerState} (${inv.customerStateCode}) | Place of Supply: ${inv.placeOfSupply}`,
        320,
        184
      );
      doc.text(`Customer GSTIN: ${inv.customerGstin || 'Unregistered'}`, 320, 198);

      // Line Items Table Header
      let y = 225;
      doc.rect(40, y, 515, 22).fill('#B91C1C');
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8);
      doc.text('Product', 45, y + 7, { width: 130 });
      doc.text('HSN', 175, y + 7, { width: 45 });
      doc.text('Qty', 220, y + 7, { width: 40, align: 'right' });
      doc.text('Rate', 265, y + 7, { width: 45, align: 'right' });
      doc.text('Taxable', 315, y + 7, { width: 55, align: 'right' });
      if (inv.isInterstate) {
        doc.text('IGST', 380, y + 7, { width: 75, align: 'right' });
      } else {
        doc.text('CGST', 375, y + 7, { width: 50, align: 'right' });
        doc.text('SGST', 430, y + 7, { width: 50, align: 'right' });
      }
      doc.text('Total', 485, y + 7, { width: 65, align: 'right' });

      y += 26;
      doc.font('Helvetica').fillColor('#1E293B').fontSize(8);

      for (const item of inv.items) {
        doc.text(`${item.productName} (${item.sku})`, 45, y, { width: 125 });
        doc.text(item.hsnCode, 175, y, { width: 45 });
        doc.text(`${Number(item.quantity)} ${item.unit}`, 220, y, { width: 40, align: 'right' });
        doc.text(Number(item.rate).toFixed(2), 265, y, { width: 45, align: 'right' });
        doc.text(Number(item.taxableValue).toFixed(2), 315, y, { width: 55, align: 'right' });

        if (inv.isInterstate) {
          doc.text(
            `${Number(item.igstAmount).toFixed(2)} (${Number(item.igstRate)}%)`,
            380,
            y,
            { width: 75, align: 'right' }
          );
        } else {
          doc.text(
            `${Number(item.cgstAmount).toFixed(2)} (${Number(item.cgstRate)}%)`,
            375,
            y,
            { width: 50, align: 'right' }
          );
          doc.text(
            `${Number(item.sgstAmount).toFixed(2)} (${Number(item.sgstRate)}%)`,
            430,
            y,
            { width: 50, align: 'right' }
          );
        }
        doc.text(Number(item.lineTotal).toFixed(2), 485, y, { width: 65, align: 'right' });
        y += 24;
        doc.moveTo(40, y - 4).lineTo(555, y - 4).strokeColor('#E2E8F0').stroke();
      }

      // Totals Summary
      y += 12;
      doc.font('Helvetica-Bold').fontSize(9);
      doc.text(`Taxable Value:`, 350, y, { width: 120, align: 'right' });
      doc.text(`INR ${Number(inv.taxableTotal).toFixed(2)}`, 475, y, { width: 80, align: 'right' });
      y += 15;

      if (inv.isInterstate) {
        doc.text(`IGST Total:`, 350, y, { width: 120, align: 'right' });
        doc.text(`INR ${Number(inv.igstTotal).toFixed(2)}`, 475, y, { width: 80, align: 'right' });
        y += 15;
      } else {
        doc.text(`CGST Total:`, 350, y, { width: 120, align: 'right' });
        doc.text(`INR ${Number(inv.cgstTotal).toFixed(2)}`, 475, y, { width: 80, align: 'right' });
        y += 15;
        doc.text(`SGST Total:`, 350, y, { width: 120, align: 'right' });
        doc.text(`INR ${Number(inv.sgstTotal).toFixed(2)}`, 475, y, { width: 80, align: 'right' });
        y += 15;
      }

      doc.fillColor('#B91C1C').fontSize(11);
      doc.text(`Invoice Grand Total:`, 330, y, { width: 140, align: 'right' });
      doc.text(`INR ${Number(inv.grandTotal).toFixed(2)}`, 475, y, { width: 80, align: 'right' });
      y += 18;

      doc.fillColor('#475569').fontSize(9).font('Helvetica');
      doc.text(`Paid Amount: INR ${Number(inv.paidAmount).toFixed(2)}`, 350, y, { width: 205, align: 'right' });
      y += 14;
      doc.font('Helvetica-Bold').text(`Outstanding Balance: INR ${Number(inv.outstandingAmount).toFixed(2)}`, 350, y, {
        width: 205,
        align: 'right',
      });

      doc.end();
    });
  }
}
