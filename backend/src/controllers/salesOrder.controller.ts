import { Request, Response } from 'express';
import { Role } from '@prisma/client';
import { SalesOrderService } from '../services/salesOrder.service';
import {
  createSalesOrderSchema,
  updateSalesOrderSchema,
  rejectSalesOrderSchema,
  setCustomerPriceSchema,
  salesOrderFilterSchema,
} from '../validators/salesOrder.validator';

export class SalesOrderController {
  static async getCustomerPricing(req: Request, res: Response): Promise<void> {
    try {
      const { customerId } = req.params;
      const pricing = await SalesOrderService.getCustomerPricing(customerId);
      res.json({ success: true, data: pricing });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Failed to resolve customer pricing.',
      });
    }
  }

  static async setCustomerPrice(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const validated = setCustomerPriceSchema.parse(req.body);
      const record = await SalesOrderService.setCustomerPrice(userId, validated);
      res.status(201).json({
        success: true,
        message: 'Customer-specific price updated.',
        data: record,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to save customer price.',
      });
    }
  }

  static async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const validated = createSalesOrderSchema.parse(req.body);
      const result = await SalesOrderService.createSalesOrder(userId, validated);

      if (result.isDuplicate) {
        res.status(200).json({
          success: true,
          isDuplicate: true,
          message: `Order ${result.order.orderNumber} was already submitted.`,
          data: result.order,
        });
        return;
      }

      res.status(201).json({
        success: true,
        isDuplicate: false,
        message: `Sales order ${result.order.orderNumber} created successfully.`,
        data: result.order,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to create sales order.',
      });
    }
  }

  static async list(req: Request, res: Response): Promise<void> {
    try {
      const filters = salesOrderFilterSchema.parse(req.query);
      // Scope salesmen to their own orders if requested or by default
      if (req.user?.role === Role.SALESMAN && !filters.salesmanId) {
        filters.salesmanId = req.user.id;
      }
      const result = await SalesOrderService.listSalesOrders(filters);
      res.json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to fetch sales orders.',
      });
    }
  }

  static async getStats(req: Request, res: Response): Promise<void> {
    try {
      const salesmanId = req.user?.role === Role.SALESMAN ? req.user.id : undefined;
      const stats = await SalesOrderService.getOrderStats(salesmanId);
      res.json({ success: true, data: stats });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to fetch order stats.',
      });
    }
  }

  static async getById(req: Request, res: Response): Promise<void> {
    try {
      const order = await SalesOrderService.getSalesOrderById(req.params.id);
      if (req.user?.role === Role.SALESMAN && order.salesmanId !== req.user.id) {
        res.status(403).json({
          success: false,
          message: 'Access denied: Salesmen can only view their own orders.',
        });
        return;
      }
      res.json({ success: true, data: order });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Sales order not found.',
      });
    }
  }

  static async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const validated = updateSalesOrderSchema.parse(req.body);
      const updated = await SalesOrderService.updateSalesOrder(userId, req.params.id, validated);
      res.json({
        success: true,
        message: `Order ${updated.orderNumber} updated successfully.`,
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to update order.',
      });
    }
  }

  static async approve(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const approved = await SalesOrderService.approveSalesOrder(userId, req.params.id);
      res.json({
        success: true,
        message: `Order ${approved.orderNumber} approved after stock verification.`,
        data: approved,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to approve sales order.',
      });
    }
  }

  static async reject(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const validated = rejectSalesOrderSchema.parse(req.body);
      const rejected = await SalesOrderService.rejectSalesOrder(userId, req.params.id, validated.reason);
      res.json({
        success: true,
        message: `Order ${rejected.orderNumber} rejected.`,
        data: rejected,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.errors ? error.errors[0]?.message : error.message || 'Failed to reject sales order.',
      });
    }
  }

  static async dispatch(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user!.id;
      const dispatched = await SalesOrderService.dispatchSalesOrder(userId, req.params.id);
      res.json({
        success: true,
        message: `Order ${dispatched.orderNumber} dispatched and finished goods stock deducted.`,
        data: dispatched,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to dispatch sales order.',
      });
    }
  }
}
