'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  History,
  Clock,
  Menu,
} from 'lucide-react';
import { cn } from '../../lib/utils';

interface MobileBottomNavProps {
  userRole: string;
  onOpenMenu: () => void;
  criticalStockCount?: number;
}

export function MobileBottomNav({
  userRole,
  onOpenMenu,
  criticalStockCount = 0,
}: MobileBottomNavProps) {
  const pathname = usePathname();

  const items =
    userRole === 'OWNER'
      ? [
          { name: 'Ringkasan', href: '/dashboard', icon: LayoutDashboard, exact: true },
          { name: 'Kasir', href: '/sales', icon: ShoppingBag, exact: true },
          {
            name: 'Produk',
            href: '/products',
            icon: Package,
            badge: criticalStockCount > 0 ? criticalStockCount : undefined,
          },
          { name: 'Riwayat', href: '/sales/history', icon: History },
        ]
      : [
          { name: 'Kasir', href: '/sales', icon: ShoppingBag, exact: true },
          { name: 'Riwayat', href: '/sales/history', icon: History },
          { name: 'Shift', href: '/shifts', icon: Clock },
          {
            name: 'Produk',
            href: '/products',
            icon: Package,
            badge: criticalStockCount > 0 ? criticalStockCount : undefined,
          },
        ];

  return (
    <nav
      aria-label="Navigasi cepat mobile"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-sm lg:hidden print-hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                isActive ? 'text-accent-text' : 'text-ink-muted hover:text-ink',
              )}
            >
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.badge !== undefined && (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full">{item.name}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onOpenMenu}
          className="flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-semibold text-ink-muted hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          aria-label="Buka semua menu navigasi"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  );
}
