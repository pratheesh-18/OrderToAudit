import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  FileCheck2,
  ClipboardCheck,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Users,
  Factory,
  Building,
  Package,
  Contact2,
  Truck,
  Layers,
  ScrollText,
  Receipt,
  Boxes,
  History,
  Play,
  CreditCard,
  FileSpreadsheet,
  Calculator,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useAuth } from '../hooks/useAuth';
import { UserRole } from '../types';
import { cn } from '../utils/cn';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavMenuItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  badgeVariant?: 'red' | 'neutral' | 'success';
  allowedRoles?: UserRole[];
  section?: 'main' | 'master' | 'operations' | 'system';
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggle,
  mobileOpen,
  onCloseMobile,
}) => {
  const { user } = useAuth();
  const currentRole = user?.role || 'ADMIN';

  const allNavItems: NavMenuItem[] = [
    // 1. Role Hubs
    {
      title: 'Admin Hub',
      href: '/admin/dashboard',
      icon: LayoutDashboard,
      allowedRoles: ['ADMIN'],
      section: 'main',
    },
    {
      title: 'Sales Hub',
      href: '/sales/dashboard',
      icon: ShoppingCart,
      allowedRoles: ['SALESMAN'],
      section: 'main',
    },
    {
      title: 'Production Floor',
      href: '/production/dashboard',
      icon: Factory,
      allowedRoles: ['PRODUCTION_SUPERVISOR'],
      section: 'main',
    },
    {
      title: 'Audit & Compliance',
      href: '/auditor/dashboard',
      icon: FileCheck2,
      allowedRoles: ['AUDITOR'],
      section: 'main',
    },
    {
      title: 'Executive Overview',
      href: '/owner/dashboard',
      icon: Building,
      allowedRoles: ['OWNER'],
      section: 'main',
    },

    // 2. Master Data Management (Milestone 03)
    {
      title: 'Products Master',
      href: '/products',
      icon: Package,
      allowedRoles: ['ADMIN', 'SALESMAN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER'],
      section: 'master',
    },
    {
      title: 'Customer Directory',
      href: '/customers',
      icon: Contact2,
      allowedRoles: ['ADMIN', 'SALESMAN', 'AUDITOR', 'OWNER'],
      section: 'master',
    },
    {
      title: 'Vendor Suppliers',
      href: '/suppliers',
      icon: Truck,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER'],
      section: 'master',
    },
    {
      title: 'Raw Materials',
      href: '/raw-materials',
      icon: Layers,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER'],
      section: 'master',
    },
    {
      title: 'BOM Recipes',
      href: '/bom',
      icon: ScrollText,
      badge: 'v2',
      badgeVariant: 'red',
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER'],
      section: 'master',
    },

    // 3. Operational Transactions & Workflows (Milestone 04: Purchase & Inventory)
    {
      title: 'Execute Production',
      href: '/production/run',
      icon: Play,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'OWNER'],
      section: 'operations',
    },
    {
      title: 'Production Batches',
      href: '/production/runs',
      icon: Factory,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER', 'SALESMAN'],
      section: 'operations',
    },
    {
      title: 'Purchases & Bills',
      href: '/purchases',
      icon: Receipt,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER'],
      section: 'operations',
    },
    {
      title: 'Stock Summary',
      href: '/inventory/summary',
      icon: Boxes,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER', 'SALESMAN'],
      section: 'operations',
    },
    {
      title: 'Stock Ledger',
      href: '/inventory/ledger',
      icon: History,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER', 'SALESMAN'],
      section: 'operations',
    },
    {
      title: 'Field Sales Entry',
      href: '/sales/orders',
      icon: ShoppingCart,
      allowedRoles: ['ADMIN', 'SALESMAN', 'OWNER'],
      section: 'operations',
    },
    {
      title: 'Sales Orders',
      href: '/orders',
      icon: ClipboardCheck,
      allowedRoles: ['ADMIN', 'AUDITOR', 'OWNER'],
      section: 'operations',
    },
    {
      title: 'GST Invoices',
      href: '/invoices',
      icon: FileSpreadsheet,
      allowedRoles: ['ADMIN', 'AUDITOR', 'OWNER', 'SALESMAN'],
      section: 'operations',
    },
    {
      title: 'Dispatches',
      href: '/dispatches',
      icon: Truck,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER'],
      section: 'operations',
    },
    {
      title: 'Payments',
      href: '/payments',
      icon: CreditCard,
      allowedRoles: ['ADMIN', 'AUDITOR', 'OWNER', 'SALESMAN'],
      section: 'operations',
    },
    {
      title: 'Product Costing',
      href: '/costing',
      icon: Calculator,
      allowedRoles: ['ADMIN', 'AUDITOR', 'OWNER', 'PRODUCTION_SUPERVISOR'],
      section: 'operations',
    },
    {
      title: 'Audit Ledger',
      href: '/audits',
      icon: FileCheck2,
      allowedRoles: ['ADMIN', 'AUDITOR', 'OWNER'],
      section: 'operations',
    },
    {
      title: 'Quality Control',
      href: '/quality-control',
      icon: ClipboardCheck,
      allowedRoles: ['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR'],
      section: 'operations',
    },
    {
      title: 'Reports & Analytics',
      href: '/reports',
      icon: BarChart3,
      allowedRoles: ['ADMIN', 'AUDITOR', 'OWNER', 'SALESMAN', 'PRODUCTION_SUPERVISOR'],
      section: 'operations',
    },

    // 4. Governance & Administration
    {
      title: 'User Management',
      href: '/admin/users',
      icon: Users,
      badge: 'RBAC',
      badgeVariant: 'red',
      allowedRoles: ['ADMIN', 'OWNER'],
      section: 'system',
    },
    {
      title: 'System Settings',
      href: '/settings',
      icon: Settings,
      allowedRoles: ['ADMIN', 'OWNER'],
      section: 'system',
    },
  ];

  const visibleNavItems = allNavItems.filter(
    (item) => !item.allowedRoles || item.allowedRoles.includes(currentRole)
  );

  const mainItems = visibleNavItems.filter((i) => i.section === 'main');
  const masterItems = visibleNavItems.filter((i) => i.section === 'master');
  const operationalItems = visibleNavItems.filter((i) => i.section === 'operations');
  const systemItems = visibleNavItems.filter((i) => i.section === 'system');

  const renderNavGroup = (items: NavMenuItem[], sectionTitle?: string) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1 mb-3">
        {sectionTitle && !collapsed && (
          <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {sectionTitle}
          </div>
        )}
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.href}
              to={item.href}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150',
                  isActive
                    ? 'bg-brand-50 text-brand-700 font-semibold shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  collapsed && 'justify-center px-2'
                )
              }
              title={collapsed ? item.title : undefined}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1 bottom-1 w-1 rounded-r-md bg-brand-600" />
                  )}

                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0 transition-colors',
                      isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'
                    )}
                  />

                  {!collapsed && (
                    <div className="flex items-center justify-between flex-1 truncate">
                      <span className="truncate">{item.title}</span>
                      {item.badge && (
                        <span
                          className={cn(
                            'text-[10px] font-semibold px-1.5 py-0.2 rounded-full',
                            item.badgeVariant === 'red'
                              ? 'bg-brand-100 text-brand-700'
                              : 'bg-slate-100 text-slate-600'
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col bg-white border-r border-slate-200 transition-all duration-300 ease-in-out',
          collapsed ? 'w-20' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-100">
          <Logo collapsed={collapsed} />
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {renderNavGroup(mainItems)}
          {renderNavGroup(masterItems, 'Master Data')}
          {renderNavGroup(operationalItems, 'Workflows & Operations')}
          {renderNavGroup(systemItems, 'Administration')}
        </div>

        {/* Audit Compliance Notice Card */}
        {!collapsed && (
          <div className="p-3 mx-3 mb-2 rounded-xl bg-gradient-to-br from-brand-50 to-red-50/30 border border-brand-100">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-brand-900">PostgreSQL Synced</p>
                <p className="text-slate-500 mt-0.5 text-[11px]">
                  User: <strong className="text-slate-800">{user?.name}</strong> ({currentRole})
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Collapse toggle footer */}
        <div className="p-3 border-t border-slate-100 hidden lg:flex items-center justify-between">
          {!collapsed && (
            <span className="text-xs text-slate-400 font-medium">Milestone 03 Master Data</span>
          )}
          <button
            onClick={onToggle}
            className={cn(
              'p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors',
              collapsed && 'w-full flex justify-center'
            )}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar collapse"
          >
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>
      </aside>
    </>
  );
};
