import { Request, Response } from 'express';
import { CustomerService } from '../services/customer.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class CustomerController {
  static async list(req: Request, res: Response) {
    try {
      const { customerType, state, search, isActive } = req.query;
      const activeFilter = isActive !== undefined ? isActive === 'true' : undefined;
      const customers = await CustomerService.listCustomers(
        customerType as string | undefined,
        state as string | undefined,
        search as string | undefined,
        activeFilter
      );
      return sendSuccess(res, customers, 'Customers retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve customers', 500);
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const customer = await CustomerService.getCustomerById(req.params.id);
      return sendSuccess(res, customer, 'Customer retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Customer not found', 404);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const customer = await CustomerService.createCustomer(userId, req.body);
      return sendSuccess(res, customer, 'Customer created successfully', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to create customer', 400);
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const updated = await CustomerService.updateCustomer(userId, req.params.id, req.body);
      return sendSuccess(res, updated, 'Customer updated successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to update customer', 400);
    }
  }

  static async toggleStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return sendError(res, 'isActive boolean field is required', 400);
      }
      const updated = await CustomerService.toggleCustomerStatus(userId, req.params.id, isActive);
      return sendSuccess(res, updated, `Customer ${isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to toggle customer status', 400);
    }
  }
}
