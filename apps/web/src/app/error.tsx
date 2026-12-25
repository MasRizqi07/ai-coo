'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button, buttonVariants } from '../components/ui/Button';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error('Unhandled Application Error:', error);
  }, [error]);

  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl border border-line bg-surface p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-soft)] text-danger">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight">
            Terjadi Kesalahan Aplikasi
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Halaman mengalami kendala teknis saat dimuat. Silakan coba muat ulang atau kembali ke
            beranda.
          </p>
          {error.message && (
            <p className="rounded-xl bg-elevated border border-line px-3 py-2 text-xs font-mono text-ink-muted break-words">
              {error.message}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
          <Button variant="primary" size="default" onClick={() => reset()} className="w-full sm:w-auto">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Muat Ulang</span>
          </Button>
          <Link
            href="/"
            className={buttonVariants({ variant: 'outline', className: 'w-full sm:w-auto' })}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Ke Beranda</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
