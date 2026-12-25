import Link from 'next/link';
import { ArrowLeft, Compass, Home } from 'lucide-react';
import { buttonVariants } from '../components/ui/Button';

export default function NotFound() {
  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full rounded-2xl border border-line bg-surface p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-accent-text">
          <Compass className="h-7 w-7" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-mono font-bold text-accent-text">404</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: 'primary', className: 'w-full sm:w-auto' })}
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Buka Dashboard</span>
          </Link>
          <Link
            href="/"
            className={buttonVariants({ variant: 'outline', className: 'w-full sm:w-auto' })}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Ke Beranda</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
