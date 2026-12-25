'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, Trash2, Wallet } from 'lucide-react';
import { ExpenseCategory, ExpenseRecord, PaymentMethod } from '@ai-coo/shared-types';
import {
  formatCurrency,
  formatDateTimeIndonesian,
  getWibDateString,
} from '../../../lib/utils';
import { Card, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Modal } from '../../../components/ui/Modal';
import { EmptyState } from '../../../components/ui/EmptyState';
import { createExpenseAction, deleteExpenseAction } from '../../actions/expenses';
import { toast } from 'sonner';

interface ExpensesClientViewProps {
  initialExpenses: ExpenseRecord[];
  isOwner: boolean;
}

const CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  [ExpenseCategory.BAHAN_BAKU]: 'Belanja Bahan Baku',
  [ExpenseCategory.OPERASIONAL]: 'Biaya Operasional',
  [ExpenseCategory.GAJI]: 'Gaji & Upah Tim',
  [ExpenseCategory.UTILITAS]: 'Listrik, Air & Internet',
  [ExpenseCategory.LAINNYA]: 'Pengeluaran Lainnya',
};

export default function ExpensesClientView({
  initialExpenses,
  isOwner,
}: ExpensesClientViewProps) {
  const router = useRouter();
  const [expenses, setExpenses] = React.useState<ExpenseRecord[]>(initialExpenses);
  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('ALL');

  const [createOpen, setCreateOpen] = React.useState(false);
  const [category, setCategory] = React.useState<ExpenseCategory>(ExpenseCategory.BAHAN_BAKU);
  const [paymentMethod, setPaymentMethod] = React.useState<
    PaymentMethod.CASH | PaymentMethod.QRIS | PaymentMethod.TRANSFER
  >(PaymentMethod.CASH);
  const [amount, setAmount] = React.useState('');
  const [description, setDescription] = React.useState('');

  const [deleteTarget, setDeleteTarget] = React.useState<ExpenseRecord | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setExpenses(initialExpenses);
  }, [initialExpenses]);

  const todayWib = React.useMemo(() => getWibDateString(new Date()), []);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.description.toLowerCase().includes(q) ||
        (CATEGORY_LABELS[e.category] || e.category).toLowerCase().includes(q)
      );
    });
  }, [expenses, search, categoryFilter]);

  const totalAmount = filtered.reduce((sum, e) => sum + e.amount, 0);
  const todayTotal = expenses
    .filter((e) => e.businessDateWib === todayWib)
    .reduce((sum, e) => sum + e.amount, 0);
  const cashTotal = filtered
    .filter((e) => e.paymentMethod === PaymentMethod.CASH)
    .reduce((sum, e) => sum + e.amount, 0);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error('Nominal pengeluaran harus lebih dari 0.');
      return;
    }

    setSubmitting(true);
    const res = await createExpenseAction({
      category,
      amount: numeric,
      paymentMethod,
      description: description.trim(),
    });
    setSubmitting(false);

    if (!res.success || !res.expense) {
      toast.error(res.error || 'Gagal mencatat pengeluaran.');
      return;
    }

    setExpenses((prev) => [res.expense!, ...prev]);
    setCreateOpen(false);
    setAmount('');
    setDescription('');
    toast.success('Pengeluaran operasional berhasil dicatat.');
    router.refresh();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    const res = await deleteExpenseAction(deleteTarget.id);
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error || 'Gagal menghapus pengeluaran.');
      return;
    }

    setExpenses((prev) => prev.filter((e) => e.id !== deleteTarget.id));
    setDeleteTarget(null);
    toast.success('Catatan pengeluaran dihapus.');
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Pengeluaran Operasional
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Catat biaya belanja bahan, utilitas, dan kas kecil. Pengeluaran tunai otomatis mengurangi
            ekspektasi laci shift aktif.
          </p>
        </div>

        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Catat Pengeluaran</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Pengeluaran Hari Ini (WIB)</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-danger">
              {formatCurrency(todayTotal)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Total Sesuai Filter</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-ink">
              {formatCurrency(totalAmount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Dari Kas Tunai</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-accent-text">
              {formatCurrency(cashTotal)}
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
            placeholder="Cari keterangan biaya..."
            className="pl-10"
          />
        </div>

        <select
          aria-label="Filter kategori pengeluaran"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-11 min-h-[44px] rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="ALL">Semua Kategori</option>
          {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Belum ada pengeluaran tercatat"
          description="Mulai catat pengeluaran harian toko agar laporan laba bersih di Dashboard mencerminkan kondisi kas sebenarnya."
          actionLabel="Catat Pengeluaran Pertama"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-elevated text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Waktu (WIB)</th>
                  <th className="px-4 py-3 font-semibold">Kategori</th>
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  <th className="px-4 py-3 font-semibold">Sumber Dana</th>
                  <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                  {isOwner && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-elevated/60 transition-colors">
                    <td className="px-4 py-3 text-ink-muted">
                      <p className="font-mono text-ink">{item.businessDateWib}</p>
                      <p className="text-[11px]">{formatDateTimeIndonesian(item.occurredAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{CATEGORY_LABELS[item.category] || item.category}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{item.description}</p>
                      {item.recordedByName && (
                        <p className="text-[11px] text-ink-muted">Dicatat: {item.recordedByName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={item.paymentMethod === PaymentMethod.CASH ? 'warning' : 'default'}>
                        {item.paymentMethod}
                        {item.shiftId ? ' (Shift)' : ''}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-danger">
                      -{formatCurrency(item.amount)}
                    </td>
                    {isOwner && (
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Hapus pengeluaran ${item.description}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {filtered.map((item) => (
              <Card key={item.id}>
                <CardContent className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-ink">{item.description}</p>
                      <p className="text-ink-muted">{formatDateTimeIndonesian(item.occurredAt)}</p>
                    </div>
                    <p className="font-mono text-sm font-extrabold tabular-nums text-danger">
                      -{formatCurrency(item.amount)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-line">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{CATEGORY_LABELS[item.category] || item.category}</Badge>
                      <Badge variant="default">{item.paymentMethod}</Badge>
                    </div>
                    {isOwner && (
                      <Button variant="danger" size="sm" onClick={() => setDeleteTarget(item)}>
                        Hapus
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Catat Pengeluaran Baru"
        description="Pengeluaran tunai akan dikaitkan otomatis ke shift kasir yang sedang terbuka."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="exp-cat" required>
              Kategori Pengeluaran
            </Label>
            <select
              id="exp-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink"
            >
              {(Object.keys(CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exp-method" required>
              Sumber Dana
            </Label>
            <select
              id="exp-method"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(
                  e.target.value as PaymentMethod.CASH | PaymentMethod.QRIS | PaymentMethod.TRANSFER,
                )
              }
              className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink"
            >
              <option value={PaymentMethod.CASH}>Kas Tunai (Potong Laci Shift)</option>
              <option value={PaymentMethod.TRANSFER}>Transfer Bank</option>
              <option value={PaymentMethod.QRIS}>QRIS / E-Wallet</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exp-amount" required>
              Nominal (Rp)
            </Label>
            <Input
              id="exp-amount"
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 75000"
              className="font-mono font-bold"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exp-desc" required>
              Keterangan Pengeluaran
            </Label>
            <Input
              id="exp-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Beli es batu & gelas cup 100 pcs"
              required
              minLength={3}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Simpan Pengeluaran
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="sm"
        title="Hapus Catatan Pengeluaran"
        description={
          deleteTarget
            ? `Hapus "${deleteTarget.description}" (${formatCurrency(deleteTarget.amount)})? Arus kas harian akan disesuaikan ulang.`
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
