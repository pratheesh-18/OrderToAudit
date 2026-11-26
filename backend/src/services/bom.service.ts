import { prisma } from '../config/db';
import { BomInput } from '../validators/masterData.validator';

export class BomService {
  static async listBoms(productId?: string, activeOnly: boolean = false) {
    const where: any = {};
    if (productId) {
      where.productId = productId;
    }
    if (activeOnly) {
      where.isActive = true;
    }

    return await prisma.bom.findMany({
      where,
      include: {
        product: {
          select: { id: true, name: true, sku: true, packSize: true, unit: true, category: true },
        },
        items: {
          include: {
            rawMaterial: {
              select: { id: true, name: true, code: true, category: true, unit: true, purchaseRate: true },
            },
          },
        },
      },
      orderBy: [{ productId: 'asc' }, { version: 'desc' }],
    });
  }

  static async getBomById(id: string) {
    const bom = await prisma.bom.findUnique({
      where: { id },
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
      throw new Error(`BOM recipe with ID ${id} not found`);
    }

    return bom;
  }

  static async getActiveBomForProduct(productId: string) {
    return await prisma.bom.findFirst({
      where: { productId, isActive: true },
      include: {
        product: true,
        items: {
          include: {
            rawMaterial: true,
          },
        },
      },
    });
  }

  /**
   * Creates a new BOM recipe or a new version if one already exists for the product.
   * Atomically marks prior versions inactive and registers the revision.
   */
  static async createOrReviseBom(userId: string, input: BomInput) {
    // Verify product exists
    const product = await prisma.product.findUnique({
      where: { id: input.productId },
    });

    if (!product) {
      throw new Error('Product not found for recipe');
    }

    // Verify all raw materials exist
    for (const item of input.items) {
      const rm = await prisma.rawMaterial.findUnique({
        where: { id: item.rawMaterialId },
      });
      if (!rm) {
        throw new Error(`Raw material with ID ${item.rawMaterialId} does not exist.`);
      }
    }

    // Transactional creation with version management
    const result = await prisma.$transaction(async (tx) => {
      // Find latest version number for this product
      const latestBom = await tx.bom.findFirst({
        where: { productId: input.productId },
        orderBy: { version: 'desc' },
      });

      const nextVersion = latestBom ? latestBom.version + 1 : 1;

      // Mark any currently active BOM for this product as inactive
      if (latestBom) {
        await tx.bom.updateMany({
          where: { productId: input.productId, isActive: true },
          data: { isActive: false },
        });
      }

      // Create new version
      const newBom = await tx.bom.create({
        data: {
          productId: input.productId,
          version: nextVersion,
          isActive: true,
          batchSize: input.batchSize,
          batchUnit: input.batchUnit,
          expectedYield: input.expectedYield,
          yieldUnit: input.yieldUnit,
          packagingNotes: input.packagingNotes || null,
          notes: input.notes || null,
          items: {
            create: input.items.map((item) => ({
              rawMaterialId: item.rawMaterialId,
              quantity: item.quantity,
              unit: item.unit,
              isPackaging: item.isPackaging,
              scrapPercentage: item.scrapPercentage,
            })),
          },
        },
        include: {
          product: true,
          items: {
            include: { rawMaterial: true },
          },
        },
      });

      // Record immutable audit event
      await tx.auditLog.create({
        data: {
          action: nextVersion === 1 ? 'BOM_CREATED' : 'BOM_REVISED_VERSION',
          entityType: 'BOM',
          entityId: newBom.id,
          userId,
          metadata: {
            productId: product.id,
            productSku: product.sku,
            version: nextVersion,
            batchSize: Number(newBom.batchSize),
            itemsCount: input.items.length,
          },
        },
      });

      return newBom;
    });

    return result;
  }

  static async toggleBomStatus(userId: string, bomId: string, isActive: boolean) {
    const target = await prisma.bom.findUnique({
      where: { id: bomId },
      include: { product: true },
    });

    if (!target) {
      throw new Error('BOM not found');
    }

    if (isActive) {
      // Deactivate other versions of the same product
      await prisma.bom.updateMany({
        where: { productId: target.productId, id: { not: bomId } },
        data: { isActive: false },
      });
    }

    const updated = await prisma.bom.update({
      where: { id: bomId },
      data: { isActive },
      include: { product: true, items: { include: { rawMaterial: true } } },
    });

    await prisma.auditLog.create({
      data: {
        action: isActive ? 'BOM_ACTIVATED' : 'BOM_DEACTIVATED',
        entityType: 'BOM',
        entityId: bomId,
        userId,
        metadata: { productSku: target.product.sku, version: target.version, newState: isActive },
      },
    });

    return updated;
  }
}
