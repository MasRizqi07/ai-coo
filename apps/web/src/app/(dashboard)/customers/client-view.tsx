'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Edit3, MessageCircle, Plus, Search, Trash2, Users } from 'lucide-react';
import { Customer } from '@ai-coo/shared-types';
import {
  cn,
  formatCurrency,
  formatDateIndonesian,
  formatPhoneNumberIndonesian,
} from '../../../lib/utils';
import { Card, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button, buttonVariants } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/EmptyState';
import {
  createCustomerAction,
  deleteCustomerAction,
  updateCustomerAction,
} from '../../actions/customers';
import { toast } from 'sonner';

interface CustomersClientViewProps {
  initialCustomers: Customer[];
  isOwner: boolean;
  initialSearch?: string;
}

type CustomerFilter = 'ALL' | 'KASBON' | 'VIP';

export default function CustomersClientView({
  initialCustomers,
  isOwner,
  initialSearch = '',
}: CustomersClientViewProps) {
  const router = useRouter();
  const [customers, setCustomers] = React.useState<Customer[]>(initialCustomers);
  const [search, setSearch] = React.useState(initialSearch);
  const [filter, setFilter] = React.useState<CustomerFilter>('ALL');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Customer | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setCustomers(initialCustomers);
  }, [initialCustomers]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (filter === 'KASBON' && c.kasbonBalance <= 0) return false;
      if (filter === 'VIP' && c.totalSpent < 2_000_000) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q))
      );
    });
  }, [customers, search, filter]);

  const totalKasbon = customers.reduce((sum, c) => sum + (c.kasbonBalance || 0), 0);
  const kasbonCount = customers.filter((c) => c.kasbonBalance > 0).length;
  const vipCount = customers.filter((c) => c.totalSpent >= 2_000_000).length;

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const fd = new FormData(e.currentTarget);
    const res = editing
      ? await updateCustomerAction(editing.id, fd)
      : await createCustomerAction(fd);
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error || 'Gagal menyimpan data pelanggan.');
      return;
    }

    toast.success(editing ? 'Data pelanggan diperbarui.' : 'Pelanggan baru ditambahkan.');
    setFormOpen(false);
    setEditing(null);
    router.refresh();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    const res = await deleteCustomerAction(deleteTarget.id);
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error || 'Gagal menghapus pelanggan.');
      return;
    }

    setCustomers((prev) => prev.filter((c) => c.id !== deleteTarget.id));
    toast.success(`Pelanggan ${deleteTarget.name} dihapus.`);
    setDeleteTarget(null);
    router.refresh();
  }

  function buildWaLink(c: Customer): string | null {
    const phone = formatPhoneNumberIndonesian(c.phone);
    if (!phone) return null;
    const message =
      c.kasbonBalance > 0
        ? `Halo ${c.name}, kami ingin menginformasikan saldo kasbon saat ini sebesar ${formatCurrency(c.kasbonBalance)}. Terima kasih.`
        : `Halo ${c.name}, terima kasih sudah menjadi pelanggan setia kami.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Pelanggan &amp; Buku Kasbon
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Kelola kontak langganan, pantau saldo piutang kasbon, dan kirim pengingat WhatsApp.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Pelanggan</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Total Pelanggan Terdaftar</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-ink">
              {customers.length} orang
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Total Saldo Kasbon</p>
            <p
              className={cn(
                'mt-1 text-xl font-extrabold font-mono tabular-nums',
                totalKasbon > 0 ? 'text-danger' : 'text-success',
              )}
            >
              {formatCurrency(totalKasbon)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Pelanggan VIP (&ge; Rp 2 jt)</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-accent-text">
              {vipCount} pelanggan
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, nomor WhatsApp, atau email..."
            className="pl-10"
          />
        </div>

        <div className="inline-flex rounded-xl border border-line bg-surface p-1">
          {(
            [
              { key: 'ALL', label: 'Semua' },
              { key: 'KASBON', label: `Ada Kasbon (${kasbonCount})` },
              { key: 'VIP', label: `VIP (${vipCount})` },
            ] as Array<{ key: CustomerFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={cn(
                'min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors',
                filter === tab.key
                  ? 'bg-accent text-accent-fg'
                  : 'text-ink-secondary hover:text-ink',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada pelanggan sesuai filter"
          description="Tambahkan pelanggan langganan agar bisa memilih mereka saat transaksi kasbon dan mengirim struk WhatsApp."
          actionLabel="Tambah Pelanggan"
          onAction={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        />
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-elevated text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Pelanggan</th>
                  <th className="px-4 py-3 font-semibold">Kontak</th>
                  <th className="px-4 py-3 font-semibold text-right">Total Belanja</th>
                  <th className="px-4 py-3 font-semibold text-right">Saldo Kasbon</th>
                  <th className="px-4 py-3 font-semibold">Belanja Terakhir</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((c) => {
                  const waHref = buildWaLink(c);
                  const isVip = c.totalSpent >= 2_000_000;
                  const isLoyal = !isVip && c.totalSpent >= 500_000;
                  return (
                    <tr key={c.id} className="hover:bg-elevated/60 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink">{c.name}</span>
                          {isVip && <Badge variant="vip">VIP</Badge>}
                          {isLoyal && <Badge variant="loyal">Loyal</Badge>}
                        </div>
                        {c.address && <p className="text-[11px] text-ink-muted">{c.address}</p>}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-secondary">
                        <p>{c.phone || '-'}</p>
                        {c.email && <p className="text-[11px] font-sans text-ink-muted">{c.email}</p>}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-ink">
                        {formatCurrency(c.totalSpent)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {c.kasbonBalance > 0 ? (
                          <span className="text-danger">{formatCurrency(c.kasbonBalance)}</span>
                        ) : (
                          <span className="text-ink-muted">Rp 0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-ink-muted">
                        {c.lastPurchaseAt
                          ? formatDateIndonesian(c.lastPurchaseAt, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Belum ada'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noreferrer"
                              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{c.kasbonBalance > 0 ? 'Tagih WA' : 'WA'}</span>
                            </a>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditing(c);
                              setFormOpen(true);
                            }}
                            aria-label={`Edit ${c.name}`}
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          {isOwner && (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={c.kasbonBalance > 0}
                              title={
                                c.kasbonBalance > 0
                                  ? 'Lunasi kasbon sebelum menghapus pelanggan'
                                  : `Hapus ${c.name}`
                              }
                              onClick={() => setDeleteTarget(c)}
                              aria-label={`Hapus ${c.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {filtered.map((c) => {
              const waHref = buildWaLink(c);
              return (
                <Card key={c.id}>
                  <CardContent className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{c.name}</p>
                        <p className="font-mono text-ink-muted">{c.phone || 'Tanpa nomor WA'}</p>
                      </div>
                      {c.kasbonBalance > 0 && (
                        <Badge variant="destructive">
                          Kasbon {formatCurrency(c.kasbonBalance)}
                        </Badge>
                      )}
                    </div>

                    <div className="flex justify-between text-ink-secondary">
                      <span>Total Belanja</span>
                      <span className="font-mono font-bold text-ink tabular-nums">
                        {formatCurrency(c.totalSpent)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noreferrer"
                          className={buttonVariants({ variant: 'primary', size: 'sm' })}
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{c.kasbonBalance > 0 ? 'Tagih via WA' : 'Sapa WA'}</span>
                        </a>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditing(c);
                          setFormOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <Modal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? `Edit ${editing.name}` : 'Tambah Pelanggan Baru'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cust-name" required>
              Nama Lengkap
            </Label>
            <Input
              id="cust-name"
              name="name"
              defaultValue={editing?.name || ''}
              placeholder="Contoh: Pak Hendra"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cust-phone">Nomor WhatsApp</Label>
            <Input
              id="cust-phone"
              name="phone"
              type="tel"
              defaultValue={editing?.phone || ''}
              placeholder="081234567890"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cust-email">Email (Opsional)</Label>
            <Input
              id="cust-email"
              name="email"
              type="email"
              defaultValue={editing?.email || ''}
              placeholder="pelanggan@email.com"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cust-address">Alamat (Opsional)</Label>
            <Input
              id="cust-address"
              name="address"
              defaultValue={editing?.address || ''}
              placeholder="Jl. Raya No. 8"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFormOpen(false);
                setEditing(null);
              }}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {editing ? 'Simpan Perubahan' : 'Simpan Pelanggan'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="sm"
        title="Hapus Pelanggan"
        description={
          deleteTarget
            ? `Hapus "${deleteTarget.name}" dari daftar pelanggan aktif? Transaksi lama tetap tersimpan.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Batal
          </Button>
          <Button variant="danger" loading={submitting} onClick={handleDelete}>
            Hapus
          </Button>
        </div>
      </Modal>
    </div>
  );
}
