import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { BreadcrumbItem } from '../../types';
import { cn } from '../../utils/cn';

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({ items, className }) => {
  return (
    <nav className={cn('flex items-center space-x-1.5 text-xs text-slate-500', className)} aria-label="Breadcrumb">
      <Link
        to="/dashboard"
        className="flex items-center hover:text-brand-600 transition-colors p-1 rounded hover:bg-slate-100"
        title="Dashboard Home"
      >
        <Home className="w-3.5 h-3.5" />
      </Link>

      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <React.Fragment key={index}>
            <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
            {isLast || !item.href ? (
              <span className="font-semibold text-slate-800 px-1">{item.label}</span>
            ) : (
              <Link
                to={item.href}
                className="hover:text-brand-600 transition-colors px-1 py-0.5 rounded hover:bg-slate-100"
              >
                {item.label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
