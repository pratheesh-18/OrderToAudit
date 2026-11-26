import React from 'react';
import { Navigate, useLocation, Link, Outlet } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { UserRole } from '../../types';
import { Button } from '../ui/Button';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const { user, isAuthenticated, isLoading, getRoleDefaultPath } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Loader2 className="w-8 h-8 text-brand-600 animate-spin" />
        <p className="text-sm font-medium text-slate-500">Verifying security credentials...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center text-center p-6 max-w-lg mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-red-100 text-brand-700 flex items-center justify-center mb-5 shadow-sm border border-red-200">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold uppercase tracking-wider text-brand-600 mb-1">
          Access Restricted (403)
        </span>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Insufficient Role Permissions</h2>
        <p className="text-sm text-slate-600 mb-4 leading-relaxed">
          Your account is registered as <strong className="text-slate-900 uppercase font-semibold">{user.role}</strong>.
          This page requires one of the following roles:
        </p>
        <div className="flex flex-wrap justify-center gap-2 mb-6">
          {allowedRoles.map((r) => (
            <span
              key={r}
              className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200"
            >
              {r}
            </span>
          ))}
        </div>
        <Link to={getRoleDefaultPath(user.role)}>
          <Button variant="primary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Return to {user.role.replace('_', ' ')} Dashboard
          </Button>
        </Link>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};
