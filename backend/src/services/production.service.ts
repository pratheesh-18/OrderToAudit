import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { CreateProductionRunInput, ProductionFilterInput } from '../validators/production.validator';

export class ProductionService {
  /**
   * Generate sequential Production Run Number: PR-YYYY-XXXX
   */
  private static async generateRunNumber(tx: Prisma.TransactionClient): Promise<string> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1005)`;
    const year = new Date().getFullYear();
    const prefix = `PR-${year}-`;
    const last = await tx.productionRun.findFirst({
      where: { runNumber: { startsWith: prefix } },
      orderBy: { runNumber: 'desc' },
      select: { runNumber: true },
    });
    let nextSeq = 1;
    if (last) {
      const num = parseInt(last.runNumber.split('-')[2] || '0', 10);
      if (!isNaN(num)) nextSeq = num + 1;
    }
    return `${prefix}${nextSeq.toString().padStart(4, '0')}`;
  }

  /**
   * Get BOM recipe formulation scaled by batch multiplier
   */
  static async getBomRequirements(productId: string, bomId?: string, batchMultiplier = 1) {
    const whereClause: Prisma.BomWhereInput = bomId
      ? { id: bomId }
      : { productId, isActive: true };

    const bom = await prisma.bom.findFirst({
      where: whereClause,
      include: {
        product: true,
        items: {
          include: {
            rawMaterial: true,
          },
        },
      },
    });

    if (!bom) {
      throw new Error('Active BOM recipe formulation not found for this product.');
    }

    const mult = Math.max(0.01, batchMultiplier);
    const expectedOutput = Number(bom.expectedYield) * mult;

    const materials = bom.items.map((item) => {
      const plannedQuantity = Number(item.quantity) * mult;
      return {
        rawMaterialId: item.rawMaterialId,
        rawMaterial: item.rawMaterial,
        isPackaging: item.isPackaging,
        unit: item.unit,
        bomQuantity: Number(item.quantity),
        batchMultiplier: mult,
        plannedQuantity: parseFloat(plannedQuantity.toFixed(3)),
        currentStock: Number(item.rawMaterial.currentStock),
      };
    });

    return {
      bom,
      batchMultiplier: mult,
      batchSize: Number(bom.batchSize) * mult,
      batchUnit: bom.batchUnit,
      expectedOutput: parseFloat(expectedOutput.toFixed(3)),
      outputUnit: bom.yieldUnit,
      packagingNotes: bom.packagingNotes,
      materials,
    };
  }

  /**
   * Execute Production Run:
   * 1. Calculate planned vs actual variances and variance alerts (default 3% tolerance)
   * 2. Transactionally update Raw Material & Packaging stocks (- consumed)
   * 3. Transactionally update Product Finished Goods stock (+ actual good output)
   * 4. Record Inventory Movements with PRODUCTION_ISSUE and PRODUCTION_RECEIPT
   * 5. Record ProductionRun, ProductionMaterial details and AuditLog
   * 6. Prevent duplicate postings
   */
  static async createProductionRun(userId: string, data: CreateProductionRunInput) {
    const tolerance = data.tolerancePercentage ?? 3.0;
    const multiplier = data.batchMultiplier ?? 1;

    return prisma.$transaction(async (tx) => {
      // 1. Verify Product & BOM
      const product = await tx.product.findUnique({
        where: { id: data.productId },
      });
      if (!product) {
        throw new Error('Finished goods product not found.');
      }

      const bom = await tx.bom.findUnique({
        where: { id: data.bomId },
        include: { items: { include: { rawMaterial: true } } },
      });
      if (!bom) {
        throw new Error('BOM recipe not found.');
      }

      // 2. Calculate Expected Output and Yield Variance %
      // Yield Variance % = ((Actual Good Output - Expected Output) / Expected Output) * 100
      const plannedYield = Number(bom.expectedYield) * multiplier;
      const actualYield = Number(data.actualGoodOutput);

      let yieldVariancePercentage = 0;
      if (plannedYield > 0) {
        yieldVariancePercentage = ((actualYield - plannedYield) / plannedYield) * 100;
      }
      yieldVariancePercentage = parseFloat(yieldVariancePercentage.toFixed(2));

      // Warning if yield variance exceeds tolerance (e.g. yield loss < -3% or abnormal variation)
      const yieldStatus = Math.abs(yieldVariancePercentage) > tolerance ? 'WARNING' : 'NORMAL';

      // 3. Generate Run Number
      const runNumber = await this.generateRunNumber(tx);

      // 4. Process Material Consumption and Calculate Variances + Weighted Avg Costs
      const materialsToCreate = [];
      const inventoryMovementsData: Prisma.InventoryMovementCreateManyInput[] = [];
      let rawMaterialCostDec = new Prisma.Decimal(0);
      let packagingCostDec = new Prisma.Decimal(0);

      for (const matInput of data.materials) {
        const bomItem = bom.items.find((i) => i.rawMaterialId === matInput.rawMaterialId);
        const rawMaterial = await tx.rawMaterial.findUnique({
          where: { id: matInput.rawMaterialId },
        });

        if (!rawMaterial) {
          throw new Error(`Raw material ${matInput.rawMaterialId} not found.`);
        }

        const plannedQty = bomItem ? Number(bomItem.quantity) * multiplier : 0;
        const actualQty = Number(matInput.actualQuantity);
        const damagedQty = Number(matInput.damagedQuantity || 0);
        const scrapQty = Number(matInput.scrapQuantity || 0);
        const totalConsumed = actualQty + damagedQty + scrapQty;

        let variancePercentage = 0;
        if (plannedQty > 0) {
          variancePercentage = ((actualQty - plannedQty) / plannedQty) * 100;
        }
        variancePercentage = parseFloat(variancePercentage.toFixed(2));
        const varianceQty = parseFloat((actualQty - plannedQty).toFixed(3));

        const matStatus = Math.abs(variancePercentage) > tolerance ? 'WARNING' : 'NORMAL';

        const currentStockNum = Number(rawMaterial.currentStock);
        if (currentStockNum < totalConsumed) {
          throw new Error(
            `Insufficient stock for '${rawMaterial.name}': Required ${totalConsumed} ${rawMaterial.unit}, but current stock is only ${currentStockNum} ${rawMaterial.unit}.`
          );
        }

        const newMaterialStock = new Prisma.Decimal(currentStockNum - totalConsumed);

        // Weighted average valuation rate
        const unitCostDec =
          Number(rawMaterial.weightedAvgRate) > 0
            ? new Prisma.Decimal(rawMaterial.weightedAvgRate)
            : new Prisma.Decimal(rawMaterial.purchaseRate);
        const totalConsumedDec = new Prisma.Decimal(totalConsumed.toFixed(3));
        const matTotalCostDec = new Prisma.Decimal(totalConsumedDec.mul(unitCostDec).toFixed(2));

        const isPack = bomItem ? bomItem.isPackaging : rawMaterial.category.toLowerCase().includes('pack');
        if (isPack) {
          packagingCostDec = packagingCostDec.plus(matTotalCostDec);
        } else {
          rawMaterialCostDec = rawMaterialCostDec.plus(matTotalCostDec);
        }

        // Update Raw Material Stock
        await tx.rawMaterial.update({
          where: { id: rawMaterial.id },
          data: { currentStock: newMaterialStock },
        });

        // Stage Inventory Movement for Material Consumption
        inventoryMovementsData.push({
          itemType: 'RAW_MATERIAL',
          rawMaterialId: rawMaterial.id,
          itemName: rawMaterial.name,
          itemCode: rawMaterial.code,
          itemCategory: rawMaterial.category,
          movementType: 'PRODUCTION_ISSUE',
          quantityIn: new Prisma.Decimal(0),
          quantityOut: totalConsumedDec,
          balanceAfter: newMaterialStock,
          unit: matInput.unit,
          unitCost: unitCostDec,
          totalCost: matTotalCostDec,
          referenceDocument: runNumber,
          referenceType: 'PRODUCTION_RUN',
          userId,
          description: isPack
            ? `Production Run ${runNumber}: Packaging consumed (${actualQty} good, ${damagedQty} damaged)`
            : `Production Run ${runNumber}: Material consumed in batch processing`,
        });

        materialsToCreate.push({
          rawMaterialId: rawMaterial.id,
          isPackaging: isPack,
          plannedQuantity: new Prisma.Decimal(plannedQty.toFixed(3)),
          actualQuantity: new Prisma.Decimal(actualQty.toFixed(3)),
          damagedQuantity: new Prisma.Decimal(damagedQty.toFixed(3)),
          scrapQuantity: new Prisma.Decimal(scrapQty.toFixed(3)),
          totalConsumed: totalConsumedDec,
          unit: matInput.unit,
          unitCost: unitCostDec,
          totalCost: matTotalCostDec,
          varianceQuantity: new Prisma.Decimal(varianceQty),
          variancePercentage: new Prisma.Decimal(variancePercentage),
          status: matStatus,
          notes: matInput.notes,
        });
      }

      const labourCostDec = new Prisma.Decimal((data.labourCost || 0).toFixed(2));
      const gasPowerCostDec = new Prisma.Decimal((data.gasPowerCost || 0).toFixed(2));
      const otherOverheadCostDec = new Prisma.Decimal((data.otherOverheadCost || 0).toFixed(2));

      const totalProductionCostDec = rawMaterialCostDec
        .plus(packagingCostDec)
        .plus(labourCostDec)
        .plus(gasPowerCostDec)
        .plus(otherOverheadCostDec);

      const actualYieldDec = new Prisma.Decimal(actualYield.toFixed(3));
      const costPerUnitDec = actualYieldDec.greaterThan(0)
        ? new Prisma.Decimal(totalProductionCostDec.div(actualYieldDec).toFixed(4))
        : new Prisma.Decimal(0);

      // 5. Update Finished Goods Product Stock (+ actual good output)
      const currentProdStock = Number(product.currentStock);
      const newProductStock = new Prisma.Decimal(currentProdStock + actualYield);

      await tx.product.update({
        where: { id: product.id },
        data: { currentStock: newProductStock },
      });

      // Stage Inventory Movement for Finished Good Receipt
      inventoryMovementsData.push({
        itemType: 'PRODUCT',
        productId: product.id,
        itemName: product.name,
        itemCode: product.sku,
        itemCategory: 'Finished Goods',
        movementType: 'PRODUCTION_RECEIPT',
        quantityIn: new Prisma.Decimal(actualYield),
        quantityOut: new Prisma.Decimal(0),
        balanceAfter: newProductStock,
        unit: data.outputUnit,
        referenceDocument: runNumber,
        referenceType: 'PRODUCTION_RUN',
        userId,
        description: `Production Run ${runNumber}: Good finished goods output produced and received`,
      });

      // 6. Bulk Insert All Inventory Movements
      await tx.inventoryMovement.createMany({
        data: inventoryMovementsData,
      });

      // 7. Create ProductionRun record with line materials
      const productionRun = await tx.productionRun.create({
        data: {
          runNumber,
          productId: product.id,
          bomId: bom.id,
          batchMultiplier: new Prisma.Decimal(multiplier),
          batchQuantity: new Prisma.Decimal(data.batchQuantity),
          batchUnit: data.batchUnit || 'BATCH',
          expectedOutput: new Prisma.Decimal(plannedYield.toFixed(3)),
          actualGoodOutput: new Prisma.Decimal(actualYield.toFixed(3)),
          outputUnit: data.outputUnit,
          yieldVariancePercentage: new Prisma.Decimal(yieldVariancePercentage),
          yieldStatus,
          status: 'COMPLETED',
          isPostedToInventory: true,
          productionDate: data.productionDate ? new Date(data.productionDate) : new Date(),
          supervisorId: userId,
          notes: data.notes,
          rawMaterialCost: rawMaterialCostDec,
          packagingCost: packagingCostDec,
          labourCost: labourCostDec,
          gasPowerCost: gasPowerCostDec,
          otherOverheadCost: otherOverheadCostDec,
          totalProductionCost: new Prisma.Decimal(totalProductionCostDec.toFixed(2)),
          costPerUnit: costPerUnitDec,
          materials: {
            create: materialsToCreate,
          },
        },
        include: {
          product: true,
          bom: true,
          supervisor: { select: { id: true, name: true, role: true } },
          materials: {
            include: { rawMaterial: true },
          },
        },
      });

      // 8. Audit Log
      await tx.auditLog.create({
        data: {
          action: 'POST_PRODUCTION_RUN',
          entityType: 'ProductionRun',
          entityId: productionRun.id,
          userId,
          metadata: {
            runNumber,
            product: product.name,
            goodOutput: actualYield,
            expectedOutput: plannedYield,
            yieldVariancePercentage,
            yieldStatus,
            movementsCount: inventoryMovementsData.length,
          },
        },
      });

      return productionRun;
    });
  }

  /**
   * List Production Runs with filtering and pagination
   */
  static async listProductionRuns(filters: ProductionFilterInput) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductionRunWhereInput = {};

    if (filters.productId) {
      where.productId = filters.productId;
    }

    if (filters.yieldStatus) {
      where.yieldStatus = filters.yieldStatus;
    }

    if (filters.startDate || filters.endDate) {
      where.productionDate = {};
      if (filters.startDate) {
        where.productionDate.gte = new Date(filters.startDate);
      }
      if (filters.endDate) {
        where.productionDate.lte = new Date(filters.endDate);
      }
    }

    if (filters.search) {
      where.OR = [
        { runNumber: { contains: filters.search, mode: 'insensitive' } },
        { product: { name: { contains: filters.search, mode: 'insensitive' } } },
        { product: { sku: { contains: filters.search, mode: 'insensitive' } } },
        { notes: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const [total, runs] = await Promise.all([
      prisma.productionRun.count({ where }),
      prisma.productionRun.findMany({
        where,
        orderBy: { productionDate: 'desc' },
        skip,
        take: limit,
        include: {
          product: { select: { id: true, name: true, sku: true, unit: true, category: true } },
          bom: { select: { id: true, version: true, batchSize: true, batchUnit: true } },
          supervisor: { select: { id: true, name: true, role: true } },
          materials: {
            include: {
              rawMaterial: { select: { id: true, name: true, code: true, unit: true, category: true } },
            },
          },
        },
      }),
    ]);

    return {
      data: runs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single Production Run by ID with all material consumptions and variances
   */
  static async getProductionRunById(id: string) {
    const run = await prisma.productionRun.findUnique({
      where: { id },
      include: {
        product: true,
        bom: {
          include: {
            items: { include: { rawMaterial: true } },
          },
        },
        supervisor: { select: { id: true, name: true, email: true, role: true } },
        materials: {
          include: {
            rawMaterial: true,
          },
        },
      },
    });

    if (!run) {
      throw new Error('Production run not found.');
    }

    return run;
  }
}
