import * as React from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '../../components/ui/ThemeToggle';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 bg-canvas text-ink">
      <div className="lg:col-span-7 flex flex-col justify-between p-5 sm:p-8 lg:p-12">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>

        <div className="my-auto py-8 w-full max-w-md mx-auto">{children}</div>

        <p className="text-center text-xs text-ink-muted">
          &copy; {new Date().getFullYear()} AI COO Platform. Waktu operasional berbasis WIB.
        </p>
      </div>

      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between border-l border-line bg-surface p-12">
        <div className="space-y-4">
          <p className="text-xs font-bold uppercase tracking-widest text-accent-text">
            Nusantara Ledger
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-ink leading-tight">
            Satu kendali untuk kasir, stok, kasbon, dan arus kas toko Anda.
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Dibuat khusus untuk ritme harian UMKM Indonesia. Pantau transaksi dari ponsel pemilik
            sementara tim kasir melayani pembeli dengan cepat.
          </p>
        </div>

        <div className="space-y-4 border-t border-line pt-6 text-sm text-ink-secondary">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <span>Isolasi data multi-tenant PostgreSQL RLS untuk setiap akun usaha.</span>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <span>Stok terpotong atomik, shift kasir terekonsiliasi, dan kasbon tercatat rapi.</span>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" aria-hidden="true" />
            <span>Pemisahan akses Pemilik (OWNER) dan Kasir (STAFF) dari hari pertama.</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
