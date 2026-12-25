'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Search,
  ArrowLeft,
  Receipt,
  Calendar,
  CreditCard,
  Banknote,
  QrCode,
  Clock,
  X,
  Eye,
  AlertTriangle,
  FileSpreadsheet,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '../../../../components/ui/Card';
import { Button } from '../../../../components/ui/Button';
import { Input } from '../../../../components/ui/Input';
import { Badge } from '../../../../components/ui/Badge';
import { Modal } from '../../../../components/ui/Modal';
import { EmptyState } from '../../../../components/ui/EmptyState';
import { formatCurrency, formatDateTimeIndonesian } from '../../../../lib/utils';
import { settleKasbonAction, voidSaleAction } from '../../../actions/sales';
import { toast } from 'sonner';
import { PaymentMethod, PaymentStatus, Sale, SaleStatus } from '@ai-coo/shared-types';

type DatePreset = 'TODAY' | 'YESTERDAY' | '7DAYS' | 'MONTH' | 'ALL';

interface SalesHistoryClientViewProps {
  initialSales: Sale[];
}

export default function SalesHistoryClientView({ initialSales }: SalesHistoryClientViewProps) {
  const [sales, setSales] = React.useState<Sale[]>(initialSales);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [datePreset, setDatePreset] = React.useState<DatePreset>('ALL');
  const [selectedMethod, setSelectedMethod] = React.useState<string>('ALL');

  const [activeSale, setActiveSale] = React.useState<Sale | null>(null);

  // Real Void confirmation dialog
  const [saleToVoid, setSaleToVoid] = React.useState<Sale | null>(null);
  const [voidReason, setVoidReason] = React.useState('');
  const [voiding, setVoiding] = React.useState(false);

  // Real Kasbon settlement modal
  const [kasbonSale, setKasbonSale] = React.useState<Sale | null>(null);
  const [settleAmount, setSettleAmount] = React.useState('');
  const [settleMethod, setSettleMethod] = React.useState<PaymentMethod>(PaymentMethod.CASH);
  const [settling, setSettling] = React.useState(false);

  const filteredSales = React.useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysStart = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    return sales.filter((s) => {
      const saleDate = new Date(s.date);

      if (datePreset === 'TODAY' && saleDate < todayStart) return false;
      if (datePreset === 'YESTERDAY' && (saleDate < yesterdayStart || saleDate >= todayStart)) {
        return false;
      }
      if (datePreset === '7DAYS' && saleDate < sevenDaysStart) return false;
      if (datePreset === 'MONTH' && saleDate < monthStart) return false;

      if (selectedMethod !== 'ALL' && s.paymentMethod !== selectedMethod) return false;

      const q = searchQuery.toLowerCase();
      const matchCustomer = (s.customer?.name || 'walk-in').toLowerCase().includes(q);
      const matchId = s.id.toLowerCase().includes(q) || `trx-${s.id.slice(0, 8)}`.includes(q);

      return matchCustomer || matchId;
    });
  }, [sales, datePreset, selectedMethod, searchQuery]);

  const completedSales = React.useMemo(
    () => filteredSales.filter((s) => s.status !== SaleStatus.VOIDED),
    [filteredSales],
  );

  const totalRevenue = React.useMemo(
    () => completedSales.reduce((sum, s) => sum + Number(s.amount || 0), 0),
    [completedSales],
  );

  const averageBasket = React.useMemo(
    () => (completedSales.length > 0 ? totalRevenue / completedSales.length : 0),
    [completedSales, totalRevenue],
  );

  async function handleConfirmVoid(e: React.FormEvent) {
    e.preventDefault();
    if (!saleToVoid || voidReason.trim().length < 3) return;

    setVoiding(true);
    const res = await voidSaleAction(saleToVoid.id, voidReason.trim());
    if (res.success && res.sale) {
      setSales((prev) => prev.map((s) => (s.id === saleToVoid.id ? res.sale! : s)));
      if (activeSale?.id === saleToVoid.id) {
        setActiveSale(res.sale);
      }
      setSaleToVoid(null);
      setVoidReason('');
      toast.success('Transaksi dibatalkan (Void) dan stok produk telah dikembalikan secara atomik.');
    } else {
      toast.error(res.error || 'Gagal membatalkan transaksi');
    }
    setVoiding(false);
  }

  async function handleConfirmSettleKasbon(e: React.FormEvent) {
    e.preventDefault();
    if (!kasbonSale) return;
    const numericAmount = parseFloat(settleAmount);
    if (!numericAmount || numericAmount <= 0) return;

    setSettling(true);
    const res = await settleKasbonAction(kasbonSale.id, numericAmount, settleMethod);
    if (res.success && res.sale) {
      setSales((prev) => prev.map((s) => (s.id === kasbonSale.id ? res.sale! : s)));
      if (activeSale?.id === kasbonSale.id) {
        setActiveSale(res.sale);
      }
      setKasbonSale(null);
      setSettleAmount('');
      toast.success('Pembayaran pelunasan kasbon berhasil dicatat!');
    } else {
      toast.error(res.error || 'Gagal mencatat pelunasan kasbon');
    }
    setSettling(false);
  }

  function handleExportCsv() {
    if (filteredSales.length === 0) {
      toast.error('Tidak ada data penjualan untuk diekspor');
      return;
    }

    const headers = [
      'ID Transaksi',
      'Waktu (WIB)',
      'Pelanggan',
      'Metode Bayar',
      'Status',
      'Status Bayar',
      'Jumlah Item',
      'Total (IDR)',
    ];
    const rows = filteredSales.map((s) => [
      `TRX-${s.id.slice(0, 8).toUpperCase()}`,
      `"${formatDateTimeIndonesian(s.date)}"`,
      `"${s.customer?.name || 'Walk-in'}"`,
      s.paymentMethod,
      s.status || SaleStatus.COMPLETED,
      s.paymentStatus || PaymentStatus.PAID,
      s.items?.length || 0,
      s.amount,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Laporan_Penjualan_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Data transaksi berhasil diekspor ke CSV.');
  }

  const getMethodBadge = (method: PaymentMethod | string) => {
    switch (method) {
      case PaymentMethod.CASH:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Banknote className="h-3 w-3" /> Tunai
          </span>
        );
      case PaymentMethod.QRIS:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <QrCode className="h-3 w-3" /> QRIS
          </span>
        );
      case PaymentMethod.TRANSFER:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <CreditCard className="h-3 w-3" /> Transfer
          </span>
        );
      case PaymentMethod.KASBON:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <Clock className="h-3 w-3" /> Kasbon
          </span>
        );
      default:
        return <Badge variant="outline">{method}</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Link href="/sales">
            <button
              type="button"
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer"
              aria-label="Kembali ke Kasir"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Riwayat &amp; Audit Transaksi
              </h2>
              <span className="hidden sm:inline-flex rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-300 border border-slate-700">
                Audit Trail
              </span>
            </div>
            <p className="text-slate-400 text-xs sm:text-sm mt-1">
              Catatan transaksi permanen, pelunasan kasbon, dan pembatalan (void) dengan pengembalian stok otomatis.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv} className="gap-2 text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            <span>Ekspor CSV</span>
          </Button>
          <Link href="/sales">
            <Button variant="primary" size="sm" className="gap-1.5 text-xs font-bold">
              <Receipt className="h-4 w-4" />
              <span>Buka Kasir</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary KPI Micro Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 bg-slate-900/60">
          <p className="text-xs font-semibold text-slate-400">Transaksi Aktif</p>
          <p className="text-xl sm:text-2xl font-black text-white mt-1 tabular-nums">
            {completedSales.length}{' '}
            <span className="text-xs font-normal text-slate-400">struk</span>
          </p>
        </Card>

        <Card className="p-4 bg-slate-900/60">
          <p className="text-xs font-semibold text-slate-400">Total Omset Aktif</p>
          <p className="text-xl sm:text-2xl font-black text-amber-400 mt-1 tabular-nums">
            {formatCurrency(totalRevenue)}
          </p>
        </Card>

        <Card className="p-4 bg-slate-900/60">
          <p className="text-xs font-semibold text-slate-400">Rata-rata Keranjang (AOV)</p>
          <p className="text-xl sm:text-2xl font-black text-emerald-400 mt-1 tabular-nums">
            {formatCurrency(averageBasket)}
          </p>
        </Card>
      </div>

      {/* Filters Bar */}
      <Card className="p-4 bg-slate-900/60 border-slate-800 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Cari ID struk (#TRX-...) atau nama pelanggan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-11 bg-slate-950/70 border-slate-800 text-xs sm:text-sm rounded-xl"
            />
          </div>

          <div className="w-full md:w-56">
            <select
              aria-label="Filter Metode Pembayaran"
              value={selectedMethod}
              onChange={(e) => setSelectedMethod(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
            >
              <option value="ALL">Semua Metode Pembayaran</option>
              <option value={PaymentMethod.CASH}>Tunai (Cash)</option>
              <option value={PaymentMethod.QRIS}>QRIS</option>
              <option value={PaymentMethod.TRANSFER}>Transfer Bank</option>
              <option value={PaymentMethod.KASBON}>Kasbon</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 shrink-0 flex items-center gap-1">
            <Calendar className="h-3 w-3" /> Periode:
          </span>
          {(
            [
              { id: 'ALL', label: 'Semua Waktu' },
              { id: 'TODAY', label: 'Hari Ini' },
              { id: 'YESTERDAY', label: 'Kemarin' },
              { id: '7DAYS', label: '7 Hari Terakhir' },
              { id: 'MONTH', label: 'Bulan Ini' },
            ] as const
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setDatePreset(preset.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                datePreset === preset.id
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-950/50 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Ledger Table */}
      <Card className="overflow-hidden rounded-3xl border-slate-800/80 bg-slate-900/50">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-950/60 border-b border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Waktu Transaksi</th>
                <th className="px-5 py-3.5">No. Struk</th>
                <th className="px-5 py-3.5">Pelanggan</th>
                <th className="px-5 py-3.5">Metode &amp; Status</th>
                <th className="px-5 py-3.5">Item</th>
                <th className="px-5 py-3.5 text-right">Total Tagihan</th>
                <th className="px-5 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <EmptyState
                      icon={Receipt}
                      title="Tidak Ada Riwayat Transaksi"
                      description="Tidak ditemukan data transaksi yang sesuai dengan filter saat ini."
                      actionLabel={sales.length === 0 ? 'Buka Kasir Sekarang' : 'Reset Filter'}
                      onAction={() => {
                        setDatePreset('ALL');
                        setSelectedMethod('ALL');
                        setSearchQuery('');
                      }}
                      actionHref={sales.length === 0 ? '/sales' : undefined}
                    />
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => {
                  const serialId = `#TRX-${sale.id.slice(0, 8).toUpperCase()}`;
                  const isVoided = sale.status === SaleStatus.VOIDED;
                  const isUnpaidKasbon =
                    !isVoided &&
                    sale.paymentMethod === PaymentMethod.KASBON &&
                    sale.paymentStatus !== PaymentStatus.PAID;
                  const remainingKasbon = Math.max(
                    Number(sale.amount || 0) - Number(sale.paidAmount || 0),
                    0,
                  );

                  return (
                    <tr
                      key={sale.id}
                      className={`hover:bg-slate-800/30 transition-colors cursor-pointer ${
                        isVoided ? 'opacity-60' : ''
                      }`}
                      onClick={() => setActiveSale(sale)}
                    >
                      <td className="px-5 py-3.5 text-xs text-slate-300 font-mono whitespace-nowrap">
                        {formatDateTimeIndonesian(sale.date)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-amber-400">
                        {serialId}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-white">
                        {sale.customer?.name || (
                          <span className="text-slate-400 italic text-xs font-normal">
                            Pelanggan Umum
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {getMethodBadge(sale.paymentMethod)}
                          {isVoided && <Badge variant="destructive">VOID</Badge>}
                          {isUnpaidKasbon && (
                            <Badge variant="warning">
                              Sisa {formatCurrency(remainingKasbon)}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {sale.items?.length || 0} macam
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right font-black tabular-nums ${
                          isVoided ? 'line-through text-slate-400' : 'text-amber-400'
                        }`}
                      >
                        {formatCurrency(sale.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveSale(sale)}
                            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                            aria-label="Lihat Rincian Struk"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {isUnpaidKasbon && (
                            <button
                              type="button"
                              onClick={() => {
                                setKasbonSale(sale);
                                setSettleAmount(remainingKasbon.toString());
                                setSettleMethod(PaymentMethod.CASH);
                              }}
                              className="p-2 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                              aria-label="Lunasi Kasbon"
                              title="Catat Pelunasan Kasbon"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                          )}
                          {!isVoided && (
                            <button
                              type="button"
                              onClick={() => {
                                setSaleToVoid(sale);
                                setVoidReason('');
                              }}
                              className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                              aria-label="Batalkan / Void Transaksi"
                              title="Batalkan / Void Transaksi"
                            >
                              <AlertTriangle className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Slide-over Itemized Drawer */}
      {activeSale && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            onClick={() => setActiveSale(null)}
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
          />

          <div className="relative w-full max-w-md bg-slate-900 border-l border-slate-800 p-6 shadow-2xl z-10 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-6">
              <div className="flex items-start justify-between pb-4 border-b border-slate-800">
                <div>
                  <span className="text-[10px] font-mono text-amber-400 font-bold uppercase tracking-wider">
                    Detail Struk Penjualan
                  </span>
                  <h3 className="text-xl font-black text-white font-mono mt-0.5">
                    #TRX-{activeSale.id.slice(0, 8).toUpperCase()}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {formatDateTimeIndonesian(activeSale.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSale(null)}
                  className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                  aria-label="Tutup Rincian"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Nama Pelanggan:</span>
                  <span className="text-white font-bold">
                    {activeSale.customer?.name || 'Pelanggan Umum (Walk-in)'}
                  </span>
                </div>
                {activeSale.customer?.phone && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Kontak:</span>
                    <span className="text-slate-200 font-mono">{activeSale.customer.phone}</span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1 border-t border-slate-800">
                  <span className="text-slate-400">Metode Bayar:</span>
                  {getMethodBadge(activeSale.paymentMethod)}
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Terbayar:</span>
                  <span className="text-white font-mono tabular-nums">
                    {formatCurrency(activeSale.paidAmount ?? 0)}
                  </span>
                </div>
                {activeSale.status === SaleStatus.VOIDED && (
                  <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 mt-2">
                    <p className="font-bold">Transaksi Dibatalkan (VOID)</p>
                    {activeSale.voidReason && <p className="mt-0.5">Alasan: {activeSale.voidReason}</p>}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Rincian Barang Terjual ({activeSale.items?.length || 0} item)
                </h4>
                <div className="space-y-2">
                  {activeSale.items?.map((it, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-950/40 border border-slate-800 text-xs"
                    >
                      <div>
                        <p className="font-bold text-white">
                          {it.product?.name || `Produk #${it.productId?.slice(0, 6) || 'Item'}`}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {it.quantity} x {formatCurrency(it.priceAtSale)}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-amber-400 tabular-nums">
                        {formatCurrency(it.quantity * it.priceAtSale)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {activeSale.notes && (
                <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800 text-xs text-slate-300">
                  <span className="font-bold text-slate-400 block mb-1">Catatan Transaksi:</span>
                  {activeSale.notes}
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-slate-800 space-y-3">
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Total Transaksi
                </span>
                <span className="text-2xl font-black text-amber-400 tabular-nums">
                  {formatCurrency(activeSale.amount)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="w-full text-xs"
                >
                  Cetak Ulang
                </Button>
                {activeSale.status !== SaleStatus.VOIDED && (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setSaleToVoid(activeSale);
                      setVoidReason('');
                    }}
                    className="w-full text-xs font-bold"
                  >
                    Void Transaksi
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Real Void Confirmation Modal */}
      <Modal
        isOpen={Boolean(saleToVoid)}
        onClose={() => setSaleToVoid(null)}
        title="Konfirmasi Pembatalan Transaksi (Void)"
        description="Transaksi akan ditandai VOID di database, stok barang dikembalikan otomatis, dan saldo pelanggan disesuaikan."
        maxWidth="sm"
      >
        <form onSubmit={handleConfirmVoid} className="space-y-4">
          {saleToVoid && (
            <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs space-y-1 font-mono">
              <p className="font-bold text-red-300">
                Struk #TRX-{saleToVoid.id.slice(0, 8).toUpperCase()}
              </p>
              <p className="text-slate-200">Total: {formatCurrency(saleToVoid.amount)}</p>
              <p className="text-slate-300">Pelanggan: {saleToVoid.customer?.name || 'Walk-in'}</p>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="voidReason" className="text-xs font-semibold text-slate-300">
              Alasan Pembatalan (Wajib)
            </label>
            <Input
              id="voidReason"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Contoh: Salah input jumlah barang"
              minLength={3}
              required
              autoFocus
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSaleToVoid(null)}
              disabled={voiding}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={voiding}
              disabled={voidReason.trim().length < 3 || voiding}
              className="flex-2 font-bold"
            >
              Ya, Batalkan Transaksi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Kasbon Settlement Modal */}
      <Modal
        isOpen={Boolean(kasbonSale)}
        onClose={() => setKasbonSale(null)}
        title="Catat Pelunasan Kasbon"
        description={
          kasbonSale
            ? `Pelanggan: ${kasbonSale.customer?.name || '-'} | Total: ${formatCurrency(kasbonSale.amount)}`
            : ''
        }
        maxWidth="sm"
      >
        <form onSubmit={handleConfirmSettleKasbon} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="settleAmount" className="text-xs font-semibold text-slate-300">
              Nominal Diterima (Rp)
            </label>
            <Input
              id="settleAmount"
              type="number"
              min={1}
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="settleMethod" className="text-xs font-semibold text-slate-300">
              Metode Pembayaran Pelunasan
            </label>
            <select
              id="settleMethod"
              value={settleMethod}
              onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
              className="w-full h-11 px-3 rounded-xl bg-slate-950/70 border border-slate-700 text-sm text-white"
            >
              <option value={PaymentMethod.CASH}>Tunai</option>
              <option value={PaymentMethod.QRIS}>QRIS</option>
              <option value={PaymentMethod.TRANSFER}>Transfer Bank</option>
            </select>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setKasbonSale(null)}
              disabled={settling}
              className="flex-1"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={settling}
              className="flex-2 font-bold"
            >
              Simpan Pelunasan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
