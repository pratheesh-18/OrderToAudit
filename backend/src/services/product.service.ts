import { prisma } from '../config/db';
import { ProductInput } from '../validators/masterData.validator';

export class ProductService {
  static async listProducts(category?: string, search?: string, isActive?: boolean) {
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
        { sku: { contains: search, mode: 'insensitive' } },
        { hsnCode: { contains: search, mode: 'insensitive' } },
        { category: { contains: search, mode: 'insensitive' } },
      ];
    }

    return await prisma.product.findMany({
      where,
      include: {
        boms: {
          where: { isActive: true },
          select: { id: true, version: true, batchSize: true, batchUnit: true, expectedYield: true, yieldUnit: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  static async getProductById(id: string) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        boms: {
          orderBy: { version: 'desc' },
          include: {
            items: {
              include: { rawMaterial: true },
            },
          },
        },
      },
    });

    if (!product) {
      throw new Error(`Product with ID ${id} not found`);
    }

    return product;
  }

  static async createProduct(userId: string, input: ProductInput) {
    const existing = await prisma.product.findUnique({
      where: { sku: input.sku },
    });

    if (existing) {
      throw new Error(`Product with SKU code '${input.sku}' already exists.`);
    }

    const product = await prisma.product.create({
      data: {
        name: input.name,
        sku: input.sku,
        category: input.category,
        description: input.description,
        packSize: input.packSize,
        sellingPrice: input.sellingPrice,
        gstRate: input.gstRate,
        hsnCode: input.hsnCode,
        unit: input.unit,
        isActive: input.isActive ?? true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'PRODUCT_CREATED',
        entityType: 'PRODUCT',
        entityId: product.id,
        userId,
        metadata: { sku: product.sku, name: product.name, price: Number(product.sellingPrice) },
      },
    });

    return product;
  }

  static async updateProduct(userId: string, id: string, input: Partial<ProductInput>) {
    const target = await prisma.product.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Product not found');
    }

    if (input.sku && input.sku !== target.sku) {
      const existingSku = await prisma.product.findUnique({ where: { sku: input.sku } });
      if (existingSku) {
        throw new Error(`SKU '${input.sku}' is already assigned to another product.`);
      }
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        name: input.name,
        sku: input.sku,
        category: input.category,
        description: input.description,
        packSize: input.packSize,
        sellingPrice: input.sellingPrice,
        gstRate: input.gstRate,
        hsnCode: input.hsnCode,
        unit: input.unit,
        isActive: input.isActive,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'PRODUCT_UPDATED',
        entityType: 'PRODUCT',
        entityId: id,
        userId,
        metadata: input,
      },
    });

    return updated;
  }

  static async toggleProductStatus(userId: string, id: string, isActive: boolean) {
    const target = await prisma.product.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Product not found');
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { isActive },
    });

    await prisma.auditLog.create({
      data: {
        action: isActive ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED',
        entityType: 'PRODUCT',
        entityId: id,
        userId,
        metadata: { sku: target.sku, name: target.name, previousState: target.isActive, newState: isActive },
      },
    });

    return updated;
  }
}
