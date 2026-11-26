import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import {
  CreateOpeningStockInput,
  CreateStockAdjustmentInput,
  InventoryFilterInput,
} from '../validators/inventory.validator';

export class InventoryService {
  /**
   * Record Opening Stock for Raw Material or Finished Good (Product)
   * Executed within a transactional boundary to ensure atomicity.
   */
  static async recordOpeningStock(userId: string, data: CreateOpeningStockInput) {
    return prisma.$transaction(async (tx) => {
      let itemName = '';
      let itemCode = '';
      let itemCategory = '';
      let newBalance = new Prisma.Decimal(data.quantity);
      let rmId: string | null = null;
      let prodId: string | null = null;

      if (data.itemType === 'RAW_MATERIAL') {
        const rawMaterial = await tx.rawMaterial.findUnique({
          where: { id: data.itemId },
        });

        if (!rawMaterial) {
          throw new Error('Raw material not found.');
        }

        itemName = rawMaterial.name;
        itemCode = rawMaterial.code;
        itemCategory = rawMaterial.category;
        rmId = rawMaterial.id;

        const currentStockDecimal = new Prisma.Decimal(rawMaterial.currentStock);
        const openingQtyDecimal = new Prisma.Decimal(data.quantity);
        newBalance = currentStockDecimal.plus(openingQtyDecimal);

        const existingRate =
          Number(rawMaterial.weightedAvgRate) > 0
            ? new Prisma.Decimal(rawMaterial.weightedAvgRate)
            : new Prisma.Decimal(rawMaterial.purchaseRate);
        const incomingRate = new Prisma.Decimal(
          data.unitRate !== undefined ? data.unitRate : rawMaterial.purchaseRate
        );

        const newWeightedAvg = newBalance.greaterThan(0)
          ? currentStockDecimal
              .mul(existingRate)
              .plus(openingQtyDecimal.mul(incomingRate))
              .div(newBalance)
          : incomingRate;

        // Update raw material current stock & weighted average rate atomically
        await tx.rawMaterial.update({
          where: { id: rawMaterial.id },
          data: {
            currentStock: newBalance,
            weightedAvgRate: new Prisma.Decimal(newWeightedAvg.toFixed(4)),
            ...(data.unitRate !== undefined ? { purchaseRate: incomingRate } : {}),
          },
        });
      } else {
        const product = await tx.product.findUnique({
          where: { id: data.itemId },
        });

        if (!product) {
          throw new Error('Finished good product not found.');
        }

        itemName = product.name;
        itemCode = product.sku;
        itemCategory = 'Finished Goods';
        prodId = product.id;

        const currentStockDecimal = new Prisma.Decimal(product.currentStock);
        newBalance = currentStockDecimal.plus(new Prisma.Decimal(data.quantity));

        // Update product current stock atomically
        await tx.product.update({
          where: { id: product.id },
          data: {
            currentStock: newBalance,
          },
        });
      }

      // Create ledger movement
      const movement = await tx.inventoryMovement.create({
        data: {
          itemType: data.itemType,
          rawMaterialId: rmId,
          productId: prodId,
          itemName,
          itemCode,
          itemCategory,
          movementType: 'OPENING_STOCK',
          quantityIn: new Prisma.Decimal(data.quantity),
          quantityOut: new Prisma.Decimal(0),
          balanceAfter: newBalance,
          unit: data.unit,
          referenceDocument: data.referenceDocument || 'OP-STOCK-INIT',
          referenceType: 'OPENING_STOCK',
          referenceId: data.itemId,
          userId,
          description: data.description || 'Opening balance intake',
        },
      });

      // Audit log entry
      await tx.auditLog.create({
        data: {
          action: 'RECORD_OPENING_STOCK',
          entityType: 'InventoryMovement',
          entityId: movement.id,
          userId,
          metadata: {
            itemType: data.itemType,
            itemId: data.itemId,
            quantity: data.quantity,
            unit: data.unit,
            newBalance: newBalance.toNumber(),
            referenceDocument: data.referenceDocument,
          },
        },
      });

      return movement;
    });
  }

