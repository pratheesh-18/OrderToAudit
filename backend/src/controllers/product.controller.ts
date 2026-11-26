import { Request, Response } from 'express';
import { ProductService } from '../services/product.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

export class ProductController {
  static async list(req: Request, res: Response) {
    try {
      const { category, search, isActive } = req.query;
      const activeFilter = isActive !== undefined ? isActive === 'true' : undefined;
      const products = await ProductService.listProducts(
        category as string | undefined,
        search as string | undefined,
        activeFilter
      );
      return sendSuccess(res, products, 'Products retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to retrieve products', 500);
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const product = await ProductService.getProductById(req.params.id);
      return sendSuccess(res, product, 'Product retrieved successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Product not found', 404);
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const product = await ProductService.createProduct(userId, req.body);
      return sendSuccess(res, product, 'Product created successfully', 201);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to create product', 400);
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const updated = await ProductService.updateProduct(userId, req.params.id, req.body);
      return sendSuccess(res, updated, 'Product updated successfully');
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to update product', 400);
    }
  }

  static async toggleStatus(req: Request, res: Response) {
    try {
      const userId = req.user?.id || 'system';
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return sendError(res, 'isActive boolean field is required', 400);
      }
      const updated = await ProductService.toggleProductStatus(userId, req.params.id, isActive);
      return sendSuccess(res, updated, `Product ${isActive ? 'activated' : 'deactivated'} successfully`);
    } catch (error: any) {
      return sendError(res, error.message || 'Failed to toggle product status', 400);
    }
  }
}
