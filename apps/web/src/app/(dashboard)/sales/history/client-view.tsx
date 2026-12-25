'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Ban,
  CreditCard,
  Download,
  Eye,
  Printer,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { PaymentMethod, PaymentStatus, Sale, SaleStatus } from '@ai-coo/shared-types';
import {
  escapeCsvCell,
  formatCurrency,
  formatDateTimeIndonesian,
  getWibDateString,
} from '../../../../lib/utils';
import { Card, CardContent } from '../../../../components/ui/Card';
import { Badge } from '../../../../components/ui/Badge';
import { Button, buttonVariants } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Label } from '../../../../components/ui/Label';
import { Drawer } from '../../../../components/ui/Drawer';
import { Modal } from '../../../../components/ui/Modal';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { ReceiptModal } from '../components/ReceiptModal';
import { settleKasbonAction, voidSaleAction } from '../../../actions/sales';
import { toast } from 'sonner';

interface SalesHistoryClientViewProps {
  initialSales: Sale[];
  userRole: string;
  storeName: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  receiptFooter?: string | null;
  cashierName: string;
}

type DateFilter = 'ALL' | 'TODAY' | '7D' | '30D';
type StatusFilter = 'ALL' | 'COMPLETED' | 'UNPAID_KASBON' | 'VOIDED';