  /**
   * Record Stock Adjustment with Reason and Audit Trail
   * Enforces positive balance protection unless explicitly allowed.
   */
  static async recordStockAdjustment(userId: string, data: CreateStockAdjustmentInput) {
    return prisma.$transaction(async (tx) => {
      let itemName = '';
      let itemCode = '';
      let itemCategory = '';
      let currentStockDecimal = new Prisma.Decimal(0);
      let newBalance = new Prisma.Decimal(0);
      let rmId: string | null = null;
      let prodId: string | null = null;

      const adjustmentQtyDecimal = new Prisma.Decimal(data.quantity);

      if (data.itemType === 'RAW_MATERIAL') {
        const rawMaterial = await tx.rawMaterial.findUnique({
          where: { id: data.itemId },
        });

        if (!rawMaterial) {
          throw new Error('Raw material not found.');
        }

        itemName = rawMaterial.name;
        itemCode = rawMaterial.code;
        itemCategory = rawMaterial.category;
        rmId = rawMaterial.id;
        currentStockDecimal = new Prisma.Decimal(rawMaterial.currentStock);

        if (data.adjustmentType === 'INCREASE') {
          newBalance = currentStockDecimal.plus(adjustmentQtyDecimal);
        } else {
          // Negative stock prevention
          if (currentStockDecimal.lessThan(adjustmentQtyDecimal) && !data.allowNegative) {
            throw new Error(
              `Insufficient stock: Cannot decrease ${data.quantity} ${data.unit}. Current stock is only ${currentStockDecimal.toString()} ${data.unit}.`
            );
          }
          newBalance = currentStockDecimal.minus(adjustmentQtyDecimal);
        }

        await tx.rawMaterial.update({
          where: { id: rawMaterial.id },
          data: { currentStock: newBalance },
        });
      } else {
        const product = await tx.product.findUnique({
          where: { id: data.itemId },
        });

        if (!product) {
          throw new Error('Finished good product not found.');
        }

        itemName = product.name;
        itemCode = product.sku;
        itemCategory = 'Finished Goods';
        prodId = product.id;
        currentStockDecimal = new Prisma.Decimal(product.currentStock);

        if (data.adjustmentType === 'INCREASE') {
          newBalance = currentStockDecimal.plus(adjustmentQtyDecimal);
        } else {
          if (currentStockDecimal.lessThan(adjustmentQtyDecimal) && !data.allowNegative) {
            throw new Error(
              `Insufficient stock: Cannot decrease ${data.quantity} ${data.unit}. Current stock is only ${currentStockDecimal.toString()} ${data.unit}.`
            );
          }
          newBalance = currentStockDecimal.minus(adjustmentQtyDecimal);
        }

        await tx.product.update({
          where: { id: product.id },
          data: { currentStock: newBalance },
        });
      }

      const isIncrease = data.adjustmentType === 'INCREASE';
      const movement = await tx.inventoryMovement.create({
        data: {
          itemType: data.itemType,
          rawMaterialId: rmId,
          productId: prodId,
          itemName,
          itemCode,
          itemCategory,
          movementType: 'STOCK_ADJUSTMENT',
          quantityIn: isIncrease ? adjustmentQtyDecimal : new Prisma.Decimal(0),
          quantityOut: isIncrease ? new Prisma.Decimal(0) : adjustmentQtyDecimal,
          balanceAfter: newBalance,
          unit: data.unit,
          referenceDocument: data.referenceDocument || `ADJ-${Date.now()}`,
          referenceType: 'STOCK_ADJUSTMENT',
          referenceId: data.itemId,
          batchNumber: data.batchNumber,
          userId,
          description: `Adjustment [${data.adjustmentType}]: ${data.reason}`,
        },
      });

      // Audit log entry
      await tx.auditLog.create({
        data: {
          action: 'STOCK_ADJUSTMENT',
          entityType: 'InventoryMovement',
          entityId: movement.id,
          userId,
          metadata: {
            itemType: data.itemType,
            itemId: data.itemId,
            adjustmentType: data.adjustmentType,
            quantity: data.quantity,
            reason: data.reason,
            priorStock: currentStockDecimal.toNumber(),
            newBalance: newBalance.toNumber(),
          },
        },
      });

      return movement;
    });
  }

