import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import {
  CreatePurchaseOrderInput,
  UpdatePurchaseOrderInput,
} from '../validators/inventory.validator';

export class PurchaseService {
  /**
   * Generate next sequential PO Number: PO-YYYY-XXXX
   */
  private static async generatePoNumber(tx: Prisma.TransactionClient): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1004)`;
    const year = new Date().getFullYear();
    const prefix = `PO-${year}-`;
    const last = await tx.purchaseOrder.findFirst({
      where: { poNumber: { startsWith: prefix } },
      orderBy: { poNumber: 'desc' },
      select: { poNumber: true },
    });
    let nextSeq = 1;
    if (last) {
      const num = parseInt(last.poNumber.split('-')[2] || '0', 10);
      if (!isNaN(num)) nextSeq = num + 1;
    }
    return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
  }

  /**
   * Create Purchase Entry with automatic tax & subtotal calculations
   */
  static async createPurchaseOrder(userId: string, data: CreatePurchaseOrderInput) {
    return prisma.$transaction(async (tx) => {
      // 1. Verify supplier
      const supplier = await tx.supplier.findUnique({
        where: { id: data.supplierId },
      });
      if (!supplier) {
        throw new Error('Supplier not found.');
      }

      // 2. Generate PO Number
      const poNumber = await this.generatePoNumber(tx);

      // 3. Calculate line items and totals
      let subtotalDecimal = new Prisma.Decimal(0);
      let taxTotalDecimal = new Prisma.Decimal(0);

      const itemsData = [];
      for (const item of data.items) {
        const rawMaterial = await tx.rawMaterial.findUnique({
          where: { id: item.rawMaterialId },
        });
        if (!rawMaterial) {
          throw new Error(`Raw material with ID ${item.rawMaterialId} not found.`);
        }

        const qtyDecimal = new Prisma.Decimal(item.quantity);
        const priceDecimal = new Prisma.Decimal(item.unitPrice);
        const taxRateDecimal = new Prisma.Decimal(item.taxRate ?? 5.0);

        const lineSubtotal = qtyDecimal.mul(priceDecimal);
        const lineTax = lineSubtotal.mul(taxRateDecimal).div(new Prisma.Decimal(100));
        const lineTotal = lineSubtotal.plus(lineTax);

        subtotalDecimal = subtotalDecimal.plus(lineSubtotal);
        taxTotalDecimal = taxTotalDecimal.plus(lineTax);

        itemsData.push({
          rawMaterialId: item.rawMaterialId,
          quantity: qtyDecimal,
          unit: item.unit,
          unitPrice: priceDecimal,
          taxRate: taxRateDecimal,
          taxAmount: new Prisma.Decimal(lineTax.toFixed(2)),
          totalAmount: new Prisma.Decimal(lineTotal.toFixed(2)),
        });
      }

      const totalAmountDecimal = subtotalDecimal.plus(taxTotalDecimal);

      // 4. Save Purchase Order
      const purchaseOrder = await tx.purchaseOrder.create({
        data: {
          poNumber,
          supplierId: data.supplierId,
          supplierInvoiceNo: data.supplierInvoiceNo,
          orderDate: data.orderDate ? new Date(data.orderDate) : new Date(),
          deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : null,
          status: 'DRAFT',
          subtotal: new Prisma.Decimal(subtotalDecimal.toFixed(2)),
          taxTotal: new Prisma.Decimal(taxTotalDecimal.toFixed(2)),
          totalAmount: new Prisma.Decimal(totalAmountDecimal.toFixed(2)),
          notes: data.notes,
          createdById: userId,
          items: {
            create: itemsData,
          },
        },
        include: {
          supplier: true,
          items: {
            include: { rawMaterial: true },
          },
        },
      });

      // 5. Audit log
      await tx.auditLog.create({
        data: {
          action: 'CREATE_PURCHASE_ORDER',
          entityType: 'PurchaseOrder',
          entityId: purchaseOrder.id,
          userId,
          metadata: {
            poNumber,
            supplier: supplier.name,
            totalAmount: purchaseOrder.totalAmount.toNumber(),
            itemCount: itemsData.length,
          },
        },
      });

      return purchaseOrder;
    });
  }

  /**
   * List purchase orders with filtering and pagination
   */
  static async listPurchaseOrders(filters: {
    supplierId?: string;
    status?: string;
    isPosted?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.PurchaseOrderWhereInput = {};

    if (filters.supplierId) {
      where.supplierId = filters.supplierId;
    }

    if (filters.status) {
      where.status = filters.status as any;
    }

    if (filters.isPosted !== undefined) {
      where.isPostedToInventory = filters.isPosted;
    }

    if (filters.search) {
      where.OR = [
        { poNumber: { contains: filters.search, mode: 'insensitive' } },
        { supplierInvoiceNo: { contains: filters.search, mode: 'insensitive' } },
        { supplier: { name: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    const [total, orders] = await Promise.all([
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.findMany({
        where,
        orderBy: { orderDate: 'desc' },
        skip,
        take: limit,
        include: {
          supplier: {
            select: { id: true, name: true, code: true, gstin: true, state: true },
          },
          createdBy: {
            select: { id: true, name: true, role: true },
          },
          items: {
            include: {
              rawMaterial: {
                select: { id: true, name: true, code: true, unit: true, category: true },
              },
            },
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
   * Get single purchase order by ID
   */
  static async getPurchaseOrderById(id: string) {
    const order = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        createdBy: {
          select: { id: true, name: true, email: true, role: true },
        },
        items: {
          include: {
            rawMaterial: true,
          },
        },
      },
    });

    if (!order) {
      throw new Error('Purchase order not found.');
    }

    return order;
  }

  /**
   * Update Purchase Order (only allowed if not yet posted to inventory)
   */
  static async updatePurchaseOrder(userId: string, id: string, data: UpdatePurchaseOrderInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.purchaseOrder.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!existing) {
        throw new Error('Purchase order not found.');
      }

      if (existing.isPostedToInventory) {
        throw new Error('Cannot modify a purchase order that has already been posted to inventory.');
      }

      // If items are being updated
      if (data.items && data.items.length > 0) {
        // Delete old items
        await tx.purchaseItem.deleteMany({
          where: { purchaseOrderId: id },
        });

        let subtotalDecimal = new Prisma.Decimal(0);
        let taxTotalDecimal = new Prisma.Decimal(0);
        const newItemsData = [];

        for (const item of data.items) {
          const qtyDecimal = new Prisma.Decimal(item.quantity);
          const priceDecimal = new Prisma.Decimal(item.unitPrice);
          const taxRateDecimal = new Prisma.Decimal(item.taxRate ?? 5.0);

          const lineSubtotal = qtyDecimal.mul(priceDecimal);
          const lineTax = lineSubtotal.mul(taxRateDecimal).div(new Prisma.Decimal(100));
          const lineTotal = lineSubtotal.plus(lineTax);

          subtotalDecimal = subtotalDecimal.plus(lineSubtotal);
          taxTotalDecimal = taxTotalDecimal.plus(lineTax);

          newItemsData.push({
            purchaseOrderId: id,
            rawMaterialId: item.rawMaterialId,
            quantity: qtyDecimal,
            unit: item.unit,
            unitPrice: priceDecimal,
            taxRate: taxRateDecimal,
            taxAmount: new Prisma.Decimal(lineTax.toFixed(2)),
            totalAmount: new Prisma.Decimal(lineTotal.toFixed(2)),
          });
        }

        await tx.purchaseItem.createMany({
          data: newItemsData,
        });

        const totalAmountDecimal = subtotalDecimal.plus(taxTotalDecimal);

        const updated = await tx.purchaseOrder.update({
          where: { id },
          data: {
            supplierId: data.supplierId ?? existing.supplierId,
            supplierInvoiceNo: data.supplierInvoiceNo ?? existing.supplierInvoiceNo,
            deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : existing.deliveryDate,
            notes: data.notes ?? existing.notes,
            status: data.status ?? existing.status,
            subtotal: new Prisma.Decimal(subtotalDecimal.toFixed(2)),
            taxTotal: new Prisma.Decimal(taxTotalDecimal.toFixed(2)),
            totalAmount: new Prisma.Decimal(totalAmountDecimal.toFixed(2)),
          },
          include: {
            supplier: true,
            items: { include: { rawMaterial: true } },
          },
        });

        return updated;
      }

      const updated = await tx.purchaseOrder.update({
        where: { id },
        data: {
          supplierId: data.supplierId ?? existing.supplierId,
          supplierInvoiceNo: data.supplierInvoiceNo ?? existing.supplierInvoiceNo,
          deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : existing.deliveryDate,
          notes: data.notes ?? existing.notes,
          status: data.status ?? existing.status,
        },
        include: {
          supplier: true,
          items: { include: { rawMaterial: true } },
        },
      });

      return updated;
    });
  }

  /**
   * Post Received Quantities into Inventory (Stock Ledger)
   * Enforces single posting, prevents duplicate stock movements.
   * Atomically creates InventoryMovements and updates RawMaterial.currentStock.
   */
  static async postPurchaseToInventory(userId: string, id: string) {
    return prisma.$transaction(async (tx) => {
      // 1. Fetch order with items
      const po = await tx.purchaseOrder.findUnique({
        where: { id },
        include: {
          supplier: true,
          items: {
            include: { rawMaterial: true },
          },
        },
      });

      if (!po) {
        throw new Error('Purchase order not found.');
      }

      // 2. Prevent duplicate posting
      if (po.isPostedToInventory) {
        throw new Error(`Purchase order ${po.poNumber} has already been posted to inventory.`);
      }

      if (po.status === 'CANCELLED') {
        throw new Error(`Cannot post a cancelled purchase order.`);
      }

      if (!po.items || po.items.length === 0) {
        throw new Error('Cannot post a purchase order with no items.');
      }

      // 3. Iterate through line items and update inventory
      const createdMovements = [];
      for (const item of po.items) {
        const rawMaterial = await tx.rawMaterial.findUnique({
          where: { id: item.rawMaterialId },
        });

        if (!rawMaterial) {
          throw new Error(`Raw material ${item.rawMaterialId} not found.`);
        }

        const currentStockDecimal = new Prisma.Decimal(rawMaterial.currentStock);
        const receiptQtyDecimal = new Prisma.Decimal(item.quantity);
        const newBalance = currentStockDecimal.plus(receiptQtyDecimal);

        const existingRate =
          Number(rawMaterial.weightedAvgRate) > 0
            ? new Prisma.Decimal(rawMaterial.weightedAvgRate)
            : new Prisma.Decimal(rawMaterial.purchaseRate);
        const incomingRate = new Prisma.Decimal(item.unitPrice);

        const newWeightedAvg = newBalance.greaterThan(0)
          ? currentStockDecimal
              .mul(existingRate)
              .plus(receiptQtyDecimal.mul(incomingRate))
              .div(newBalance)
          : incomingRate;

        const movementTotalCost = receiptQtyDecimal.mul(incomingRate);

        // Update raw material stock, purchase rate and weighted average rate
        await tx.rawMaterial.update({
          where: { id: rawMaterial.id },
          data: {
            currentStock: newBalance,
            purchaseRate: item.unitPrice,
            weightedAvgRate: new Prisma.Decimal(newWeightedAvg.toFixed(4)),
          },
        });

        // Record Inventory Movement
        const movement = await tx.inventoryMovement.create({
          data: {
            itemType: 'RAW_MATERIAL',
            rawMaterialId: rawMaterial.id,
            itemName: rawMaterial.name,
            itemCode: rawMaterial.code,
            itemCategory: rawMaterial.category,
            movementType: 'PURCHASE_RECEIPT',
            quantityIn: receiptQtyDecimal,
            quantityOut: new Prisma.Decimal(0),
            balanceAfter: newBalance,
            unit: item.unit,
            unitCost: incomingRate,
            totalCost: new Prisma.Decimal(movementTotalCost.toFixed(2)),
            referenceDocument: po.poNumber,
            referenceType: 'PURCHASE_ORDER',
            referenceId: po.id,
            userId,
            description: `Purchase Receipt from ${po.supplier.name} (Bill/Inv: ${po.supplierInvoiceNo || 'N/A'})`,
          },
        });

        createdMovements.push(movement);
      }

      // 4. Mark Purchase Order as RECEIVED and posted
      const updatedPo = await tx.purchaseOrder.update({
        where: { id },
        data: {
          status: 'RECEIVED',
          isPostedToInventory: true,
          postedAt: new Date(),
        },
        include: {
          supplier: true,
          items: { include: { rawMaterial: true } },
        },
      });

      // 5. Audit log
      await tx.auditLog.create({
        data: {
          action: 'POST_PURCHASE_TO_INVENTORY',
          entityType: 'PurchaseOrder',
          entityId: po.id,
          userId,
          metadata: {
            poNumber: po.poNumber,
            supplier: po.supplier.name,
            itemsPosted: po.items.length,
            movementsCreated: createdMovements.map((m) => m.id),
          },
        },
      });

      return {
        purchaseOrder: updatedPo,
        movements: createdMovements,
      };
    });
  }
}
