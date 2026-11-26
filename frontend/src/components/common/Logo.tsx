import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { cn } from '../../utils/cn';

interface LogoProps {
  collapsed?: boolean;
  className?: string;
  variant?: 'light' | 'dark';
}

export const Logo: React.FC<LogoProps> = ({
  collapsed = false,
  className,
  variant = 'dark',
}) => {
  return (
    <div className={cn('flex items-center gap-3 select-none', className)}>
      <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-700 via-brand-600 to-red-500 text-white shadow-brand/40 shadow-md shrink-0">
        <ShieldCheck className="w-6 h-6 stroke-[2.2]" />
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-white border-2 border-brand-600"></span>
        </span>
      </div>

      {!collapsed && (
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                'font-extrabold tracking-tight text-base uppercase leading-none',
                variant === 'light' ? 'text-white' : 'text-slate-900'
              )}
            >
              Order<span className="text-brand-600">Audit</span>
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-brand-50 text-brand-700 border border-brand-200">
              PRO
            </span>
          </div>
          <span
            className={cn(
              'text-[10px] font-medium tracking-wide leading-none mt-1',
              variant === 'light' ? 'text-slate-300' : 'text-slate-500'
            )}
          >
            Management & Compliance System
          </span>
        </div>
      )}
    </div>
  );
};