  /**
   * Get Inventory Ledger with filters and pagination
   */
  static async getInventoryLedger(filters: InventoryFilterInput) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryMovementWhereInput = {};

    if (filters.itemType) {
      where.itemType = filters.itemType;
    }

    if (filters.itemId) {
      if (filters.itemType === 'PRODUCT') {
        where.productId = filters.itemId;
      } else {
        where.rawMaterialId = filters.itemId;
      }
    }

    if (filters.movementType) {
      where.movementType = filters.movementType as any;
    }

    if (filters.category) {
      where.itemCategory = { contains: filters.category, mode: 'insensitive' };
    }

    if (filters.startDate || filters.endDate) {
      where.transactionDate = {};
      if (filters.startDate) {
        where.transactionDate.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        where.transactionDate.lte = new Date(filters.endDate);
      }
    }

    if (filters.search) {
      where.OR = [
        { itemName: { contains: filters.search, mode: 'insensitive' } },
        { itemCode: { contains: filters.search, mode: 'insensitive' } },
        { referenceDocument: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const [total, movements] = await Promise.all([
      prisma.inventoryMovement.count({ where }),
      prisma.inventoryMovement.findMany({
        where,
        orderBy: { transactionDate: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: { id: true, name: true, role: true },
          },
        },
      }),
    ]);

    return {
      data: movements,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get Stock Summary across Raw Materials, Packaging, and Finished Goods
   */
  static async getStockSummary(categoryFilter?: string, lowStockOnly = false) {
    // 1. Fetch Raw Materials
    const rawMaterials = await prisma.rawMaterial.findMany({
      where: {
        isActive: true,
        ...(categoryFilter && categoryFilter !== 'Finished Goods'
          ? { category: { equals: categoryFilter, mode: 'insensitive' } }
          : {}),
      },
      orderBy: { name: 'asc' },
    });

    // 2. Fetch Finished Goods (Products)
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        ...(categoryFilter && categoryFilter !== 'Finished Goods' ? { id: 'impossible-filter' } : {}),
      },
      orderBy: { name: 'asc' },
    });

    // Map into unified stock summary items
    const rawMaterialItems = rawMaterials.map((rm) => {
      const stock = Number(rm.currentStock);
      const reorder = Number(rm.reorderLevel);
      const rate = Number(rm.purchaseRate);
      const valuation = stock * rate;
      const isLowStock = stock <= reorder;
      const isOutOfStock = stock <= 0;

      return {
        id: rm.id,
        itemType: 'RAW_MATERIAL' as const,
        name: rm.name,
        code: rm.code,
        category: rm.category, // e.g. "Ingredients", "Packaging"
        unit: rm.unit,
        currentStock: stock,
        reorderLevel: reorder,
        unitRate: rate,
        stockValuation: Number(valuation.toFixed(2)),
        isLowStock,
        isOutOfStock,
        status: isOutOfStock ? 'OUT_OF_STOCK' : isLowStock ? 'LOW_STOCK' : 'NORMAL',
      };
    });

    const productItems = products.map((prod) => {
      const stock = Number(prod.currentStock);
      const reorder = Number(prod.reorderLevel);
      const rate = Number(prod.sellingPrice);
      const valuation = stock * rate;
      const isLowStock = stock <= reorder && reorder > 0;
      const isOutOfStock = stock <= 0;

      return {
        id: prod.id,
        itemType: 'PRODUCT' as const,
        name: prod.name,
        code: prod.sku,
        category: 'Finished Goods',
        unit: prod.unit,
        currentStock: stock,
        reorderLevel: reorder,
        unitRate: rate,
        stockValuation: Number(valuation.toFixed(2)),
        isLowStock,
        isOutOfStock,
        status: isOutOfStock ? 'OUT_OF_STOCK' : isLowStock ? 'LOW_STOCK' : 'NORMAL',
      };
    });

    let allItems = [...rawMaterialItems, ...productItems];

    if (categoryFilter) {
      if (categoryFilter === 'Finished Goods') {
        allItems = productItems;
      } else if (categoryFilter === 'Packaging') {
        allItems = rawMaterialItems.filter((i) => i.category.toLowerCase().includes('pack'));
      } else if (categoryFilter === 'Raw Materials' || categoryFilter === 'Ingredients') {
        allItems = rawMaterialItems.filter((i) => !i.category.toLowerCase().includes('pack'));
      }
    }

    if (lowStockOnly) {
      allItems = allItems.filter((i) => i.isLowStock || i.isOutOfStock);
    }

    // Compute Metrics
    const rawValuation = rawMaterialItems
      .filter((i) => !i.category.toLowerCase().includes('pack'))
      .reduce((sum, item) => sum + item.stockValuation, 0);

    const packagingValuation = rawMaterialItems
      .filter((i) => i.category.toLowerCase().includes('pack'))
      .reduce((sum, item) => sum + item.stockValuation, 0);

    const finishedGoodsValuation = productItems.reduce(
      (sum, item) => sum + item.stockValuation,
      0
    );

    const lowStockCount = [...rawMaterialItems, ...productItems].filter(
      (i) => i.isLowStock || i.isOutOfStock
    ).length;

    return {
      items: allItems,
      metrics: {
        rawMaterialValuation: Number(rawValuation.toFixed(2)),
        packagingValuation: Number(packagingValuation.toFixed(2)),
        finishedGoodsValuation: Number(finishedGoodsValuation.toFixed(2)),
        totalValuation: Number(
          (rawValuation + packagingValuation + finishedGoodsValuation).toFixed(2)
        ),
        totalItems: allItems.length,
        lowStockCount,
      },
    };
  }

