import { Prisma, SalesOrderStatus } from '@prisma/client';
import { prisma } from '../config/db';
import {
  CreateSalesOrderInput,
  UpdateSalesOrderInput,
  SalesOrderFilterInput,
  SetCustomerPriceInput,
} from '../validators/salesOrder.validator';

export class SalesOrderService {
  /**
   * Generate sequential Sales Order Number: SO-YYYY-XXXX
   */
  private static async generateOrderNumber(tx: Prisma.TransactionClient): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1006)`;
    const year = new Date().getFullYear();
    const prefix = `SO-${year}-`;
    const lastOrder = await tx.salesOrder.findFirst({
      where: { orderNumber: { startsWith: prefix } },
      orderBy: { orderNumber: 'desc' },
      select: { orderNumber: true },
    });

    let nextSeq = 1;
    if (lastOrder) {
      const parts = lastOrder.orderNumber.split('-');
      const lastNum = parseInt(parts[2] || '0', 10);
      if (!isNaN(lastNum)) nextSeq = lastNum + 1;
    }
    return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
  }

  /**
   * Resolve configured pricing for a customer (custom price if active, else standard sellingPrice)
   */
  static async getCustomerPricing(customerId: string) {
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) {
      throw new Error('Customer not found.');
    }

    const [products, customPrices] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
      prisma.customerPrice.findMany({
        where: { customerId, isActive: true },
      }),
    ]);

    const priceMap = new Map(customPrices.map((cp) => [cp.productId, Number(cp.customPrice)]));

    return {
      customer,
      products: products.map((p) => {
        const custom = priceMap.get(p.id);
        return {
          id: p.id,
          name: p.name,
          sku: p.sku,
          category: p.category,
          packSize: p.packSize,
          unit: p.unit,
          gstRate: Number(p.gstRate),
          standardPrice: Number(p.sellingPrice),
          effectivePrice: custom !== undefined ? custom : Number(p.sellingPrice),
          isCustomPrice: custom !== undefined,
          currentStock: Number(p.currentStock),
        };
      }),
    };
  }

  /**
   * Set or update customer-specific product price
   */
  static async setCustomerPrice(userId: string, data: SetCustomerPriceInput) {
    const [customer, product] = await Promise.all([
      prisma.customer.findUnique({ where: { id: data.customerId } }),
      prisma.product.findUnique({ where: { id: data.productId } }),
    ]);

    if (!customer) throw new Error('Customer not found.');
    if (!product) throw new Error('Product not found.');

    const record = await prisma.customerPrice.upsert({
      where: {
        customerId_productId: {
          customerId: data.customerId,
          productId: data.productId,
        },
      },
      update: {
        customPrice: new Prisma.Decimal(data.customPrice.toFixed(2)),
        isActive: data.isActive ?? true,
      },
      create: {
        customerId: data.customerId,
        productId: data.productId,
        customPrice: new Prisma.Decimal(data.customPrice.toFixed(2)),
        isActive: data.isActive ?? true,
      },
      include: {
        customer: { select: { id: true, name: true, code: true } },
        product: { select: { id: true, name: true, sku: true, sellingPrice: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'SET_CUSTOMER_PRICE',
        entityType: 'CustomerPrice',
        entityId: record.id,
        userId,
        metadata: {
          customerId: data.customerId,
          productId: data.productId,
          customPrice: data.customPrice,
        },
      },
    });

    return record;
  }

  /**
   * Create a new Sales Order (does NOT deduct stock).
   * Enforces configured pricing and idempotency via clientRequestId.
   */
  static async createSalesOrder(salesmanId: string, data: CreateSalesOrderInput) {
    // 1. Duplicate submission check via clientRequestId
    if (data.clientRequestId) {
      const existing = await prisma.salesOrder.findUnique({
        where: { clientRequestId: data.clientRequestId },
        include: {
          customer: true,
          salesman: { select: { id: true, name: true, role: true } },
          items: { include: { product: true } },
          statusHistory: { orderBy: { changedAt: 'asc' } },
        },
      });
      if (existing) {
        return { order: existing, isDuplicate: true };
      }
    }

    const order = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({
        where: { id: data.customerId },
      });
      if (!customer || !customer.isActive) {
        throw new Error('Active customer record not found.');
      }

      // Merge duplicate product rows if any
      const mergedItems = new Map<string, number>();
      for (const item of data.items) {
        mergedItems.set(item.productId, (mergedItems.get(item.productId) || 0) + item.quantity);
      }

      const productIds = Array.from(mergedItems.keys());
      const [products, customPrices] = await Promise.all([
        tx.product.findMany({ where: { id: { in: productIds }, isActive: true } }),
        tx.customerPrice.findMany({
          where: { customerId: data.customerId, productId: { in: productIds }, isActive: true },
        }),
      ]);

      const productMap = new Map(products.map((p) => [p.id, p]));
      const customPriceMap = new Map(customPrices.map((cp) => [cp.productId, cp.customPrice]));

      let subtotal = new Prisma.Decimal(0);
      let taxTotal = new Prisma.Decimal(0);
      const itemsToCreate: Prisma.SalesOrderItemCreateWithoutSalesOrderInput[] = [];

      for (const [productId, qty] of mergedItems.entries()) {
        const product = productMap.get(productId);
        if (!product) {
          throw new Error(`Active product with ID ${productId} not found.`);
        }

        const customPrice = customPriceMap.get(productId);
        const unitPrice = customPrice ? new Prisma.Decimal(customPrice) : new Prisma.Decimal(product.sellingPrice);
        const qtyDec = new Prisma.Decimal(qty);
        const gstRateDec = new Prisma.Decimal(product.gstRate);

        const lineSub = qtyDec.mul(unitPrice);
        const lineTax = lineSub.mul(gstRateDec).div(new Prisma.Decimal(100));
        const lineTotal = lineSub.plus(lineTax);

        subtotal = subtotal.plus(lineSub);
        taxTotal = taxTotal.plus(lineTax);

        itemsToCreate.push({
          product: { connect: { id: productId } },
          quantity: qtyDec,
          unit: product.unit,
          unitPrice: new Prisma.Decimal(unitPrice.toFixed(2)),
          isCustomPrice: Boolean(customPrice),
          gstRate: gstRateDec,
          taxAmount: new Prisma.Decimal(lineTax.toFixed(2)),
          lineTotal: new Prisma.Decimal(lineTotal.toFixed(2)),
        });
      }

      const totalAmount = subtotal.plus(taxTotal);
      const orderNumber = await this.generateOrderNumber(tx);

      const created = await tx.salesOrder.create({
        data: {
          orderNumber,
          clientRequestId: data.clientRequestId || null,
          customerId: data.customerId,
          salesmanId,
          expectedDeliveryDate: data.expectedDeliveryDate ? new Date(data.expectedDeliveryDate) : null,
          status: 'PENDING',
          subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
          taxTotal: new Prisma.Decimal(taxTotal.toFixed(2)),
          totalAmount: new Prisma.Decimal(totalAmount.toFixed(2)),
          notes: data.notes,
          isStockDeducted: false,
          items: { create: itemsToCreate },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: 'PENDING',
              changedById: salesmanId,
              reason: 'Order submitted by salesman',
            },
          },
        },
        include: {
          customer: true,
          salesman: { select: { id: true, name: true, role: true } },
          items: { include: { product: true } },
          statusHistory: {
            orderBy: { changedAt: 'asc' },
            include: { changedBy: { select: { id: true, name: true, role: true } } },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'CREATE_SALES_ORDER',
          entityType: 'SalesOrder',
          entityId: created.id,
          userId: salesmanId,
          metadata: {
            orderNumber,
            customerId: data.customerId,
            totalAmount: created.totalAmount.toNumber(),
            itemCount: itemsToCreate.length,
          },
        },
      });

      return created;
    });

    return { order, isDuplicate: false };
  }

  /**
   * List Sales Orders with filters and pagination
   */
  static async listSalesOrders(filters: SalesOrderFilterInput) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.SalesOrderWhereInput = {};

    if (filters.status) where.status = filters.status;
    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.salesmanId) where.salesmanId = filters.salesmanId;

    if (filters.startDate || filters.endDate) {
      where.orderDate = {};
      if (filters.startDate) where.orderDate.gte = new Date(filters.startDate);
      if (filters.endDate) where.orderDate.lte = new Date(filters.endDate);
    }

    if (filters.search) {
      where.OR = [
        { orderNumber: { contains: filters.search, mode: 'insensitive' } },
        { customer: { name: { contains: filters.search, mode: 'insensitive' } } },
        { customer: { code: { contains: filters.search, mode: 'insensitive' } } },
        { salesman: { name: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    const [total, orders] = await Promise.all([
      prisma.salesOrder.count({ where }),
      prisma.salesOrder.findMany({
        where,
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit,
        include: {
          customer: {
            select: { id: true, name: true, code: true, customerType: true, state: true, gstin: true, phone: true },
          },
          salesman: { select: { id: true, name: true, role: true } },
          items: {
            include: {
              product: {
                select: { id: true, name: true, sku: true, unit: true, currentStock: true, packSize: true },
              },
            },
          },
          statusHistory: {
            orderBy: { changedAt: 'asc' },
            include: { changedBy: { select: { id: true, name: true, role: true } } },
          },
        },
      }),
    ]);

    return {
      data: orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Dashboard summary counts by status
   */
  static async getOrderStats(salesmanId?: string) {
    const baseWhere: Prisma.SalesOrderWhereInput = salesmanId ? { salesmanId } : {};

    const grouped = await prisma.salesOrder.groupBy({
      by: ['status'],
      where: baseWhere,
      _count: { _all: true },
      _sum: { totalAmount: true },
    });

    const stats: Record<string, { count: number; totalAmount: number }> = {
      PENDING: { count: 0, totalAmount: 0 },
      APPROVED: { count: 0, totalAmount: 0 },
      REJECTED: { count: 0, totalAmount: 0 },
      INVOICED: { count: 0, totalAmount: 0 },
      DISPATCHED: { count: 0, totalAmount: 0 },
      CANCELLED: { count: 0, totalAmount: 0 },
    };

    for (const row of grouped) {
      stats[row.status] = {
        count: row._count._all,
        totalAmount: Number(row._sum.totalAmount || 0),
      };
    }

    return stats;
  }

  /**
   * Get single Sales Order by ID with full details & status history
   */
  static async getSalesOrderById(id: string) {
    const order = await prisma.salesOrder.findUnique({
      where: { id },
      include: {
        customer: true,
        salesman: { select: { id: true, name: true, email: true, role: true, phone: true } },
        approvedBy: { select: { id: true, name: true, role: true } },
        dispatchedBy: { select: { id: true, name: true, role: true } },
        items: {
          include: {
            product: true,
          },
        },
        statusHistory: {
          orderBy: { changedAt: 'asc' },
          include: { changedBy: { select: { id: true, name: true, role: true } } },
        },
      },
    });

    if (!order) throw new Error('Sales order not found.');
    return order;
  }

  /**
   * Update permitted order details while PENDING
   */
  static async updateSalesOrder(userId: string, id: string, data: UpdateSalesOrderInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.salesOrder.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!existing) throw new Error('Sales order not found.');
      if (existing.status !== 'PENDING') {
        throw new Error(`Only PENDING orders can be edited. Current status is ${existing.status}.`);
      }

      let subtotal = new Prisma.Decimal(existing.subtotal);
      let taxTotal = new Prisma.Decimal(existing.taxTotal);
      let totalAmount = new Prisma.Decimal(existing.totalAmount);

      if (data.items && data.items.length > 0) {
        await tx.salesOrderItem.deleteMany({ where: { salesOrderId: id } });

        const mergedItems = new Map<string, number>();
        for (const item of data.items) {
          mergedItems.set(item.productId, (mergedItems.get(item.productId) || 0) + item.quantity);
        }

        const productIds = Array.from(mergedItems.keys());
        const [products, customPrices] = await Promise.all([
          tx.product.findMany({ where: { id: { in: productIds }, isActive: true } }),
          tx.customerPrice.findMany({
            where: { customerId: existing.customerId, productId: { in: productIds }, isActive: true },
          }),
        ]);

        const productMap = new Map(products.map((p) => [p.id, p]));
        const customPriceMap = new Map(customPrices.map((cp) => [cp.productId, cp.customPrice]));

        subtotal = new Prisma.Decimal(0);
        taxTotal = new Prisma.Decimal(0);
        const newItems: Prisma.SalesOrderItemCreateManyInput[] = [];

        for (const [productId, qty] of mergedItems.entries()) {
          const product = productMap.get(productId);
          if (!product) throw new Error(`Active product with ID ${productId} not found.`);

          const customPrice = customPriceMap.get(productId);
          const unitPrice = customPrice ? new Prisma.Decimal(customPrice) : new Prisma.Decimal(product.sellingPrice);
          const qtyDec = new Prisma.Decimal(qty);
          const gstRateDec = new Prisma.Decimal(product.gstRate);

          const lineSub = qtyDec.mul(unitPrice);
          const lineTax = lineSub.mul(gstRateDec).div(new Prisma.Decimal(100));
          const lineTotal = lineSub.plus(lineTax);

          subtotal = subtotal.plus(lineSub);
          taxTotal = taxTotal.plus(lineTax);

          newItems.push({
            salesOrderId: id,
            productId,
            quantity: qtyDec,
            unit: product.unit,
            unitPrice: new Prisma.Decimal(unitPrice.toFixed(2)),
            isCustomPrice: Boolean(customPrice),
            gstRate: gstRateDec,
            taxAmount: new Prisma.Decimal(lineTax.toFixed(2)),
            lineTotal: new Prisma.Decimal(lineTotal.toFixed(2)),
          });
        }

        await tx.salesOrderItem.createMany({ data: newItems });
        totalAmount = subtotal.plus(taxTotal);
      }

      const updated = await tx.salesOrder.update({
        where: { id },
        data: {
          expectedDeliveryDate:
            data.expectedDeliveryDate === null
              ? null
              : data.expectedDeliveryDate
                ? new Date(data.expectedDeliveryDate)
                : existing.expectedDeliveryDate,
          notes: data.notes !== undefined ? data.notes : existing.notes,
          subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
          taxTotal: new Prisma.Decimal(taxTotal.toFixed(2)),
          totalAmount: new Prisma.Decimal(totalAmount.toFixed(2)),
        },
        include: {
          customer: true,
          salesman: { select: { id: true, name: true, role: true } },
          items: { include: { product: true } },
          statusHistory: { orderBy: { changedAt: 'asc' } },
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'UPDATE_SALES_ORDER',
          entityType: 'SalesOrder',
          entityId: id,
          userId,
          metadata: {
            orderNumber: existing.orderNumber,
            totalAmount: updated.totalAmount.toNumber(),
          },
        },
      });

      return updated;
    });
  }

  /**
   * Approve a PENDING Sales Order after verifying available finished goods stock.
   * Does NOT decrease stock.
   */
  static async approveSalesOrder(adminId: string, id: string) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findUnique({
        where: { id },
        include: { items: { include: { product: true } } },
      });

      if (!order) throw new Error('Sales order not found.');
      if (order.status !== 'PENDING') {
        throw new Error(`Only PENDING orders can be approved. Current status is ${order.status}.`);
      }

      // Check available finished goods stock
      const shortages: string[] = [];
      for (const item of order.items) {
        const available = Number(item.product.currentStock);
        const requested = Number(item.quantity);
        if (available < requested) {
          shortages.push(
            `${item.product.name} (${item.product.sku}): requested ${requested} ${item.unit}, available ${available} ${item.unit}`
          );
        }
      }

      if (shortages.length > 0) {
        throw new Error(`Insufficient finished goods stock for approval: ${shortages.join('; ')}`);
      }

      const updated = await tx.salesOrder.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedById: adminId,
          approvedAt: new Date(),
          statusHistory: {
            create: {
              fromStatus: 'PENDING',
              toStatus: 'APPROVED',
              changedById: adminId,
              reason: 'Stock verified and order approved by Admin',
            },
          },
        },
        include: {
          customer: true,
          salesman: { select: { id: true, name: true, role: true } },
          approvedBy: { select: { id: true, name: true, role: true } },
          items: { include: { product: true } },
          statusHistory: {
            orderBy: { changedAt: 'asc' },
            include: { changedBy: { select: { id: true, name: true, role: true } } },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'APPROVE_SALES_ORDER',
          entityType: 'SalesOrder',
          entityId: id,
          userId: adminId,
          metadata: { orderNumber: order.orderNumber },
        },
      });

      return updated;
    });
  }

  /**
   * Reject a PENDING Sales Order with mandatory reason
   */
  static async rejectSalesOrder(adminId: string, id: string, reason: string) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findUnique({ where: { id } });
      if (!order) throw new Error('Sales order not found.');
      if (order.status !== 'PENDING') {
        throw new Error(`Only PENDING orders can be rejected. Current status is ${order.status}.`);
      }

      const updated = await tx.salesOrder.update({
        where: { id },
        data: {
          status: 'REJECTED',
          rejectionReason: reason,
          statusHistory: {
            create: {
              fromStatus: 'PENDING',
              toStatus: 'REJECTED',
              changedById: adminId,
              reason,
            },
          },
        },
        include: {
          customer: true,
          salesman: { select: { id: true, name: true, role: true } },
          items: { include: { product: true } },
          statusHistory: {
            orderBy: { changedAt: 'asc' },
            include: { changedBy: { select: { id: true, name: true, role: true } } },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'REJECT_SALES_ORDER',
          entityType: 'SalesOrder',
          entityId: id,
          userId: adminId,
          metadata: { orderNumber: order.orderNumber, reason },
        },
      });

      return updated;
    });
  }

  /**
   * Dispatch an APPROVED / INVOICED Sales Order.
   * Re-validates stock at dispatch and atomically decrements finished goods
   * to handle concurrent orders safely without negative stock.
   */
  static async dispatchSalesOrder(userId: string, id: string) {
    return prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findUnique({
        where: { id },
        include: {
          customer: true,
          items: { include: { product: true } },
        },
      });

      if (!order) throw new Error('Sales order not found.');
      if (order.isStockDeducted || order.status === 'DISPATCHED') {
        throw new Error(`Order ${order.orderNumber} has already been dispatched.`);
      }
      if (order.status !== 'APPROVED' && order.status !== 'INVOICED') {
        throw new Error(`Order must be APPROVED or INVOICED before dispatch. Current status: ${order.status}.`);
      }

      const previousStatus: SalesOrderStatus = order.status;

      // Concurrency guard on SalesOrder itself
      const claimed = await tx.salesOrder.updateMany({
        where: {
          id,
          isStockDeducted: false,
          status: { in: ['APPROVED', 'INVOICED'] },
        },
        data: {
          status: 'DISPATCHED',
          isStockDeducted: true,
          dispatchedById: userId,
          dispatchedAt: new Date(),
        },
      });

      if (claimed.count === 0) {
        throw new Error(`Order ${order.orderNumber} was already dispatched concurrently.`);
      }

      const movementsData: Prisma.InventoryMovementCreateManyInput[] = [];

      // Concurrency-safe atomic stock decrement per product
      for (const item of order.items) {
        const decremented = await tx.product.updateMany({
          where: {
            id: item.productId,
            currentStock: { gte: item.quantity },
          },
          data: {
            currentStock: { decrement: item.quantity },
          },
        });

        if (decremented.count === 0) {
          const latestProd = await tx.product.findUnique({ where: { id: item.productId } });
          throw new Error(
            `Insufficient stock at dispatch for '${item.product.name}': requested ${Number(item.quantity)} ${item.unit}, available ${Number(latestProd?.currentStock || 0)} ${item.unit}.`
          );
        }

        const updatedProduct = await tx.product.findUniqueOrThrow({ where: { id: item.productId } });

        movementsData.push({
          itemType: 'PRODUCT',
          productId: item.productId,
          itemName: item.product.name,
          itemCode: item.product.sku,
          itemCategory: 'Finished Goods',
          movementType: 'SALES_DISPATCH',
          quantityIn: new Prisma.Decimal(0),
          quantityOut: item.quantity,
          balanceAfter: updatedProduct.currentStock,
          unit: item.unit,
          referenceDocument: order.orderNumber,
          referenceType: 'SALES_ORDER',
          referenceId: order.id,
          userId,
          description: `Dispatched to ${order.customer.name} (${order.customer.code})`,
        });
      }

      await tx.inventoryMovement.createMany({ data: movementsData });

      await tx.salesOrderStatusHistory.create({
        data: {
          salesOrderId: id,
          fromStatus: previousStatus,
          toStatus: 'DISPATCHED',
          changedById: userId,
          reason: 'Order dispatched and finished goods deducted from inventory',
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'DISPATCH_SALES_ORDER',
          entityType: 'SalesOrder',
          entityId: id,
          userId,
          metadata: {
            orderNumber: order.orderNumber,
            itemsCount: order.items.length,
          },
        },
      });

      return tx.salesOrder.findUniqueOrThrow({
        where: { id },
        include: {
          customer: true,
          salesman: { select: { id: true, name: true, role: true } },
          approvedBy: { select: { id: true, name: true, role: true } },
          dispatchedBy: { select: { id: true, name: true, role: true } },
          items: { include: { product: true } },
          statusHistory: {
            orderBy: { changedAt: 'asc' },
            include: { changedBy: { select: { id: true, name: true, role: true } } },
          },
        },
      });
    });
  }
}
