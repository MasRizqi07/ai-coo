'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Card } from '../../../components/ui/Card';
import { BrandLogo } from '../../../components/ui/BrandLogo';
import { loginAction } from '../../actions/auth';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = String(formData.get('email') || '').trim();
    const password = String(formData.get('password') || '');

    const res = await loginAction({ email, password });
    if (res.success) {
      const target = res.role === 'STAFF' ? '/sales' : '/dashboard';
      router.push(target);
      router.refresh();
    } else {
      setError(res.error || 'Email atau kata sandi tidak cocok. Silakan coba lagi.');
      setLoading(false);
    }
  }

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-col items-center text-center mb-6">
        <Link
          href="/"
          className="mb-4 rounded-xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BrandLogo size="lg" badgeText="UMKM" />
        </Link>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
          Masuk ke Akun Toko
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted mt-1">
          Akses kasir POS, stok barang, dan ringkasan harian toko Anda.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 mb-5 text-xs font-semibold text-danger bg-[var(--status-danger-soft)] border border-[var(--status-danger-border)] rounded-xl leading-relaxed"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email" required>
            Alamat Email
          </Label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="pemilik@toko.id"
              required
              disabled={loading}
              className="pl-10"
              autoFocus
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" required>
            Kata Sandi
          </Label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              required
              disabled={loading}
              className="pl-10 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-0.5 top-0.5 inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full mt-2">
          <span>Masuk Sekarang</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </form>

      <div className="mt-6 pt-4 border-t border-line text-center text-xs text-ink-muted">
        Belum memiliki akun toko?{' '}
        <Link href="/register" className="font-bold text-accent-text hover:underline">
          Daftar Toko Gratis
        </Link>
      </div>
    </Card>
  );
}
