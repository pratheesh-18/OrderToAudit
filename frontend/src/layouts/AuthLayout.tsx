import React from 'react';
import { Outlet } from 'react-router-dom';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Logo } from '../components/common/Logo';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left Brand Showcase Banner */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-brand-900 via-brand-700 to-red-600 p-12 flex-col justify-between text-white relative overflow-hidden">
        {/* Background decorative circles */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/5 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-white/10 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <Logo variant="light" />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold tracking-wide uppercase border border-white/20">
            <ShieldCheck className="w-4 h-4 text-red-200" />
            <span>End-to-End Traceability</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight leading-tight">
            Precision Order Auditing & Quality Verification.
          </h1>
          <p className="text-red-100 text-sm leading-relaxed">
            Ensure complete compliance, eliminate discrepancies, and streamline audit workflows from initial order placement through final verification.
          </p>

          <div className="space-y-3 pt-4">
            <div className="flex items-center gap-3 text-sm text-red-100">
              <CheckCircle2 className="w-5 h-5 text-red-300 shrink-0" />
              <span>Automated audit trail logging with PostgreSQL</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-red-100">
              <CheckCircle2 className="w-5 h-5 text-red-300 shrink-0" />
              <span>Full compliance inspection scorecards</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-red-100">
              <CheckCircle2 className="w-5 h-5 text-red-300 shrink-0" />
              <span>Role-based access control & executive reporting</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-red-200/80">
          © {new Date().getFullYear()} Order-to-Audit Management System. All rights reserved.
        </div>
      </div>

      {/* Right Form Area */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 flex justify-center">
            <Logo />
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
};
