'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Store, User, Mail, Lock } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Card } from '../../../components/ui/Card';
import { BrandLogo } from '../../../components/ui/BrandLogo';
import { registerAction } from '../../actions/auth';
import { BusinessType } from '@ai-coo/shared-types';

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const dto = {
      companyName: String(formData.get('companyName') || '').trim(),
      businessType: formData.get('businessType') as BusinessType,
      userName: String(formData.get('userName') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      password: String(formData.get('password') || ''),
    };

    const res = await registerAction(dto);
    if (res.success) {
      router.push('/dashboard');
      router.refresh();
    } else {
      setError(res.error || 'Pendaftaran gagal. Pastikan seluruh kolom terisi dengan benar.');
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
          Daftarkan Toko UMKM
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted mt-1">
          Buat ruang kerja toko Anda dalam hitungan menit.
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
          <Label htmlFor="companyName" required>
            Nama Toko / Usaha
          </Label>
          <div className="relative">
            <Store
              className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              id="companyName"
              name="companyName"
              placeholder="Contoh: Warkop Nusantara"
              required
              disabled={loading}
              className="pl-10"
              autoFocus
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="businessType" required>
            Kategori Usaha
          </Label>
          <select
            id="businessType"
            name="businessType"
            defaultValue="WARKOP"
            required
            disabled={loading}
            className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3.5 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
          >
            <option value="WARKOP">Warkop / Kafe / Kuliner</option>
            <option value="RETAIL">Toko Kelontong / Retail</option>
            <option value="TOKO_BANGUNAN">Toko Bangunan &amp; Material</option>
            <option value="LAUNDRY">Jasa Laundry</option>
            <option value="BENGKEL">Bengkel &amp; Suku Cadang</option>
            <option value="DISTRIBUTOR">Distributor / Grosir</option>
            <option value="OTHER">Usaha Lainnya</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="userName" required>
            Nama Pemilik Usaha
          </Label>
          <div className="relative">
            <User
              className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              id="userName"
              name="userName"
              autoComplete="name"
              placeholder="Contoh: Budi Santoso"
              required
              disabled={loading}
              className="pl-10"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" required>
            Email Login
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
              placeholder="budi@toko.id"
              required
              disabled={loading}
              className="pl-10"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" required>
            Kata Sandi (Minimal 8 Karakter)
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
              autoComplete="new-password"
              placeholder="Minimal 8 karakter"
              required
              minLength={8}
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
          <span>Daftar &amp; Mulai Operasional</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>

        <p className="text-[11px] text-ink-muted text-center leading-relaxed">
          Dengan mendaftar, Anda menyetujui{' '}
          <Link href="/terms" className="underline hover:text-ink">
            Syarat Layanan
          </Link>{' '}
          dan{' '}
          <Link href="/privacy" className="underline hover:text-ink">
            Kebijakan Privasi
          </Link>
          .
        </p>
      </form>

      <div className="mt-5 pt-4 border-t border-line text-center text-xs text-ink-muted">
        Sudah memiliki akun toko?{' '}
        <Link href="/login" className="font-bold text-accent-text hover:underline">
          Masuk ke Akun
        </Link>
      </div>
    </Card>
  );
}
