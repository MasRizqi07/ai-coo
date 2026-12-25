'use client';

import * as React from 'react';
import Link from 'next/link';
import { Sidebar } from '../../components/ui/Sidebar';
import { MobileBottomNav } from '../../components/ui/MobileBottomNav';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { Menu, Zap, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { UserProfile } from '@ai-coo/shared-types';
import { OnboardingWizard } from '../../components/onboarding-wizard';
import { buttonVariants } from '../../components/ui/Button';

interface DashboardShellProps {
  children: React.ReactNode;
  userProfile: UserProfile | null;
  criticalStockCount?: number;
}

const BUSINESS_TYPE_LABELS: Record<string, string> = {
  WARKOP: 'Warkop & Kuliner',
  TOKO_BANGUNAN: 'Toko Bangunan',
  LAUNDRY: 'Jasa Laundry',
  BENGKEL: 'Bengkel',
  RETAIL: 'Retail & Toko',
  DISTRIBUTOR: 'Distributor',
  OTHER: 'UMKM',
};

export function DashboardShell({
  children,
  userProfile,
  criticalStockCount = 0,
}: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [isOffline, setIsOffline] = React.useState(false);
   const [isOnboardingOpen, setIsOnboardingOpen] = React.useState(() => {
    return Boolean(
      userProfile?.role === 'OWNER' && !userProfile?.company?.onboardingCompletedAt,
    );
  });

  React.useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    if (typeof window !== 'undefined') {
      setIsOffline(!navigator.onLine);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const companyName = userProfile?.company?.name || 'UMKM Indonesia';
  const businessType = userProfile?.company?.businessType || 'RETAIL';
  const businessLabel = BUSINESS_TYPE_LABELS[businessType] || businessType;
  const userName = userProfile?.name || 'Pengguna';
  const userRole = userProfile?.role || 'OWNER';

  const initials =
    userName
      .split(' ')
      .filter(Boolean)
      .map((w: string) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'UM';

  return (
    <div className="flex h-dvh bg-canvas text-ink overflow-hidden">
      <Sidebar
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        companyName={companyName}
        businessType={businessLabel}
        userName={userName}
        userRole={userRole}
        criticalStockCount={criticalStockCount}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {isOffline && (
          <div
            role="status"
            className="bg-danger text-white px-4 py-2 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 z-40 print-hidden"
          >
            <div className="flex items-center gap-2 min-w-0">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Koneksi internet terputus. Periksa jaringan sebelum memproses transaksi kasir.
              </span>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-white/20 hover:bg-white/30 px-3 py-1 text-xs font-semibold transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>
        )}

        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-4 sm:px-6 z-30 print-hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-line bg-elevated text-ink-secondary hover:text-ink lg:hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <p
                className="text-sm sm:text-base font-bold text-ink tracking-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {companyName}
              </p>
              <span className="hidden sm:inline-flex shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-accent-text border border-[var(--accent-border)]">
                {businessLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/sales"
              className={buttonVariants({
                variant: 'primary',
                size: 'sm',
                className: 'px-3 sm:px-3.5',
              })}
            >
              <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Kasir POS</span>
              <span className="sm:hidden">Kasir</span>
            </Link>

            <ThemeToggle />

            <div
              className={`hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium ${
                isOffline
                  ? 'bg-[var(--status-danger-soft)] border-[var(--status-danger-border)] text-danger'
                  : 'bg-elevated border-line text-ink-secondary'
              }`}
            >
              <span
                className={`inline-flex h-2 w-2 rounded-full ${isOffline ? 'bg-danger' : 'bg-success'}`}
                aria-hidden="true"
              />
              {isOffline ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-danger" aria-hidden="true" />
                  <span>Offline</span>
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  <span>WIB Aktif</span>
                </>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-line">
              <div className="hidden text-right md:block">
                <p className="text-xs font-bold text-ink leading-tight">{userName}</p>
                <p className="text-[11px] font-medium text-ink-muted">
                  {userRole === 'OWNER' ? 'Pemilik Toko' : 'Kasir / Staf'}
                </p>
              </div>
              <div
                title={userName}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-xs font-extrabold text-accent-fg select-none"
              >
                {initials}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-canvas p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>

        <MobileBottomNav
          userRole={userRole}
          onOpenMenu={() => setMobileMenuOpen(true)}
          criticalStockCount={criticalStockCount}
        />
      </div>

      <OnboardingWizard
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        companyName={companyName}
        businessType={businessType}
        businessLabel={businessLabel}
      />
    </div>
  );
}
