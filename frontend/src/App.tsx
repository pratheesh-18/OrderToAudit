import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { MainLayout } from './layouts/MainLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { SalesDashboard } from './pages/dashboards/SalesDashboard';
import { ProductionDashboard } from './pages/dashboards/ProductionDashboard';
import { AuditorDashboard } from './pages/dashboards/AuditorDashboard';
import { OwnerDashboard } from './pages/dashboards/OwnerDashboard';
import { UserManagementPage } from './pages/admin/UserManagementPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProductsPage } from './pages/master/ProductsPage';
import { CustomersPage } from './pages/master/CustomersPage';
import { SuppliersPage } from './pages/master/SuppliersPage';
import { RawMaterialsPage } from './pages/master/RawMaterialsPage';
import { BomPage } from './pages/master/BomPage';
import { InventorySummaryPage } from './pages/inventory/InventorySummaryPage';
import { InventoryLedgerPage } from './pages/inventory/InventoryLedgerPage';
import { PurchasesPage } from './pages/purchases/PurchasesPage';
import { ProductionRunPage } from './pages/production/ProductionRunPage';
import { ProductionListPage } from './pages/production/ProductionListPage';
import { SalesmanOrderPage } from './pages/sales/SalesmanOrderPage';
import { AdminOrdersPage } from './pages/orders/AdminOrdersPage';
import { InvoicesPage } from './pages/billing/InvoicesPage';
import { DispatchPage } from './pages/billing/DispatchPage';
import { PaymentsPage } from './pages/billing/PaymentsPage';
import { ProductCostingPage } from './pages/costing/ProductCostingPage';
import { AuditsPage } from './pages/AuditsPage';
import { QualityControlPage } from './pages/QualityControlPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';

const RootRedirector: React.FC = () => {
  const { user, isAuthenticated, isLoading, getRoleDefaultPath } = useAuth();

  if (isLoading) {
    return null;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getRoleDefaultPath(user.role)} replace />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Layout */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          {/* Root Redirection */}
          <Route path="/" element={<RootRedirector />} />
          <Route path="/dashboard" element={<RootRedirector />} />

          {/* Protected Main Application Shell */}
          <Route element={<MainLayout />}>
            {/* 1. Dedicated Role Dashboards */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sales/dashboard"
              element={
                <ProtectedRoute allowedRoles={['SALESMAN']}>
                  <SalesDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/production/dashboard"
              element={
                <ProtectedRoute allowedRoles={['PRODUCTION_SUPERVISOR']}>
                  <ProductionDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/auditor/dashboard"
              element={
                <ProtectedRoute allowedRoles={['AUDITOR']}>
                  <AuditorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/owner/dashboard"
              element={
                <ProtectedRoute allowedRoles={['OWNER']}>
                  <OwnerDashboard />
                </ProtectedRoute>
              }
            />

            {/* 2. Master Data Management Modules (Milestone 03) */}
            <Route
              path="/products"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'SALESMAN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER']}>
                  <ProductsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customers"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'SALESMAN', 'AUDITOR', 'OWNER']}>
                  <CustomersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/suppliers"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER']}>
                  <SuppliersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/raw-materials"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER']}>
                  <RawMaterialsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bom"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER']}>
                  <BomPage />
                </ProtectedRoute>
              }
            />

            {/* 3. Operational & Inventory Modules (Milestone 04) */}
            <Route
              path="/inventory/summary"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER', 'SALESMAN']}>
                  <InventorySummaryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/ledger"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER', 'SALESMAN']}>
                  <InventoryLedgerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchases"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER']}>
                  <PurchasesPage />
                </ProtectedRoute>
              }
            />

            {/* 4. Production & BOM Engine (Milestone 05) */}
            <Route
              path="/production/run"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'OWNER']}>
                  <ProductionRunPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/production/runs"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER', 'SALESMAN']}>
                  <ProductionListPage />
                </ProtectedRoute>
              }
            />

            {/* 5. Administration & Profile */}
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'OWNER']}>
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* 4. Operational Modules (Milestone 06: Sales Orders) */}
            <Route
              path="/sales/orders"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'SALESMAN', 'OWNER']}>
                  <SalesmanOrderPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER']}>
                  <AdminOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/invoices"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER', 'SALESMAN']}>
                  <InvoicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dispatches"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR', 'OWNER']}>
                  <DispatchPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payments"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER', 'SALESMAN']}>
                  <PaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/costing"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER', 'PRODUCTION_SUPERVISOR']}>
                  <ProductCostingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/audits"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER']}>
                  <AuditsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/quality-control"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'PRODUCTION_SUPERVISOR', 'AUDITOR']}>
                  <QualityControlPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'AUDITOR', 'OWNER', 'SALESMAN', 'PRODUCTION_SUPERVISOR']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'OWNER']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* 404 Catch-all */}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
