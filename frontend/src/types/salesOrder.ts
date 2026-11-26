import { Customer, Product } from './masterData';

export type SalesOrderStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'INVOICED'
  | 'DISPATCHED'
  | 'CANCELLED';

export interface CustomerPricingProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  packSize: string;
  unit: string;
  gstRate: number;
  standardPrice: number;
  effectivePrice: number;
  isCustomPrice: boolean;
  currentStock: number;
}

export interface CustomerPricingResponse {
  customer: Customer;
  products: CustomerPricingProduct[];
}

export interface SalesOrderItem {
  id: string;
  salesOrderId: string;
  productId: string;
  product?: Product;
  quantity: number | string;
  unit: string;
  unitPrice: number | string;
  isCustomPrice: boolean;
  gstRate: number | string;
  taxAmount: number | string;
  lineTotal: number | string;
}

export interface SalesOrderStatusHistory {
  id: string;
  salesOrderId: string;
  fromStatus?: SalesOrderStatus | null;
  toStatus: SalesOrderStatus;
  changedById?: string | null;
  changedBy?: {
    id: string;
    name: string;
    role: string;
  } | null;
  reason?: string | null;
  changedAt: string;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  clientRequestId?: string | null;
  customerId: string;
  customer: Customer;
  salesmanId: string;
  salesman?: {
    id: string;
    name: string;
    email?: string;
    phone?: string | null;
    role: string;
  };
  orderDate: string;
  expectedDeliveryDate?: string | null;
  status: SalesOrderStatus;
  subtotal: number | string;
  taxTotal: number | string;
  totalAmount: number | string;
  notes?: string | null;
  rejectionReason?: string | null;
  approvedBy?: { id: string; name: string; role: string } | null;
  approvedAt?: string | null;
  dispatchedBy?: { id: string; name: string; role: string } | null;
  dispatchedAt?: string | null;
  isStockDeducted: boolean;
  items: SalesOrderItem[];
  statusHistory: SalesOrderStatusHistory[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateSalesOrderDTO {
  customerId: string;
  clientRequestId?: string;
  expectedDeliveryDate?: string;
  notes?: string;
  items: {
    productId: string;
    quantity: number;
  }[];
}

export type SalesOrderStats = Record<
  SalesOrderStatus,
  { count: number; totalAmount: number }
>;
