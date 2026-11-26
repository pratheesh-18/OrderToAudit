import { prisma } from '../config/db';
import { RawMaterialInput } from '../validators/masterData.validator';

export class RawMaterialService {
  static async listRawMaterials(category?: string, lowStockOnly?: boolean, search?: string, isActive?: boolean) {
    const where: any = {};

    if (category && category !== 'ALL') {
      where.category = category;
    }

    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ];
    }

    const materials = await prisma.rawMaterial.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    if (lowStockOnly) {
      return materials.filter(m => Number(m.currentStock) <= Number(m.reorderLevel));
    }

    return materials;
  }

  static async getRawMaterialById(id: string) {
    const material = await prisma.rawMaterial.findUnique({
      where: { id },
    });

    if (!material) {
      throw new Error(`Raw material with ID ${id} not found`);
    }

    return material;
  }

  static async createRawMaterial(userId: string, input: RawMaterialInput) {
    const existing = await prisma.rawMaterial.findUnique({
      where: { code: input.code },
    });

    if (existing) {
      throw new Error(`Raw material code '${input.code}' already exists.`);
    }

    const material = await prisma.rawMaterial.create({
      data: {
        name: input.name,
        code: input.code,
        category: input.category,
        unit: input.unit,
        purchaseRate: input.purchaseRate,
        reorderLevel: input.reorderLevel,
        currentStock: input.currentStock ?? 0,
        isActive: input.isActive ?? true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'RAW_MATERIAL_CREATED',
        entityType: 'RAW_MATERIAL',
        entityId: material.id,
        userId,
        metadata: { code: material.code, name: material.name, category: material.category, unit: material.unit },
      },
    });

    return material;
  }

  static async updateRawMaterial(userId: string, id: string, input: Partial<RawMaterialInput>) {
    const target = await prisma.rawMaterial.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Raw material not found');
    }

    if (input.code && input.code !== target.code) {
      const existingCode = await prisma.rawMaterial.findUnique({ where: { code: input.code } });
      if (existingCode) {
        throw new Error(`Material code '${input.code}' is already assigned to another material.`);
      }
    }

    const updated = await prisma.rawMaterial.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        category: input.category,
        unit: input.unit,
        purchaseRate: input.purchaseRate,
        reorderLevel: input.reorderLevel,
        currentStock: input.currentStock !== undefined ? input.currentStock : target.currentStock,
        isActive: input.isActive,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'RAW_MATERIAL_UPDATED',
        entityType: 'RAW_MATERIAL',
        entityId: id,
        userId,
        metadata: input,
      },
    });

    return updated;
  }

  static async toggleRawMaterialStatus(userId: string, id: string, isActive: boolean) {
    const target = await prisma.rawMaterial.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Raw material not found');
    }

    const updated = await prisma.rawMaterial.update({
      where: { id },
      data: { isActive },
    });

    await prisma.auditLog.create({
      data: {
        action: isActive ? 'RAW_MATERIAL_ACTIVATED' : 'RAW_MATERIAL_DEACTIVATED',
        entityType: 'RAW_MATERIAL',
        entityId: id,
        userId,
        metadata: { code: target.code, name: target.name, newState: isActive },
      },
    });

    return updated;
  }
}
