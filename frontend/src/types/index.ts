// System and Navigation Types
export type UserRole =
  | 'ADMIN'
  | 'SALESMAN'
  | 'PRODUCTION_SUPERVISOR'
  | 'AUDITOR'
  | 'OWNER';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  department?: string | null;
  phone?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateUserData {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  department?: string;
  phone?: string;
}

export interface UpdateUserData {
  name?: string;
  role?: UserRole;
  department?: string;
  phone?: string;
  isActive?: boolean;
}

export interface UpdateProfileData {
  name: string;
  department?: string;
  phone?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface SystemHealthData {
  status: 'healthy' | 'degraded' | 'offline';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  environment: string;
  system: {
    platform: string;
    arch: string;
    nodeVersion: string;
    freeMemMB: number;
    totalMemMB: number;
  };
  process: {
    rssMB: number;
    heapUsedMB: number;
    heapTotalMB: number;
  };
  database: {
    connected: boolean;
    latencyMs?: number;
    error?: string;
  };
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface NavigationItem {
  title: string;
  href: string;
  icon: string;
  badge?: string | number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'info' | 'warning' | 'audit' | 'success';
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  supplier: string;
  itemsCount: number;
  totalAmount: number;
  status: 'Pending' | 'Processing' | 'Audited' | 'Flagged' | 'Completed';
  createdAt: string;
}

export interface AuditSummary {
  id: string;
  auditNumber: string;
  orderNumber: string;
  auditorName: string;
  status: 'Passed' | 'Action Required' | 'In Progress' | 'Escalated';
  complianceScore: number;
  lastUpdated: string;
}
