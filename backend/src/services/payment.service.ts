import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { RecordPaymentInput } from '../validators/billing.validator';

export class PaymentService {
  private static async generatePaymentNumber(tx: Prisma.TransactionClient): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `PAY-${year}-`;
    const last = await tx.payment.findFirst({
      where: { paymentNumber: { startsWith: prefix } },
      orderBy: { paymentNumber: 'desc' },
      select: { paymentNumber: true },
    });

    let nextSeq = 1;
    if (last) {
      const parts = last.paymentNumber.split('-');
      const lastNum = parseInt(parts[2] || '0', 10);
      if (!isNaN(lastNum)) nextSeq = lastNum + 1;
    }
    return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
  }

  /**
   * Record full or partial payment against a posted GST invoice.
   * Benchmark: Invoice 7875, Payment 4000 => Outstanding 3875 (PARTIALLY_PAID).
   */
  static async recordPayment(userId: string, data: RecordPaymentInput) {
    return prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: data.invoiceId },
      });

      if (!invoice) throw new Error('Invoice not found.');
      if (invoice.status === 'CANCELLED_BY_CREDIT_NOTE') {
        throw new Error(`Cannot record payment against cancelled invoice ${invoice.invoiceNumber}.`);
      }

      const amountDec = new Prisma.Decimal(data.amount.toFixed(2));
      const outstandingDec = new Prisma.Decimal(invoice.outstandingAmount);

      if (outstandingDec.lessThanOrEqualTo(0)) {
        throw new Error(`Invoice ${invoice.invoiceNumber} is already fully paid.`);
      }

      if (amountDec.greaterThan(outstandingDec)) {
        throw new Error(
          `Payment amount (₹${amountDec.toFixed(2)}) exceeds outstanding balance (₹${outstandingDec.toFixed(2)}).`
        );
      }

      const paymentNumber = await this.generatePaymentNumber(tx);

      const payment = await tx.payment.create({
        data: {
          paymentNumber,
          invoiceId: invoice.id,
          customerId: invoice.customerId,
          amount: amountDec,
          paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
          paymentMode: data.paymentMode,
          referenceNumber: data.referenceNumber,
          notes: data.notes,
          recordedById: userId,
        },
        include: {
          invoice: { select: { id: true, invoiceNumber: true, grandTotal: true } },
          customer: { select: { id: true, name: true, code: true } },
          recordedBy: { select: { id: true, name: true } },
        },
      });

      const newPaid = new Prisma.Decimal(invoice.paidAmount).plus(amountDec);
      const newOutstanding = new Prisma.Decimal(invoice.grandTotal).minus(newPaid);
      const paymentStatus = newOutstanding.lessThanOrEqualTo(0) ? 'PAID' : 'PARTIALLY_PAID';

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: new Prisma.Decimal(newPaid.toFixed(2)),
          outstandingAmount: new Prisma.Decimal(newOutstanding.toFixed(2)),
          paymentStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'RECORD_PAYMENT',
          entityType: 'Payment',
          entityId: payment.id,
          userId,
          metadata: {
            paymentNumber,
            invoiceNumber: invoice.invoiceNumber,
            amount: amountDec.toNumber(),
            paymentMode: data.paymentMode,
            newOutstanding: newOutstanding.toNumber(),
            paymentStatus,
          },
        },
      });

      return { payment, invoice: updatedInvoice };
    });
  }

  static async listPayments(filters: {
    invoiceId?: string;
    customerId?: string;
    paymentMode?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.PaymentWhereInput = {};
    if (filters.invoiceId) where.invoiceId = filters.invoiceId;
    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.paymentMode) where.paymentMode = filters.paymentMode as any;
    if (filters.search) {
      where.OR = [
        { paymentNumber: { contains: filters.search, mode: 'insensitive' } },
        { referenceNumber: { contains: filters.search, mode: 'insensitive' } },
        { invoice: { invoiceNumber: { contains: filters.search, mode: 'insensitive' } } },
        { customer: { name: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    const [total, payments] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        orderBy: { paymentDate: 'desc' },
        skip,
        take: limit,
        include: {
          invoice: {
            select: {
              id: true,
              invoiceNumber: true,
              grandTotal: true,
              outstandingAmount: true,
              paymentStatus: true,
            },
          },
          customer: { select: { id: true, name: true, code: true } },
          recordedBy: { select: { id: true, name: true } },
        },
      }),
    ]);

    return {
      data: payments,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
