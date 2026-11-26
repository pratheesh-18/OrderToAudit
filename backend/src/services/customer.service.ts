import { prisma } from '../config/db';
import { CustomerInput } from '../validators/masterData.validator';

export class CustomerService {
  static async listCustomers(customerType?: string, state?: string, search?: string, isActive?: boolean) {
    const where: any = {};

    if (customerType && customerType !== 'ALL') {
      where.customerType = customerType;
    }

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
        { gstin: { contains: search, mode: 'insensitive' } },
        { state: { contains: search, mode: 'insensitive' } },
      ];
    }

    return await prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  static async getCustomerById(id: string) {
    const customer = await prisma.customer.findUnique({
      where: { id },
    });

    if (!customer) {
      throw new Error(`Customer with ID ${id} not found`);
    }

    return customer;
  }

  static async createCustomer(userId: string, input: CustomerInput) {
    const existing = await prisma.customer.findUnique({
      where: { code: input.code },
    });

    if (existing) {
      throw new Error(`Customer code '${input.code}' is already registered.`);
    }

    const customer = await prisma.customer.create({
      data: {
        name: input.name,
        code: input.code,
        customerType: input.customerType,
        phone: input.phone,
        email: input.email || null,
        address: input.address,
        state: input.state,
        stateCode: input.stateCode,
        gstin: input.gstin || null,
        placeOfSupply: input.placeOfSupply,
        isActive: input.isActive ?? true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'CUSTOMER_CREATED',
        entityType: 'CUSTOMER',
        entityId: customer.id,
        userId,
        metadata: { code: customer.code, name: customer.name, type: customer.customerType, state: customer.state },
      },
    });

    return customer;
  }

  static async updateCustomer(userId: string, id: string, input: Partial<CustomerInput>) {
    const target = await prisma.customer.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Customer not found');
    }

    if (input.code && input.code !== target.code) {
      const existingCode = await prisma.customer.findUnique({ where: { code: input.code } });
      if (existingCode) {
        throw new Error(`Customer code '${input.code}' is already registered to another client.`);
      }
    }

    const updated = await prisma.customer.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        customerType: input.customerType,
        phone: input.phone,
        email: input.email !== undefined ? input.email : target.email,
        address: input.address,
        state: input.state,
        stateCode: input.stateCode,
        gstin: input.gstin !== undefined ? input.gstin : target.gstin,
        placeOfSupply: input.placeOfSupply,
        isActive: input.isActive,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'CUSTOMER_UPDATED',
        entityType: 'CUSTOMER',
        entityId: id,
        userId,
        metadata: input,
      },
    });

    return updated;
  }

  static async toggleCustomerStatus(userId: string, id: string, isActive: boolean) {
    const target = await prisma.customer.findUnique({ where: { id } });
    if (!target) {
      throw new Error('Customer not found');
    }

    const updated = await prisma.customer.update({
      where: { id },
      data: { isActive },
    });

    await prisma.auditLog.create({
      data: {
        action: isActive ? 'CUSTOMER_ACTIVATED' : 'CUSTOMER_DEACTIVATED',
        entityType: 'CUSTOMER',
        entityId: id,
        userId,
        metadata: { code: target.code, name: target.name, newState: isActive },
      },
    });

    return updated;
  }
}
