import { prisma } from '../config/db';
import { SupplierInput } from '../validators/masterData.validator';

export class SupplierService {
  static async listSuppliers(state?: string, search?: string, isActive?: boolean) {
    const where: any = {};

    if (state && state !== 'ALL') {
      where.state = state;
    }

    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { contactPerson: { contains: search, mode: 'insensitive' } },
        { gstin: { contains: search, mode: 'insensitive' } },
        { state: { contains: search, mode: 'insensitive' } },
      ];
    }

    return await prisma.supplier.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  static async getSupplierById(id: string) {
    const supplier = await prisma.supplier.findUnique({
      where: { id },
    });

    if (!supplier) {
      throw new Error(`Supplier with ID ${id} not found`);
    }

    return supplier;
  }

  static async createSupplier(userId: string, input: SupplierInput) {
    const existing = await prisma.supplier.findUnique({
      where: { code: input.code },
    });

    if (existing) {
      throw new Error(`Supplier code '${input.code}' is already registered.`);
    }

    const supplier = await prisma.supplier.create({
      data: {
        name: input.name,
        code: input.code,
        contactPerson: input.contactPerson || null,
        phone: input.phone,
        email: input.email || null,
        address: input.address,
        gstin: input.gstin || null,
        state: input.state,
        isActive: input.isActive ?? true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'SUPPLIER_CREATED',
        entityType: 'SUPPLIER',
        entityId: supplier.id,
        userId,
        metadata: { code: supplier.code, name: supplier.name, state: supplier.state },
      },
    });

    return supplier;
  }

  static async updateSupplier(userId: string, id: string, input: Partial<SupplierInput>) {
    const target = await prisma.supplier.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Supplier not found');
    }

    if (input.code && input.code !== target.code) {
      const existingCode = await prisma.supplier.findUnique({ where: { code: input.code } });
      if (existingCode) {
        throw new Error(`Supplier code '${input.code}' is already registered to another supplier.`);
      }
    }

    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        contactPerson: input.contactPerson !== undefined ? input.contactPerson : target.contactPerson,
        phone: input.phone,
        email: input.email !== undefined ? input.email : target.email,
        address: input.address,
        gstin: input.gstin !== undefined ? input.gstin : target.gstin,
        state: input.state,
        isActive: input.isActive,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'SUPPLIER_UPDATED',
        entityType: 'SUPPLIER',
        entityId: id,
        userId,
        metadata: input,
      },
    });

    return updated;
  }

  static async toggleSupplierStatus(userId: string, id: string, isActive: boolean) {
    const target = await prisma.supplier.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Supplier not found');
    }

    const updated = await prisma.supplier.update({
      where: { id },
      data: { isActive },
    });

    await prisma.auditLog.create({
      data: {
        action: isActive ? 'SUPPLIER_ACTIVATED' : 'SUPPLIER_DEACTIVATED',
        entityType: 'SUPPLIER',
        entityId: id,
        userId,
        metadata: { code: target.code, name: target.name, newState: isActive },
      },
    });

    return updated;
  }
}
