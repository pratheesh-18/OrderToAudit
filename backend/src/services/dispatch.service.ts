import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { CreateDispatchInput } from '../validators/billing.validator';

export class DispatchService {
  private static async generateDispatchNumber(tx: Prisma.TransactionClient): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `DSP-${year}-`;
    const last = await tx.dispatch.findFirst({
      where: { dispatchNumber: { startsWith: prefix } },
      orderBy: { dispatchNumber: 'desc' },
      select: { dispatchNumber: true },
    });

    let nextSeq = 1;
    if (last) {
      const parts = last.dispatchNumber.split('-');
      const lastNum = parseInt(parts[2] || '0', 10);
      if (!isNaN(lastNum)) nextSeq = lastNum + 1;
    }
    return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
  }

  /**
   * Execute full or partial dispatch from an approved Sales Order or Posted Invoice.
   * Reduces finished goods stock atomically and prevents dispatch beyond ordered/available quantity.
   */
  static async createDispatch(userId: string, data: CreateDispatchInput) {
    return prisma.$transaction(async (tx) => {
      let salesOrderId = data.salesOrderId;
      let invoiceId = data.invoiceId;

      let invoice = invoiceId
        ? await tx.invoice.findUnique({
            where: { id: invoiceId },
            include: { items: true, customer: true },
          })
        : null;

      if (invoice && !salesOrderId) {
        salesOrderId = invoice.salesOrderId || undefined;
      }

      if (invoice && invoice.status === 'CANCELLED_BY_CREDIT_NOTE') {
        throw new Error(`Cannot dispatch against cancelled invoice ${invoice.invoiceNumber}.`);
      }

      const order = salesOrderId
        ? await tx.salesOrder.findUnique({
            where: { id: salesOrderId },
            include: {
              customer: true,
              items: { include: { product: true } },
              dispatches: { include: { items: true } },
              invoices: { where: { status: 'POSTED' }, include: { items: true } },
            },
          })
        : null;

      if (!order && !invoice) {
        throw new Error('Valid approved sales order or posted invoice is required for dispatch.');
      }

      if (order) {
        if (order.status === 'PENDING' || order.status === 'REJECTED' || order.status === 'CANCELLED') {
          throw new Error(`Cannot dispatch order ${order.orderNumber} in ${order.status} status.`);
        }
        if (!invoice && order.invoices.length > 0) {
          invoice = { ...order.invoices[0], customer: order.customer } as any;
          invoiceId = invoice!.id;
        }
      }

      // Compute already dispatched quantities per productId
      const alreadyDispatchedMap = new Map<string, number>();
      if (order) {
        for (const dsp of order.dispatches) {
          for (const dItem of dsp.items) {
            alreadyDispatchedMap.set(
              dItem.productId,
              (alreadyDispatchedMap.get(dItem.productId) || 0) + Number(dItem.quantity)
            );
          }
        }
      } else if (invoice) {
        for (const invItem of invoice.items) {
          alreadyDispatchedMap.set(invItem.productId, Number(invItem.dispatchedQuantity));
        }
      }

      const dispatchNumber = await this.generateDispatchNumber(tx);
      const dispatchItemsCreate: Prisma.DispatchItemCreateWithoutDispatchInput[] = [];
      const movementsData: Prisma.InventoryMovementCreateManyInput[] = [];

      const referenceLabel = invoice?.invoiceNumber || order?.orderNumber || dispatchNumber;
      const customerName = invoice?.customerName || order?.customer.name || 'Customer';

      for (const reqItem of data.items) {
        // Verify ordered/invoiced ceiling
        let orderedQty = 0;
        let unit = 'UNIT';

        if (order) {
          const orderLine = order.items.find((i) => i.productId === reqItem.productId);
          if (!orderLine) {
            throw new Error(`Product ${reqItem.productId} is not part of order ${order.orderNumber}.`);
          }
          orderedQty = Number(orderLine.quantity);
          unit = orderLine.unit;
        } else if (invoice) {
          const invLine = invoice.items.find((i) => i.productId === reqItem.productId);
          if (!invLine) {
            throw new Error(`Product ${reqItem.productId} is not part of invoice ${invoice.invoiceNumber}.`);
          }
          orderedQty = Number(invLine.quantity);
          unit = invLine.unit;
        }

        const alreadyDispatched = alreadyDispatchedMap.get(reqItem.productId) || 0;
        const remainingToDispatch = orderedQty - alreadyDispatched;

        if (reqItem.quantity > remainingToDispatch) {
          throw new Error(
            `Dispatch quantity (${reqItem.quantity}) exceeds remaining undelivered quantity (${remainingToDispatch}) for ${referenceLabel}.`
          );
        }

        const qtyDec = new Prisma.Decimal(reqItem.quantity);

        // Concurrency-safe stock decrement
        const decremented = await tx.product.updateMany({
          where: {
            id: reqItem.productId,
            currentStock: { gte: qtyDec },
          },
          data: {
            currentStock: { decrement: qtyDec },
          },
        });

        const product = await tx.product.findUniqueOrThrow({ where: { id: reqItem.productId } });
        if (decremented.count === 0) {
          throw new Error(
            `Insufficient finished goods stock for '${product.name}': requested ${reqItem.quantity} ${unit}, available ${Number(product.currentStock)} ${unit}.`
          );
        }

        // Update InvoiceItem.dispatchedQuantity if linked to an invoice
        if (invoiceId) {
          await tx.invoiceItem.updateMany({
            where: { invoiceId, productId: reqItem.productId },
            data: { dispatchedQuantity: { increment: qtyDec } },
          });
        }

        dispatchItemsCreate.push({
          product: { connect: { id: reqItem.productId } },
          quantity: qtyDec,
          unit,
        });

        movementsData.push({
          itemType: 'PRODUCT',
          productId: reqItem.productId,
          itemName: product.name,
          itemCode: product.sku,
          itemCategory: 'Finished Goods',
          movementType: 'SALES_DISPATCH',
          quantityIn: new Prisma.Decimal(0),
          quantityOut: qtyDec,
          balanceAfter: product.currentStock,
          unit,
          referenceDocument: dispatchNumber,
          referenceType: 'DISPATCH',
          userId,
          description: `Dispatched against ${referenceLabel} to ${customerName}`,
        });

        alreadyDispatchedMap.set(reqItem.productId, alreadyDispatched + reqItem.quantity);
      }

      const dispatch = await tx.dispatch.create({
        data: {
          dispatchNumber,
          salesOrderId: salesOrderId || null,
          invoiceId: invoiceId || null,
          dispatchDate: data.dispatchDate ? new Date(data.dispatchDate) : new Date(),
          vehicleNumber: data.vehicleNumber,
          transporter: data.transporter,
          lrNumber: data.lrNumber,
          notes: data.notes,
          dispatchedById: userId,
          items: { create: dispatchItemsCreate },
        },
        include: {
          items: { include: { product: true } },
          salesOrder: true,
          invoice: true,
          dispatchedBy: { select: { id: true, name: true, role: true } },
        },
      });

      await tx.inventoryMovement.createMany({ data: movementsData });

      // Check if linked SalesOrder is now completely dispatched
      if (order) {
        const allDispatched = order.items.every(
          (i) => (alreadyDispatchedMap.get(i.productId) || 0) >= Number(i.quantity)
        );
        if (allDispatched && order.status !== 'DISPATCHED') {
          await tx.salesOrder.update({
            where: { id: order.id },
            data: {
              status: 'DISPATCHED',
              isStockDeducted: true,
              dispatchedById: userId,
              dispatchedAt: new Date(),
              statusHistory: {
                create: {
                  fromStatus: order.status,
                  toStatus: 'DISPATCHED',
                  changedById: userId,
                  reason: `Full dispatch completed via ${dispatchNumber}`,
                },
              },
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          action: 'CREATE_DISPATCH',
          entityType: 'Dispatch',
          entityId: dispatch.id,
          userId,
          metadata: {
            dispatchNumber,
            referenceLabel,
            itemsCount: dispatchItemsCreate.length,
          },
        },
      });

      return dispatch;
    });
  }

  static async listDispatches(filters: { search?: string; page?: number; limit?: number }) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.DispatchWhereInput = filters.search
      ? {
          OR: [
            { dispatchNumber: { contains: filters.search, mode: 'insensitive' } },
            { vehicleNumber: { contains: filters.search, mode: 'insensitive' } },
            { transporter: { contains: filters.search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [total, dispatches] = await Promise.all([
      prisma.dispatch.count({ where }),
      prisma.dispatch.findMany({
        where,
        orderBy: { dispatchDate: 'desc' },
        skip,
        take: limit,
        include: {
          items: { include: { product: { select: { id: true, name: true, sku: true, unit: true } } } },
          salesOrder: { select: { id: true, orderNumber: true, customer: { select: { name: true } } } },
          invoice: { select: { id: true, invoiceNumber: true, customerName: true } },
          dispatchedBy: { select: { id: true, name: true } },
        },
      }),
    ]);

    return {
      data: dispatches,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
