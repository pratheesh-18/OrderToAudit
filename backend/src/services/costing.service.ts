import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';

export class CostingService {
  /**
   * Allocate or update production overheads (Labour, Gas & Power, Other Overheads)
   * and recalculate Total Production Cost & Cost per Packet using Decimal-safe arithmetic.
   */
  static async updateRunOverheads(
    userId: string,
    runId: string,
    overheads: {
      labourCost: number;
      gasPowerCost: number;
      otherOverheadCost?: number;
    }
  ) {
    return prisma.$transaction(async (tx) => {
      const run = await tx.productionRun.findUnique({
        where: { id: runId },
        include: {
          product: true,
          materials: { include: { rawMaterial: true } },
        },
      });

      if (!run) throw new Error('Production run not found.');

      let rawMatCostDec = new Prisma.Decimal(0);
      let pkgCostDec = new Prisma.Decimal(0);

      // Recalculate material costs from lines (backfilling unitCost if zero)
      for (const mat of run.materials) {
        const unitCost =
          Number(mat.unitCost) > 0
            ? new Prisma.Decimal(mat.unitCost)
            : Number(mat.rawMaterial.weightedAvgRate) > 0
              ? new Prisma.Decimal(mat.rawMaterial.weightedAvgRate)
              : new Prisma.Decimal(mat.rawMaterial.purchaseRate);

        const totalConsumedDec = new Prisma.Decimal(mat.totalConsumed);
        const lineCost = new Prisma.Decimal(totalConsumedDec.mul(unitCost).toFixed(2));

        await tx.productionMaterial.update({
          where: { id: mat.id },
          data: {
            unitCost,
            totalCost: lineCost,
          },
        });

        if (mat.isPackaging) {
          pkgCostDec = pkgCostDec.plus(lineCost);
        } else {
          rawMatCostDec = rawMatCostDec.plus(lineCost);
        }
      }

      const labourDec = new Prisma.Decimal(overheads.labourCost.toFixed(2));
      const gasPowerDec = new Prisma.Decimal(overheads.gasPowerCost.toFixed(2));
      const otherDec = new Prisma.Decimal((overheads.otherOverheadCost || 0).toFixed(2));

      const totalCostDec = rawMatCostDec
        .plus(pkgCostDec)
        .plus(labourDec)
        .plus(gasPowerDec)
        .plus(otherDec);

      const goodOutputDec = new Prisma.Decimal(run.actualGoodOutput);
      const costPerUnitDec = goodOutputDec.greaterThan(0)
        ? new Prisma.Decimal(totalCostDec.div(goodOutputDec).toFixed(4))
        : new Prisma.Decimal(0);

      const updated = await tx.productionRun.update({
        where: { id: runId },
        data: {
          rawMaterialCost: rawMatCostDec,
          packagingCost: pkgCostDec,
          labourCost: labourDec,
          gasPowerCost: gasPowerDec,
          otherOverheadCost: otherDec,
          totalProductionCost: new Prisma.Decimal(totalCostDec.toFixed(2)),
          costPerUnit: costPerUnitDec,
        },
        include: {
          product: true,
          bom: true,
          materials: { include: { rawMaterial: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'UPDATE_PRODUCTION_COST_OVERHEADS',
          entityType: 'ProductionRun',
          entityId: runId,
          userId,
          metadata: {
            runNumber: run.runNumber,
            labourCost: labourDec.toNumber(),
            gasPowerCost: gasPowerDec.toNumber(),
            otherOverheadCost: otherDec.toNumber(),
            totalProductionCost: totalCostDec.toNumber(),
            costPerUnit: costPerUnitDec.toNumber(),
          },
        },
      });

      return updated;
    });
  }

  /**
   * Get complete Production Costing & Product Profitability Dashboard
   */
  static async getCostingDashboard() {
    const [runs, rawMaterials] = await Promise.all([
      prisma.productionRun.findMany({
        orderBy: { productionDate: 'desc' },
        include: {
          product: true,
          bom: { select: { id: true, version: true } },
          materials: { include: { rawMaterial: true } },
        },
      }),
      prisma.rawMaterial.findMany({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const runCostDetails = runs.map((run) => {
      // If a seeded run didn't have cost fields computed yet, derive dynamically from materials
      let rawMaterialCost = Number(run.rawMaterialCost);
      let packagingCost = Number(run.packagingCost);
      const labourCost = Number(run.labourCost);
      const gasPowerCost = Number(run.gasPowerCost);
      const otherOverheadCost = Number(run.otherOverheadCost);

      const lineBreakdowns = run.materials.map((m) => {
        const rate =
          Number(m.unitCost) > 0
            ? Number(m.unitCost)
            : Number(m.rawMaterial.weightedAvgRate) > 0
              ? Number(m.rawMaterial.weightedAvgRate)
              : Number(m.rawMaterial.purchaseRate);
        const total = Number(m.totalCost) > 0 ? Number(m.totalCost) : Number((Number(m.totalConsumed) * rate).toFixed(2));
        return {
          id: m.id,
          rawMaterialId: m.rawMaterialId,
          name: m.rawMaterial.name,
          code: m.rawMaterial.code,
          isPackaging: m.isPackaging,
          totalConsumed: Number(m.totalConsumed),
          unit: m.unit,
          unitCost: rate,
          totalCost: total,
        };
      });

      if (rawMaterialCost === 0 && packagingCost === 0 && lineBreakdowns.length > 0) {
        rawMaterialCost = Number(
          lineBreakdowns
            .filter((l) => !l.isPackaging)
            .reduce((sum, l) => sum + l.totalCost, 0)
            .toFixed(2)
        );
        packagingCost = Number(
          lineBreakdowns
            .filter((l) => l.isPackaging)
            .reduce((sum, l) => sum + l.totalCost, 0)
            .toFixed(2)
        );
      }

      const totalProductionCost = Number(
        (rawMaterialCost + packagingCost + labourCost + gasPowerCost + otherOverheadCost).toFixed(2)
      );
      const goodOutput = Number(run.actualGoodOutput);
      const costPerUnit = goodOutput > 0 ? Number((totalProductionCost / goodOutput).toFixed(4)) : 0;
      const sellingPrice = Number(run.product.sellingPrice);
      const profitPerUnit = Number((sellingPrice - costPerUnit).toFixed(4));
      const marginPercentage =
        sellingPrice > 0 ? Number((((sellingPrice - costPerUnit) / sellingPrice) * 100).toFixed(2)) : 0;

      return {
        id: run.id,
        runNumber: run.runNumber,
        productionDate: run.productionDate,
        productId: run.productId,
        productName: run.product.name,
        productSku: run.product.sku,
        outputUnit: run.outputUnit,
        bomVersion: run.bom.version,
        actualGoodOutput: goodOutput,
        rawMaterialCost,
        packagingCost,
        labourCost,
        gasPowerCost,
        otherOverheadCost,
        totalProductionCost,
        costPerUnit,
        sellingPrice,
        profitPerUnit,
        marginPercentage,
        materials: lineBreakdowns,
      };
    });

    // Aggregate Product-wise Profitability
    const productMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        sku: string;
        unit: string;
        sellingPrice: number;
        runsCount: number;
        totalUnitsProduced: number;
        rawMaterialCost: number;
        packagingCost: number;
        labourCost: number;
        gasPowerCost: number;
        otherOverheadCost: number;
        totalProductionCost: number;
      }
    >();

    for (const r of runCostDetails) {
      const existing = productMap.get(r.productId) || {
        productId: r.productId,
        productName: r.productName,
        sku: r.productSku,
        unit: r.outputUnit,
        sellingPrice: r.sellingPrice,
        runsCount: 0,
        totalUnitsProduced: 0,
        rawMaterialCost: 0,
        packagingCost: 0,
        labourCost: 0,
        gasPowerCost: 0,
        otherOverheadCost: 0,
        totalProductionCost: 0,
      };

      existing.runsCount += 1;
      existing.totalUnitsProduced += r.actualGoodOutput;
      existing.rawMaterialCost += r.rawMaterialCost;
      existing.packagingCost += r.packagingCost;
      existing.labourCost += r.labourCost;
      existing.gasPowerCost += r.gasPowerCost;
      existing.otherOverheadCost += r.otherOverheadCost;
      existing.totalProductionCost += r.totalProductionCost;

      productMap.set(r.productId, existing);
    }

    const productProfitability = Array.from(productMap.values()).map((p) => {
      const avgCostPerUnit =
        p.totalUnitsProduced > 0 ? Number((p.totalProductionCost / p.totalUnitsProduced).toFixed(4)) : 0;
      const profitPerUnit = Number((p.sellingPrice - avgCostPerUnit).toFixed(4));
      const marginPercentage =
        p.sellingPrice > 0 ? Number((((p.sellingPrice - avgCostPerUnit) / p.sellingPrice) * 100).toFixed(2)) : 0;
      const totalRevenuePotential = Number((p.totalUnitsProduced * p.sellingPrice).toFixed(2));
      const totalEstimatedProfit = Number((totalRevenuePotential - p.totalProductionCost).toFixed(2));

      return {
        ...p,
        rawMaterialCost: Number(p.rawMaterialCost.toFixed(2)),
        packagingCost: Number(p.packagingCost.toFixed(2)),
        labourCost: Number(p.labourCost.toFixed(2)),
        gasPowerCost: Number(p.gasPowerCost.toFixed(2)),
        otherOverheadCost: Number(p.otherOverheadCost.toFixed(2)),
        totalProductionCost: Number(p.totalProductionCost.toFixed(2)),
        avgCostPerUnit,
        profitPerUnit,
        marginPercentage,
        totalRevenuePotential,
        totalEstimatedProfit,
      };
    });

    const totalProductionSpend = Number(
      runCostDetails.reduce((s, r) => s + r.totalProductionCost, 0).toFixed(2)
    );
    const totalEstimatedProfit = Number(
      productProfitability.reduce((s, p) => s + p.totalEstimatedProfit, 0).toFixed(2)
    );
    const avgMargin =
      productProfitability.length > 0
        ? Number(
            (
              productProfitability.reduce((s, p) => s + p.marginPercentage, 0) /
              productProfitability.length
            ).toFixed(2)
          )
        : 0;

    return {
      summary: {
        totalRunsAnalyzed: runCostDetails.length,
        totalProductionSpend,
        totalEstimatedProfit,
        averageMarginPercentage: avgMargin,
      },
      productProfitability,
      runCostDetails,
      rawMaterialValuations: rawMaterials.map((rm) => {
        const wAvg =
          Number(rm.weightedAvgRate) > 0 ? Number(rm.weightedAvgRate) : Number(rm.purchaseRate);
        return {
          id: rm.id,
          name: rm.name,
          code: rm.code,
          category: rm.category,
          unit: rm.unit,
          currentStock: Number(rm.currentStock),
          lastPurchaseRate: Number(rm.purchaseRate),
          weightedAvgRate: wAvg,
          stockValue: Number((Number(rm.currentStock) * wAvg).toFixed(2)),
        };
      }),
    };
  }
}
