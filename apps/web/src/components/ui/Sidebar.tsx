'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingBag,
  History,
  Clock,
  Wallet,
  Package,
  Users,
  Brain,
  Settings,
  LogOut,
  Store,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { logoutAction } from '../../app/actions/auth';
import { BrandLogo } from './BrandLogo';
import { Drawer } from './Drawer';

export interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  companyName?: string;
  businessType?: string;
  userName?: string;
  userRole?: string;
  criticalStockCount?: number;
}

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
  exact?: boolean;
  badge?: string;
  badgeAlert?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

export function Sidebar({
  isOpen = false,
  onClose,
  companyName = 'UMKM Indonesia',
  businessType = 'Retail',
  userName = 'Pemilik Toko',
  userRole = 'OWNER',
  criticalStockCount = 0,
}: SidebarProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);

  const groups: NavGroup[] = [
    {
      label: 'Operasional',
      items: [
        { name: 'Ringkasan', href: '/dashboard', icon: LayoutDashboard, ownerOnly: true, exact: true },
        { name: 'Kasir POS', href: '/sales', icon: ShoppingBag, exact: true },
        { name: 'Riwayat Transaksi', href: '/sales/history', icon: History },
        { name: 'Shift Kasir', href: '/shifts', icon: Clock },
        { name: 'Pengeluaran', href: '/expenses', icon: Wallet },
      ],
    },
    {
      label: 'Inventaris & Pelanggan',
      items: [
        {
          name: 'Produk & Stok',
          href: '/products',
          icon: Package,
          badge: criticalStockCount > 0 ? String(criticalStockCount) : undefined,
          badgeAlert: criticalStockCount > 0,
        },
        { name: 'Pelanggan & Kasbon', href: '/customers', icon: Users },
      ],
    },
    {
      label: 'Analisis & Sistem',
      items: [
        { name: 'Ringkasan AI', href: '/insights', icon: Brain, ownerOnly: true },
        { name: 'Pengaturan', href: '/settings', icon: Settings },
      ],
    },
  ];

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.ownerOnly || userRole === 'OWNER'),
    }))
    .filter((group) => group.items.length > 0);

  const homeHref = userRole === 'OWNER' ? '/dashboard' : '/sales';

  const initials =
    userName
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'UM';

  const renderNavContent = (isCompact: boolean, closeAfterClick: boolean) => (
    <div className="flex h-full flex-col">
      {!isCompact && (
        <div className="mx-3 mt-3 rounded-xl border border-line bg-elevated p-3 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-accent-text">
            <Store className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-ink truncate">{companyName}</p>
            <p className="text-[11px] font-medium text-ink-muted truncate">{businessType}</p>
          </div>
        </div>
      )}

      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeAfterClick ? onClose : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  title={isCompact ? item.name : undefined}
                  className={cn(
                    'flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isCompact && 'justify-center px-2',
                    isActive
                      ? 'bg-[var(--accent-soft)] text-accent-text font-semibold'
                      : 'text-ink-secondary hover:bg-elevated hover:text-ink',
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!isCompact && <span className="truncate">{item.name}</span>}
                  </span>

                  {!isCompact && item.badge && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums border',
                        item.badgeAlert
                          ? 'bg-[var(--status-danger-soft)] text-danger border-[var(--status-danger-border)]'
                          : 'bg-elevated text-ink-secondary border-line',
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3 space-y-2.5">
        {!isCompact && (
          <div className="rounded-xl border border-line bg-elevated p-2.5 flex items-center gap-3">
            <div
              title={userName}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-xs font-extrabold text-accent-fg"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-ink truncate">{userName}</p>
              <p className="text-[11px] font-medium text-ink-muted">
                {userRole === 'OWNER' ? 'Pemilik Toko' : 'Kasir / Staf'}
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => logoutAction()}
          title={isCompact ? 'Keluar Sesi' : undefined}
          className={cn(
            'flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-[var(--status-danger-soft)] hover:text-danger transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!isCompact && <span>Keluar Sesi</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden lg:flex shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 print-hidden',
          collapsed ? 'w-[76px]' : 'w-64',
        )}
      >
        <div
          className={cn(
            'flex h-16 shrink-0 items-center border-b border-line px-3',
            collapsed ? 'justify-center' : 'justify-between px-4',
          )}
        >
          {!collapsed && (
            <Link
              href={homeHref}
              className="rounded-xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandLogo size="sm" badgeText="UMKM" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-elevated hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex-1 min-h-0">{renderNavContent(collapsed, false)}</div>
      </aside>

      <Drawer
        isOpen={isOpen}
        onClose={() => onClose?.()}
        side="left"
        title={<BrandLogo size="sm" badgeText="UMKM" />}
        className="lg:hidden p-0 [&>div:last-child]:p-0"
      >
        {renderNavContent(false, true)}
      </Drawer>
    </>
  );
}
