'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  KeyRound,
  RefreshCw,
  Save,
  Shield,
  Sliders,
  Store,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  BusinessType,
  HealthStatusResponse,
  ProjectionRebuildResponse,
  Role,
  TeamMember,
  UserProfile,
} from '@ai-coo/shared-types';
import { cn, formatDateTimeIndonesian } from '../../../lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Modal } from '../../../components/ui/Modal';
import { ThemeToggle } from '../../../components/ui/ThemeToggle';
import { updateCompanyAction } from '../../actions/companies';
import {
  createTeamMemberAction,
  resetTeamPasswordAction,
  updateTeamMemberAction,
} from '../../actions/team';
import { rebuildProjectionsAction } from '../../actions/dashboard';
import { checkSystemHealthAction } from '../../actions/health';
import { toast } from 'sonner';

interface SettingsClientViewProps {
  userProfile: UserProfile;
  initialTeamMembers: TeamMember[];
}

type SettingsTab = 'profile' | 'team' | 'system';

export default function SettingsClientView({
  userProfile,
  initialTeamMembers,
}: SettingsClientViewProps) {
  const router = useRouter();
  const isOwner = userProfile.role === 'OWNER';

  const [activeTab, setActiveTab] = React.useState<SettingsTab>('profile');
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [name, setName] = React.useState(userProfile.company?.name || '');
  const [businessType, setBusinessType] = React.useState<BusinessType>(
    userProfile.company?.businessType || BusinessType.RETAIL,
  );
  const [phone, setPhone] = React.useState(userProfile.company?.phone || '');
  const [address, setAddress] = React.useState(userProfile.company?.address || '');
  const [receiptFooter, setReceiptFooter] = React.useState(
    userProfile.company?.receiptFooter || '',
  );
  const [taxRatePct, setTaxRatePct] = React.useState(
    String(userProfile.company?.taxRatePct ?? 0),
  );
  const [defaultLowStockLevel, setDefaultLowStockLevel] = React.useState(
    String(userProfile.company?.defaultLowStockLevel ?? 10),
  );
  const [defaultKasbonLimit, setDefaultKasbonLimit] = React.useState(
    userProfile.company?.defaultKasbonLimit !== null &&
      userProfile.company?.defaultKasbonLimit !== undefined
      ? String(userProfile.company.defaultKasbonLimit)
      : '',
  );

  const [team, setTeam] = React.useState<TeamMember[]>(initialTeamMembers);
  const [addMemberOpen, setAddMemberOpen] = React.useState(false);
  const [resetTarget, setResetTarget] = React.useState<TeamMember | null>(null);
  const [newPassword, setNewPassword] = React.useState('');
  const [teamSubmitting, setTeamSubmitting] = React.useState(false);

  const [health, setHealth] = React.useState<HealthStatusResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = React.useState(false);
  const [rebuilding, setRebuilding] = React.useState(false);
  const [rebuildResult, setRebuildResult] = React.useState<ProjectionRebuildResponse | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner) return;
    setSavingProfile(true);
    const res = await updateCompanyAction({
      name: name.trim(),
      businessType,
      phone: phone.trim() || undefined,
      address: address.trim() || undefined,
      receiptFooter: receiptFooter.trim() || undefined,
      taxRatePct: Math.min(30, Math.max(0, Number(taxRatePct) || 0)),
      defaultLowStockLevel: Math.max(0, Math.floor(Number(defaultLowStockLevel) || 10)),
      defaultKasbonLimit:
        defaultKasbonLimit.trim() !== '' ? Math.max(0, Number(defaultKasbonLimit)) : null,
    });
    setSavingProfile(false);

    if (res.success) {
      toast.success('Pengaturan profil dan struk toko disimpan.');
      router.refresh();
    } else {
      toast.error(res.error || 'Gagal menyimpan pengaturan toko.');
    }
  }

  async function handleAddMember(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTeamSubmitting(true);
    const fd = new FormData(e.currentTarget);
    const res = await createTeamMemberAction({
      name: String(fd.get('name') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      password: String(fd.get('password') || ''),
      role: (fd.get('role') as Role) || Role.STAFF,
    });
    setTeamSubmitting(false);

    if (res.success && res.member) {
      setTeam((prev) => [...prev, res.member!]);
      setAddMemberOpen(false);
      toast.success(`Akun ${res.member.name} berhasil dibuat.`);
    } else {
      toast.error(res.error || 'Gagal membuat akun tim.');
    }
  }

  async function handleToggleMemberActive(member: TeamMember) {
    setTeamSubmitting(true);
    const res = await updateTeamMemberAction(member.id, { isActive: !member.isActive });
    setTeamSubmitting(false);

    if (res.success && res.member) {
      setTeam((prev) => prev.map((m) => (m.id === member.id ? res.member! : m)));
      toast.success(
        res.member.isActive ? `${member.name} diaktifkan kembali.` : `${member.name} dinonaktifkan.`,
      );
    } else {
      toast.error(res.error || 'Gagal memperbarui status anggota tim.');
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setTeamSubmitting(true);
    const res = await resetTeamPasswordAction(resetTarget.id, newPassword);
    setTeamSubmitting(false);

    if (res.success) {
      toast.success(`Kata sandi ${resetTarget.name} berhasil diperbarui.`);
      setResetTarget(null);
      setNewPassword('');
    } else {
      toast.error(res.error || 'Gagal mengatur ulang kata sandi.');
    }
  }

  async function handleCheckHealth() {
    setCheckingHealth(true);
    const res = await checkSystemHealthAction();
    setCheckingHealth(false);
    if (res.success && res.data) {
      setHealth(res.data);
      toast.success('Status layanan server berhasil diperiksa.');
    } else {
      toast.error(res.error || 'Server API tidak merespons.');
    }
  }

  async function handleRebuildProjections() {
    setRebuilding(true);
    const res = await rebuildProjectionsAction();
    setRebuilding(false);
    if (res.success && res.result) {
      setRebuildResult(res.result);
      toast.success('Sinkronisasi ulang ringkasan data berhasil.');
      router.refresh();
    } else {
      toast.error(res.error || 'Gagal menyinkronkan ulang data.');
    }
  }

  const tabs: Array<{
    key: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }> = [
    { key: 'profile', label: 'Profil & Struk', icon: Store, visible: true },
    { key: 'team', label: 'Tim & Kasir', icon: Users, visible: isOwner },
    { key: 'system', label: 'Tampilan & Sistem', icon: Sliders, visible: true },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          Pengaturan Toko &amp; Sistem
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Atur identitas struk, pajak, akun kasir, tema tampilan, dan diagnostik server.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Kategori pengaturan"
        className="flex flex-wrap gap-2 border-b border-line pb-3"
      >
        {tabs
          .filter((t) => t.visible)
          .map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs sm:text-sm font-semibold transition-colors',
                  selected
                    ? 'border-accent bg-[var(--accent-soft)] text-accent-text'
                    : 'border-line bg-surface text-ink-secondary hover:text-ink',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
      </div>

      {activeTab === 'profile' && (
        <Card>
          <CardHeader>
            <CardTitle>Profil Usaha &amp; Format Struk</CardTitle>
            <CardDescription>
              {isOwner
                ? 'Perubahan ini langsung diterapkan pada struk kasir dan perhitungan pajak POS.'
                : 'Hanya Pemilik (OWNER) yang dapat mengubah profil dan aturan pajak toko.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-5 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name" required>
                    Nama Toko
                  </Label>
                  <Input
                    id="set-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={!isOwner || savingProfile}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-type" required>
                    Kategori Bisnis
                  </Label>
                  <select
                    id="set-type"
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value as BusinessType)}
                    disabled={!isOwner || savingProfile}
                    className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink disabled:opacity-50"
                  >
                    <option value="WARKOP">Warkop / Kafe / Kuliner</option>
                    <option value="RETAIL">Toko Kelontong / Retail</option>
                    <option value="TOKO_BANGUNAN">Toko Bangunan</option>
                    <option value="LAUNDRY">Jasa Laundry</option>
                    <option value="BENGKEL">Bengkel</option>
                    <option value="DISTRIBUTOR">Distributor</option>
                    <option value="OTHER">Lainnya</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-phone">Nomor WhatsApp Toko</Label>
                  <Input
                    id="set-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={!isOwner || savingProfile}
                    placeholder="081234567890"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-tax">Tarif Pajak POS (%)</Label>
                  <Input
                    id="set-tax"
                    type="number"
                    min={0}
                    max={30}
                    step="0.5"
                    value={taxRatePct}
                    onChange={(e) => setTaxRatePct(e.target.value)}
                    disabled={!isOwner || savingProfile}
                    className="font-mono"
                    helperText="Isi 0 jika harga sudah termasuk pajak."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-low-stock">Default Batas Stok Minimum</Label>
                  <Input
                    id="set-low-stock"
                    type="number"
                    min={0}
                    value={defaultLowStockLevel}
                    onChange={(e) => setDefaultLowStockLevel(e.target.value)}
                    disabled={!isOwner || savingProfile}
                    className="font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-kasbon-limit">Batas Kasbon per Pelanggan (Rp)</Label>
                  <Input
                    id="set-kasbon-limit"
                    type="number"
                    min={0}
                    value={defaultKasbonLimit}
                    onChange={(e) => setDefaultKasbonLimit(e.target.value)}
                    disabled={!isOwner || savingProfile}
                    placeholder="Kosongkan jika tanpa batas"
                    className="font-mono"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="set-address">Alamat Toko (Tampil di Struk)</Label>
                  <Input
                    id="set-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    disabled={!isOwner || savingProfile}
                    placeholder="Jl. Ahmad Yani No. 10, Surabaya"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="set-footer">Catatan Bawah Struk</Label>
                  <Input
                    id="set-footer"
                    value={receiptFooter}
                    onChange={(e) => setReceiptFooter(e.target.value)}
                    disabled={!isOwner || savingProfile}
                    placeholder="Terima kasih telah berbelanja. Barang yang sudah dibeli tidak dapat dikembalikan."
                  />
                </div>
              </div>

              {isOwner && (
                <div className="pt-2">
                  <Button type="submit" variant="primary" loading={savingProfile}>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Simpan Pengaturan</span>
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'team' && isOwner && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Manajemen Tim &amp; Akun Kasir</CardTitle>
              <CardDescription>
                Buat akun kasir (STAFF) agar karyawan bisa bertransaksi tanpa akses hapus produk
                atau void.
              </CardDescription>
            </div>
            <Button variant="primary" size="sm" onClick={() => setAddMemberOpen(true)}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Anggota</span>
            </Button>
          </CardHeader>

          <CardContent className="space-y-3">
            {team.length === 0 ? (
              <p className="text-sm text-ink-muted">Belum ada anggota tim terdaftar.</p>
            ) : (
              team.map((member) => {
                const isSelf = member.id === userProfile.id;
                return (
                  <div
                    key={member.id}
                    className="rounded-xl border border-line bg-elevated p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-ink">{member.name}</p>
                        <Badge variant={member.role === Role.OWNER ? 'warning' : 'outline'}>
                          {member.role}
                        </Badge>
                        <Badge variant={member.isActive ? 'success' : 'destructive'}>
                          {member.isActive ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                        {isSelf && <Badge variant="info">Anda</Badge>}
                      </div>
                      <p className="text-xs font-mono text-ink-muted">{member.email}</p>
                      <p className="text-[11px] text-ink-muted">
                        Login terakhir:{' '}
                        {member.lastLoginAt
                          ? formatDateTimeIndonesian(member.lastLoginAt)
                          : 'Belum pernah login'}
                      </p>
                    </div>

                    {!isSelf && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setResetTarget(member);
                            setNewPassword('');
                          }}
                        >
                          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reset Sandi</span>
                        </Button>
                        <Button
                          variant={member.isActive ? 'danger' : 'secondary'}
                          size="sm"
                          disabled={teamSubmitting}
                          onClick={() => handleToggleMemberActive(member)}
                        >
                          {member.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'system' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Tampilan Antarmuka</CardTitle>
              <CardDescription>
                Pilih tema gelap untuk shift malam atau tema terang untuk kondisi cahaya terang.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between gap-4">
              <p className="text-sm text-ink-secondary">Mode warna saat ini tersimpan di perangkat Anda.</p>
              <ThemeToggle showLabel />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Diagnostik Layanan Server</CardTitle>
              <CardDescription>
                Periksa koneksi langsung ke API NestJS, PostgreSQL, dan Redis cache.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button variant="secondary" loading={checkingHealth} onClick={handleCheckHealth}>
                <Activity className="h-4 w-4" aria-hidden="true" />
                <span>Periksa Kesehatan Server</span>
              </Button>

              {health && (
                <div className="rounded-xl border border-line bg-elevated p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Status Keseluruhan</span>
                    <Badge variant={health.status === 'ok' ? 'success' : 'destructive'}>
                      {health.status.toUpperCase()} ({health.latencyMs} ms)
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Database PostgreSQL</span>
                    <span className="font-mono font-semibold text-ink">
                      {health.services.database.status} ({health.services.database.latencyMs} ms)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Redis Cache / Queue</span>
                    <span className="font-mono font-semibold text-ink">
                      {health.services.redis.status}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {isOwner && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-accent-text" aria-hidden="true" />
                  Sinkronisasi Ulang Proyeksi Laporan (CQRS)
                </CardTitle>
                <CardDescription>
                  Hitung ulang seluruh ringkasan harian, kecepatan produk, dan arus kas WIB dari
                  transaksi sumber apabila diperlukan rekonsiliasi penuh.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" loading={rebuilding} onClick={handleRebuildProjections}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Bangun Ulang Proyeksi Data</span>
                </Button>

                {rebuildResult && (
                  <div className="rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-soft)] p-4 text-xs text-ink space-y-1 font-mono">
                    <p>Selesai pada: {formatDateTimeIndonesian(rebuildResult.rebuiltAt)}</p>
                    <p>
                      Diproses: {rebuildResult.salesProcessed} transaksi,{' '}
                      {rebuildResult.kasbonPaymentsProcessed} cicilan kasbon,{' '}
                      {rebuildResult.expensesProcessed} pengeluaran.
                    </p>
                    <p>
                      Diperbarui: {rebuildResult.dailySummariesWritten} ringkasan harian,{' '}
                      {rebuildResult.productVelocitiesWritten} kecepatan produk,{' '}
                      {rebuildResult.cashflowSummariesWritten} arus kas harian.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Modal
        isOpen={addMemberOpen}
        onClose={() => setAddMemberOpen(false)}
        title="Tambah Anggota Tim / Kasir"
        description="Akun baru dapat langsung login menggunakan email dan kata sandi ini."
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tm-name" required>
              Nama Lengkap
            </Label>
            <Input id="tm-name" name="name" placeholder="Contoh: Rina Sari" required />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tm-email" required>
              Email Login
            </Label>
            <Input id="tm-email" name="email" type="email" placeholder="rina@toko.id" required />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tm-password" required>
              Kata Sandi Awal (Minimal 8 Karakter)
            </Label>
            <Input
              id="tm-password"
              name="password"
              type="password"
              minLength={8}
              placeholder="Minimal 8 karakter"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tm-role" required>
              Peran Akses
            </Label>
            <select
              id="tm-role"
              name="role"
              defaultValue={Role.STAFF}
              className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink"
            >
              <option value={Role.STAFF}>STAFF (Kasir POS, Shift, Pelanggan, Pengeluaran)</option>
              <option value={Role.OWNER}>OWNER (Akses Penuh Pemilik)</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setAddMemberOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={teamSubmitting}>
              Buat Akun
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        maxWidth="sm"
        title={resetTarget ? `Reset Sandi: ${resetTarget.name}` : 'Reset Kata Sandi'}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-pwd" required>
              Kata Sandi Baru (Minimal 8 Karakter)
            </Label>
            <Input
              id="reset-pwd"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setResetTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={teamSubmitting}>
              Simpan Sandi Baru
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
