'use client';

import * as React from 'react';
import {
  Store,
  Shield,
  Clock,
  Save,
  CheckCircle2,
  Database,
  RefreshCw,
  Cpu,
  Terminal,
  Activity,
  Lock,
  Smartphone,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { updateCompanyAction } from '../../actions/companies';
import { checkSystemHealthAction } from '../../actions/health';
import { toast } from 'sonner';
import { BusinessType, HealthStatusResponse, UserProfile } from '@ai-coo/shared-types';

type CompanyProfile = NonNullable<UserProfile['company']> & {
  _count?: { products: number; customers: number; sales: number };
};

export default function SettingsClientView({
  initialCompany,
  currentUser,
}: {
  initialCompany: CompanyProfile | null;
  currentUser: UserProfile | null;
}) {
  const [loading, setLoading] = React.useState(false);
  const [companyName, setCompanyName] = React.useState(initialCompany?.name || '');
  const [phone, setPhone] = React.useState(initialCompany?.phone || '');
  const [address, setAddress] = React.useState(initialCompany?.address || '');
  const [businessType, setBusinessType] = React.useState<BusinessType>(
    initialCompany?.businessType || BusinessType.WARKOP,
  );

  // Real live diagnostic state from GET /health
  const [pinging, setPinging] = React.useState(false);
  const [healthResult, setHealthResult] = React.useState<HealthStatusResponse | null>(null);
  const [healthError, setHealthError] = React.useState<string | null>(null);

  const isOwner = currentUser?.role === 'OWNER';

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner) {
      toast.error('Hanya Pemilik Toko (OWNER) yang dapat mengubah profil usaha.');
      return;
    }

    setLoading(true);
    try {
      const res = await updateCompanyAction({
        name: companyName,
        businessType,
        phone: phone || undefined,
        address: address || undefined,
      });

      if (res.success) {
        toast.success('Pengaturan profil toko berhasil disimpan ke server.');
      } else {
        toast.error(res.error || 'Gagal memperbarui pengaturan toko');
      }
    } catch {
      toast.error('Terjadi kesalahan jaringan saat menyimpan.');
    } finally {
      setLoading(false);
    }
  }

  async function runDiagnostics() {
    setPinging(true);
    setHealthError(null);
    const res = await checkSystemHealthAction();
    if (res.success && res.data) {
      setHealthResult(res.data);
      toast.success(`Diagnostik selesai (${res.data.latencyMs}ms).`);
    } else {
      setHealthResult(null);
      setHealthError(res.error || 'Gagal memeriksa kesehatan server API.');
      toast.error(res.error || 'Gagal memeriksa kesehatan server API.');
    }
    setPinging(false);
  }

  const typeOptions: Array<{ value: BusinessType; label: string }> = [
    { value: BusinessType.WARKOP, label: 'Warkop & Kafe (F&B)' },
    { value: BusinessType.RETAIL, label: 'Retail / Toko Sembako' },
    { value: BusinessType.LAUNDRY, label: 'Laundry Kiloan & Satuan' },
    { value: BusinessType.BENGKEL, label: 'Bengkel & Servis Otomotif' },
    { value: BusinessType.TOKO_BANGUNAN, label: 'Toko Bangunan & Perkakas' },
    { value: BusinessType.DISTRIBUTOR, label: 'Distributor & Grosir Pangan' },
    { value: BusinessType.OTHER, label: 'UMKM Lainnya' },
  ];

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 text-xs font-semibold uppercase tracking-wider">
              <Shield className="h-3.5 w-3.5 text-amber-400" />
              Panel Kendali Operasional
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Pengaturan Usaha &amp; Diagnostik Sistem
          </h1>
          <p className="text-slate-400 text-sm">
            Kelola identitas profil bisnis dan lakukan pemeriksaan konektivitas langsung terhadap API, PostgreSQL, dan Redis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            onClick={runDiagnostics}
            disabled={pinging}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs gap-2 shadow-lg shadow-amber-500/20"
          >
            <RefreshCw className={`h-4 w-4 ${pinging ? 'animate-spin' : ''}`} />
            <span>{pinging ? 'Memeriksa API...' : 'Jalankan Ping Kesehatan (/health)'}</span>
          </Button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Business Profile & Account Info */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="rounded-3xl bg-slate-900/60 border-slate-800/80 p-6 sm:p-7 shadow-xl relative overflow-hidden">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-400 shrink-0">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Profil Usaha</h2>
                  <p className="text-xs text-slate-400">
                    Informasi entitas ini ditampilkan pada struk kasir dan ringkasan operasional.
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4 mt-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="companyName" required>
                    Nama Bisnis Operasional
                  </Label>
                  <div className="relative flex items-center">
                    <Store className="absolute left-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
                    <Input
                      id="companyName"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Nama toko Anda"
                      className="pl-10"
                      disabled={loading || !isOwner}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="businessType" required>
                    Kategori Usaha UMKM
                  </Label>
                  <select
                    id="businessType"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                    disabled={loading || !isOwner}
                    className="w-full h-11 bg-slate-950/60 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 px-3.5 py-2 outline-none focus:border-amber-500/70 focus:ring-2 focus:ring-amber-500/20 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {typeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value} className="bg-slate-900 text-slate-100">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Nomor WhatsApp Bisnis</Label>
                  <div className="relative flex items-center">
                    <Smartphone className="absolute left-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
                    <Input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="081234567890"
                      className="pl-10"
                      disabled={loading || !isOwner}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>Timezone Operasional</Label>
                    <span className="inline-flex items-center gap-1 text-amber-400 text-[11px] font-bold">
                      <Lock className="h-3 w-3" />
                      <span>WIB (UTC+7)</span>
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <Clock className="absolute left-3.5 h-4 w-4 text-slate-400 pointer-events-none" />
                    <Input
                      readOnly
                      value="Asia/Jakarta (WIB - UTC+7)"
                      className="pl-10 bg-slate-950/40 text-slate-300 cursor-not-allowed border-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address">Alamat Operasional Toko</Label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-3 h-4 w-4 text-slate-400 pointer-events-none" />
                  <textarea
                    id="address"
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Contoh: Jl. Manyar No. 12, Surabaya"
                    className="w-full bg-slate-950/60 border border-slate-800 rounded-xl text-xs sm:text-sm text-slate-100 pl-10 pr-3.5 py-2.5 outline-none focus:border-amber-500/70 focus:ring-2 focus:ring-amber-500/20 transition-all resize-none disabled:opacity-60"
                    disabled={loading || !isOwner}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-400">
                  {isOwner
                    ? 'Perubahan akan langsung tersimpan ke database profil usaha.'
                    : 'Mode baca saja: hubungi Pemilik Toko (OWNER) untuk mengubah profil.'}
                </p>
                {isOwner && (
                  <Button
                    type="submit"
                    disabled={loading}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold gap-2 shadow-lg shadow-amber-500/20"
                  >
                    <Save className="h-4 w-4 text-slate-950" />
                    <span>{loading ? 'Menyimpan...' : 'Simpan Perubahan Profil'}</span>
                  </Button>
                )}
              </div>
            </form>
          </Card>

          {/* Account Info Card */}
          <Card className="rounded-3xl bg-slate-900/60 border-slate-800/80 p-6 sm:p-7 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
                  <Shield className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Akun Pengguna &amp; Isolasi Tenant</h2>
                  <p className="text-xs text-slate-400">
                    Kredensial sesi aktif dan cakupan tenant yang terikat pada token JWT Anda.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                <span className="text-[11px] uppercase font-bold tracking-wider text-slate-400">
                  Nama Pengguna
                </span>
                <p className="text-sm font-bold text-white">{currentUser?.name || '-'}</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                <span className="text-[11px] uppercase font-bold tracking-wider text-slate-400">
                  Email Login
                </span>
                <p className="text-sm font-medium text-white truncate">
                  {currentUser?.email || '-'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                <span className="text-[11px] uppercase font-bold tracking-wider text-slate-400">
                  Tingkat Peran (RBAC)
                </span>
                <p className="text-xs font-bold text-amber-400">
                  {currentUser?.role === 'OWNER'
                    ? 'OWNER (Akses Penuh & AI COO)'
                    : 'STAFF (Kasir & Stok)'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                <span className="text-[11px] uppercase font-bold tracking-wider text-slate-400">
                  ID Tenant Aktif
                </span>
                <code className="font-mono text-amber-400 text-xs font-bold block">
                  {initialCompany?.id ? initialCompany.id.slice(0, 12) : '-'}
                </code>
              </div>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN: Real Live System Health Diagnostics */}
        <div className="lg:col-span-5 space-y-6" id="diagnostics-section">
          <Card className="rounded-3xl bg-slate-900/60 border-slate-800/80 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 flex items-center justify-center text-emerald-400 shrink-0">
                  <Cpu className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">Diagnostik Server Langsung</h2>
                  <p className="text-xs text-slate-400">
                    Memanggil endpoint nyata <code>GET /health</code> untuk memeriksa koneksi PostgreSQL dan Redis.
                  </p>
                </div>
              </div>
            </div>

            {initialCompany?._count && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
                  <p className="text-lg font-black text-white tabular-nums">
                    {initialCompany._count.products}
                  </p>
                  <p className="text-[11px] text-slate-400">Produk</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
                  <p className="text-lg font-black text-white tabular-nums">
                    {initialCompany._count.customers}
                  </p>
                  <p className="text-[11px] text-slate-400">Pelanggan</p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800">
                  <p className="text-lg font-black text-white tabular-nums">
                    {initialCompany._count.sales}
                  </p>
                  <p className="text-[11px] text-slate-400">Transaksi</p>
                </div>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between font-bold text-white">
                  <span className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-emerald-400" />
                    PostgreSQL 16 (Multi-Tenant RLS)
                  </span>
                  <span className="font-mono text-[11px] text-slate-300">
                    {healthResult
                      ? `${healthResult.services.database.status.toUpperCase()} (${healthResult.services.database.latencyMs}ms)`
                      : 'Belum diuji'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Isolasi data menggunakan AsyncLocalStorage + Row-Level Security per companyId.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between font-bold text-white">
                  <span className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-amber-400" />
                    Redis &amp; BullMQ Scheduler
                  </span>
                  <span className="font-mono text-[11px] text-slate-300">
                    {healthResult
                      ? healthResult.services.redis.status.toUpperCase()
                      : 'Belum diuji'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Antrean briefing AI harian pukul 06:00 WIB dengan cache-first TTL 24 jam.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between font-bold text-white">
                  <span className="flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-slate-300" />
                    Stack Aplikasi
                  </span>
                  <span className="font-mono text-[11px] text-slate-300">
                    Next.js 15 / NestJS 11
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  Validasi skema Zod terpadu, Prisma ORM, dan cookie sesi httpOnly + SameSite Lax.
                </p>
              </div>
            </div>

            <Button
              type="button"
              onClick={runDiagnostics}
              disabled={pinging}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs gap-2 py-2.5"
            >
              <Activity className="h-4 w-4 text-amber-400" />
              <span>{pinging ? 'Menghubungi /health...' : 'Uji Koneksi Server Sekarang'}</span>
            </Button>

            {healthResult && (
              <div
                className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between ${
                  healthResult.status === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-bold">
                      Status: {healthResult.status.toUpperCase()} ({healthResult.latencyMs}ms)
                    </p>
                    <p className="text-[11px]">
                      DB: {healthResult.services.database.status} | Redis:{' '}
                      {healthResult.services.redis.status}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {healthError && (
              <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{healthError}</span>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