export default function SalesHistoryClientView({
  initialSales,
  userRole,
  storeName,
  storeAddress,
  storePhone,
  receiptFooter,
  cashierName,
}: SalesHistoryClientViewProps) {
  const [sales, setSales] = React.useState<Sale[]>(initialSales);
  const [search, setSearch] = React.useState('');
  const [dateFilter, setDateFilter] = React.useState<DateFilter>('ALL');
  const [methodFilter, setMethodFilter] = React.useState<string>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('ALL');

  const [selectedSale, setSelectedSale] = React.useState<Sale | null>(null);
  const [receiptSale, setReceiptSale] = React.useState<Sale | null>(null);

  const [voidModalOpen, setVoidModalOpen] = React.useState(false);
  const [voidReason, setVoidReason] = React.useState('');
  const [settleModalOpen, setSettleModalOpen] = React.useState(false);
  const [settleAmount, setSettleAmount] = React.useState('');
  const [settleMethod, setSettleMethod] = React.useState<PaymentMethod>(PaymentMethod.CASH);
  const [settleNotes, setSettleNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);

  const isOwner = userRole === 'OWNER';

  const todayWib = React.useMemo(() => getWibDateString(new Date()), []);
  const date7dCutoff = React.useMemo(
    () => getWibDateString(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)),
    [],
  );
  const date30dCutoff = React.useMemo(
    () => getWibDateString(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    [],
  );

  const filteredSales = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      const saleDayWib = getWibDateString(s.date);
      if (dateFilter === 'TODAY' && saleDayWib !== todayWib) return false;
      if (dateFilter === '7D' && saleDayWib < date7dCutoff) return false;
      if (dateFilter === '30D' && saleDayWib < date30dCutoff) return false;

      if (methodFilter !== 'ALL' && s.paymentMethod !== methodFilter) return false;

      if (statusFilter === 'VOIDED' && s.status !== SaleStatus.VOIDED) return false;
      if (statusFilter === 'COMPLETED' && s.status === SaleStatus.VOIDED) return false;
      if (
        statusFilter === 'UNPAID_KASBON' &&
        (s.status === SaleStatus.VOIDED || s.paymentStatus === PaymentStatus.PAID)
      ) {
        return false;
      }

      if (!q) return true;
      return (
        (s.receiptNumber && s.receiptNumber.toLowerCase().includes(q)) ||
        s.id.toLowerCase().includes(q) ||
        (s.customer?.name && s.customer.name.toLowerCase().includes(q)) ||
        (s.items || []).some((i) => i.product?.name?.toLowerCase().includes(q))
      );
    });
  }, [sales, search, dateFilter, methodFilter, statusFilter, todayWib, date7dCutoff, date30dCutoff]);

  const completedSales = filteredSales.filter((s) => s.status !== SaleStatus.VOIDED);
  const totalRevenue = completedSales.reduce((sum, s) => sum + s.amount, 0);
  const totalUnpaidKasbon = completedSales.reduce((sum, s) => {
    if (s.paymentStatus === PaymentStatus.PAID) return sum;
    return sum + Math.max(0, s.amount - (s.paidAmount ?? 0));
  }, 0);

  function handleExportCsv() {
    const headers = [
      'No Struk',
      'Tanggal (WIB)',
      'Pelanggan',
      'Kasir',
      'Metode',
      'Status Transaksi',
      'Status Pembayaran',
      'Subtotal',
      'Diskon',
      'Pajak',
      'Total',
      'Terbayar',
      'Catatan',
    ];
    const rows = filteredSales.map((s) => [
      s.receiptNumber || s.id.slice(0, 8).toUpperCase(),
      formatDateTimeIndonesian(s.date),
      s.customer?.name || 'Pembeli Umum',
      s.cashierName || '-',
      s.paymentMethod,
      s.status || 'COMPLETED',
      s.paymentStatus || 'PAID',
      s.subtotalAmount ?? s.amount,
      s.discountAmount ?? 0,
      s.taxAmount ?? 0,
      s.amount,
      s.paidAmount ?? s.amount,
      s.notes || '',
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\r\n');

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `riwayat-penjualan-${todayWib}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleVoidSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSale) return;
    if (voidReason.trim().length < 3) {
      toast.error('Alasan pembatalan minimal 3 karakter.');
      return;
    }

    setSubmitting(true);
    const res = await voidSaleAction(selectedSale.id, voidReason.trim());
    setSubmitting(false);

    if (res.success && res.sale) {
      setSales((prev) => prev.map((s) => (s.id === res.sale!.id ? res.sale! : s)));
      setSelectedSale(res.sale);
      setVoidModalOpen(false);
      setVoidReason('');
      toast.success('Transaksi berhasil dibatalkan dan stok dikembalikan.');
    } else {
      toast.error(res.error || 'Gagal membatalkan transaksi.');
    }
  }

  async function handleSettleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSale) return;
    const numeric = Number(settleAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error('Nominal pembayaran harus lebih dari 0.');
      return;
    }

    setSubmitting(true);
    const res = await settleKasbonAction(
      selectedSale.id,
      numeric,
      settleMethod,
      settleNotes.trim() || undefined,
    );
    setSubmitting(false);

    if (res.success && res.sale) {
      setSales((prev) => prev.map((s) => (s.id === res.sale!.id ? res.sale! : s)));
      setSelectedSale(res.sale);
      setSettleModalOpen(false);
      setSettleAmount('');
      setSettleNotes('');
      toast.success('Pembayaran kasbon berhasil dicatat.');
    } else {
      toast.error(res.error || 'Gagal mencatat pelunasan kasbon.');
    }
  }

  const remainingForSelected = selectedSale
    ? Math.max(0, selectedSale.amount - (selectedSale.paidAmount ?? 0))
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Riwayat Transaksi
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Daftar transaksi POS, pelunasan kasbon, cetak ulang struk, dan pembatalan (void).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={filteredSales.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </Button>
          <Link href="/sales" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Transaksi Baru</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Total Transaksi Selesai</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-ink">
              {completedSales.length} struk
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Total Nilai Penjualan</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-ink">
              {formatCurrency(totalRevenue)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Sisa Kasbon Belum Lunas</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-accent-text">
              {formatCurrency(totalUnpaidKasbon)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                id="history-search"
                name="historySearch"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari no struk, pelanggan, produk..."
                className="pl-10"
              />
            </div>

            <select
              id="history-date-filter"
              name="dateFilter"
              aria-label="Filter rentang tanggal WIB"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilter)}
              className="h-11 min-h-[44px] rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Tanggal</option>
              <option value="TODAY">Hari Ini (WIB)</option>
              <option value="7D">7 Hari Terakhir</option>
              <option value="30D">30 Hari Terakhir</option>
            </select>

            <select
              id="history-method-filter"
              name="methodFilter"
              aria-label="Filter metode pembayaran"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="h-11 min-h-[44px] rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Metode</option>
              <option value="CASH">Tunai</option>
              <option value="QRIS">QRIS</option>
              <option value="TRANSFER">Transfer</option>
              <option value="KASBON">Kasbon</option>
            </select>

            <select
              id="history-status-filter"
              name="statusFilter"
              aria-label="Filter status transaksi"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="h-11 min-h-[44px] rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="ALL">Semua Status</option>
              <option value="COMPLETED">Selesai</option>
              <option value="UNPAID_KASBON">Kasbon Belum Lunas</option>
              <option value="VOIDED">Dibatalkan (Void)</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {filteredSales.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi sesuai filter"
          description="Ubah kriteria pencarian atau buat transaksi baru melalui Kasir POS."
          actionLabel="Buka Kasir POS"
          actionHref="/sales"
        />
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-elevated text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Struk &amp; Waktu (WIB)</th>
                  <th className="px-4 py-3 font-semibold">Pelanggan</th>
                  <th className="px-4 py-3 font-semibold">Metode</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredSales.map((sale) => {
                  const isVoid = sale.status === SaleStatus.VOIDED;
                  const isUnpaid = !isVoid && sale.paymentStatus !== PaymentStatus.PAID;
                  return (
                    <tr key={sale.id} className="hover:bg-elevated/60 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-ink">
                          {sale.receiptNumber || sale.id.slice(0, 8).toUpperCase()}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {formatDateTimeIndonesian(sale.date)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">
                          {sale.customer?.name || 'Pembeli Umum'}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {(sale.items || []).length} baris item
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{sale.paymentMethod}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {isVoid ? (
                          <Badge variant="destructive">Void</Badge>
                        ) : isUnpaid ? (
                          <Badge variant="warning">
                            {sale.paymentStatus === PaymentStatus.PARTIAL ? 'Cicilan' : 'Kasbon'}
                          </Badge>
                        ) : (
                          <Badge variant="success">Lunas</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-ink">
                        <span className={isVoid ? 'line-through text-ink-muted' : ''}>
                          {formatCurrency(sale.amount)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedSale(sale)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Detail</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {filteredSales.map((sale) => {
              const isVoid = sale.status === SaleStatus.VOIDED;
              const isUnpaid = !isVoid && sale.paymentStatus !== PaymentStatus.PAID;
              return (
                <Card key={sale.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-ink">
                          {sale.receiptNumber || sale.id.slice(0, 8).toUpperCase()}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {formatDateTimeIndonesian(sale.date)}
                        </p>
                      </div>
                      {isVoid ? (
                        <Badge variant="destructive">Void</Badge>
                      ) : isUnpaid ? (
                        <Badge variant="warning">Belum Lunas</Badge>
                      ) : (
                        <Badge variant="success">Lunas</Badge>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-secondary">
                        {sale.customer?.name || 'Pembeli Umum'} ({sale.paymentMethod})
                      </span>
                      <span className="font-mono text-sm font-extrabold tabular-nums text-ink">
                        {formatCurrency(sale.amount)}
                      </span>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      className="w-full"
                      onClick={() => setSelectedSale(sale)}
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      <span>Lihat Detail Transaksi</span>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <Drawer
        isOpen={Boolean(selectedSale)}
        onClose={() => setSelectedSale(null)}
        title={
          selectedSale
            ? `Detail ${selectedSale.receiptNumber || selectedSale.id.slice(0, 8).toUpperCase()}`
            : 'Detail Transaksi'
        }
        description={selectedSale ? formatDateTimeIndonesian(selectedSale.date) : undefined}
      >
        {selectedSale && (
          <div className="space-y-5 text-xs">
            <div className="rounded-xl border border-line bg-elevated p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-ink-muted">Pelanggan</span>
                <span className="font-semibold text-ink">
                  {selectedSale.customer?.name || 'Pembeli Umum'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Metode Pembayaran</span>
                <span className="font-semibold text-ink">{selectedSale.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Status</span>
                <span className="font-semibold text-ink">
                  {selectedSale.status === SaleStatus.VOIDED
                    ? 'Dibatalkan (Void)'
                    : selectedSale.paymentStatus || 'PAID'}
                </span>
              </div>
              {selectedSale.voidReason && (
                <div className="pt-2 border-t border-line text-danger">
                  Alasan Void: {selectedSale.voidReason}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="font-bold text-ink">Rincian Produk</p>
              <div className="rounded-xl border border-line divide-y divide-line">
                {(selectedSale.items || []).map((item, idx) => (
                  <div key={item.id || idx} className="p-3 flex justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{item.product?.name || 'Produk'}</p>
                      <p className="text-ink-muted font-mono tabular-nums">
                        {item.quantity} x {formatCurrency(item.priceAtSale)}
                      </p>
                    </div>
                    <p className="font-mono font-bold tabular-nums text-ink">
                      {formatCurrency(item.quantity * item.priceAtSale)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-line bg-elevated p-4 space-y-1.5 font-mono tabular-nums">
              {selectedSale.discountAmount && selectedSale.discountAmount > 0 ? (
                <div className="flex justify-between text-success">
                  <span>Diskon</span>
                  <span>-{formatCurrency(selectedSale.discountAmount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-sm font-extrabold text-ink">
                <span>Total</span>
                <span>{formatCurrency(selectedSale.amount)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Sudah Dibayar</span>
                <span>{formatCurrency(selectedSale.paidAmount ?? 0)}</span>
              </div>
              {remainingForSelected > 0 && selectedSale.status !== SaleStatus.VOIDED && (
                <div className="flex justify-between text-danger font-bold pt-1 border-t border-line">
                  <span>Sisa Kasbon</span>
                  <span>{formatCurrency(remainingForSelected)}</span>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-line">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => setReceiptSale(selectedSale)}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>Cetak / Kirim Struk</span>
              </Button>

              {selectedSale.status !== SaleStatus.VOIDED && remainingForSelected > 0 && (
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => {
                    setSettleAmount(String(remainingForSelected));
                    setSettleModalOpen(true);
                  }}
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  <span>Catat Pelunasan Kasbon</span>
                </Button>
              )}

              {isOwner && selectedSale.status !== SaleStatus.VOIDED && (
                <Button
                  variant="danger"
                  className="w-full"
                  onClick={() => setVoidModalOpen(true)}
                >
                  <Ban className="h-4 w-4" aria-hidden="true" />
                  <span>Batalkan Transaksi (Void)</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        isOpen={settleModalOpen}
        onClose={() => setSettleModalOpen(false)}
        title="Catat Pelunasan Kasbon"
        description={`Sisa piutang saat ini: ${formatCurrency(remainingForSelected)}`}
      >
        <form onSubmit={handleSettleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="settle-amount" required>
              Nominal Pembayaran (Rp)
            </Label>
            <Input
              id="settle-amount"
              type="number"
              min={1}
              max={remainingForSelected}
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              className="font-mono font-bold"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settle-method" required>
              Metode Penerimaan
            </Label>
            <select
              id="settle-method"
              value={settleMethod}
              onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
              className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink"
            >
              <option value={PaymentMethod.CASH}>Tunai (Masuk Laci Shift)</option>
              <option value={PaymentMethod.QRIS}>QRIS</option>
              <option value={PaymentMethod.TRANSFER}>Transfer Bank</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settle-notes">Catatan (Opsional)</Label>
            <Input
              id="settle-notes"
              value={settleNotes}
              onChange={(e) => setSettleNotes(e.target.value)}
              placeholder="Contoh: Cicilan tahap 1"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setSettleModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Simpan Pembayaran
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={voidModalOpen}
        onClose={() => setVoidModalOpen(false)}
        title="Batalkan Transaksi (Void)"
        description="Stok barang akan dikembalikan otomatis dan piutang kasbon terkait akan dibatalkan."
      >
        <form onSubmit={handleVoidSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="void-reason" required>
              Alasan Pembatalan
            </Label>
            <Input
              id="void-reason"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Contoh: Salah input jumlah item"
              required
              minLength={3}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setVoidModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="danger" loading={submitting}>
              Konfirmasi Void
            </Button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        isOpen={Boolean(receiptSale)}
        onClose={() => setReceiptSale(null)}
        sale={receiptSale}
        storeName={storeName}
        storeAddress={storeAddress}
        storePhone={storePhone}
        receiptFooter={receiptFooter}
        cashierName={cashierName}
      />
    </div>
  );
}