  /**
   * Reconcile item stock against inventory movements ledger:
   * Theoretical Stock = sum(quantityIn) - sum(quantityOut)
   * Compares with cached currentStock.
   */
  static async reconcileItemBalance(itemType: 'RAW_MATERIAL' | 'PRODUCT', itemId: string) {
    const whereClause: Prisma.InventoryMovementWhereInput =
      itemType === 'RAW_MATERIAL' ? { rawMaterialId: itemId } : { productId: itemId };

    const movements = await prisma.inventoryMovement.findMany({
      where: whereClause,
      select: { quantityIn: true, quantityOut: true },
    });

    let computedStock = new Prisma.Decimal(0);
    for (const mov of movements) {
      computedStock = computedStock.plus(mov.quantityIn).minus(mov.quantityOut);
    }

    let actualStock = new Prisma.Decimal(0);
    let itemName = '';
    let unit = '';

    if (itemType === 'RAW_MATERIAL') {
      const rm = await prisma.rawMaterial.findUnique({ where: { id: itemId } });
      if (!rm) throw new Error('Raw material not found.');
      actualStock = new Prisma.Decimal(rm.currentStock);
      itemName = rm.name;
      unit = rm.unit;
    } else {
      const prod = await prisma.product.findUnique({ where: { id: itemId } });
      if (!prod) throw new Error('Product not found.');
      actualStock = new Prisma.Decimal(prod.currentStock);
      itemName = prod.name;
      unit = prod.unit;
    }

    const variance = actualStock.minus(computedStock);
    const isReconciled = variance.equals(new Prisma.Decimal(0));

    return {
      itemType,
      itemId,
      itemName,
      unit,
      cachedCurrentStock: actualStock.toNumber(),
      ledgerCalculatedStock: computedStock.toNumber(),
      variance: variance.toNumber(),
      isReconciled,
      totalMovementsCount: movements.length,
    };
  }
}
