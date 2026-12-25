'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  Clock,
  CreditCard,
  MessageCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  Table2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Customer,
  DashboardChartsResponse,
  DashboardStatsResponse,
  InsightActionItem,
  InsightPayload,
} from '@ai-coo/shared-types';
import {
  cn,
  formatCompactCurrency,
  formatCurrency,
  formatDateIndonesian,
  formatDateTimeIndonesian,
  formatPhoneNumberIndonesian,
} from '../../../lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button, buttonVariants } from '../../../components/ui/Button';
import { generateInsightAction } from '../../actions/insights';
import { toast } from 'sonner';

interface DashboardClientViewProps {
  stats: DashboardStatsResponse;
  charts7: DashboardChartsResponse | null;
  charts14: DashboardChartsResponse | null;
  charts30: DashboardChartsResponse | null;
  insight: InsightPayload | null;
  customers: Customer[];
}

type ChartRange = 7 | 14 | 30;

export default function DashboardClientView({
  stats,
  charts7,
  charts14,
  charts30,
  insight: initialInsight,
  customers,
}: DashboardClientViewProps) {
  const [range, setRange] = React.useState<ChartRange>(7);
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const [showChartTable, setShowChartTable] = React.useState(false);
  const [insight, setInsight] = React.useState<InsightPayload | null>(initialInsight);
  const [refreshingInsight, setRefreshingInsight] = React.useState(false);

  const activeChart = range === 7 ? charts7 : range === 14 ? charts14 : charts30;
  const trend = activeChart?.revenueTrend ?? [];
  const maxRevenue = Math.max(...trend.map((p) => p.revenue), 1);

  const activePoint =
    selectedIndex !== null && trend[selectedIndex]
      ? trend[selectedIndex]
      : trend.length > 0
        ? trend[trend.length - 1]
        : null;

  const customerMap = React.useMemo(() => {
    const map = new Map<string, Customer>();
    for (const c of customers) {
      map.set(c.id, c);
      map.set(c.name.toLowerCase(), c);
    }
    return map;
  }, [customers]);

  async function handleRefreshInsight() {
    setRefreshingInsight(true);
    const res = await generateInsightAction();
    setRefreshingInsight(false);
    if (res.success && res.insight) {
      setInsight(res.insight);
      toast.success('Ringkasan AI terbaru berhasil dibuat.');
    } else {
      toast.error(res.error || 'Gagal memperbarui ringkasan AI.');
    }
  }

  function resolveActionHref(item: InsightActionItem): { href: string; external?: boolean; label: string } {
    if (item.targetType === 'PRODUCT' || item.targetType === 'INVENTORY') {
      if (item.targetId) {
        return { href: `/products?restock=${encodeURIComponent(item.targetId)}`, label: 'Restok Produk' };
      }
      return { href: `/products?q=${encodeURIComponent(item.targetName)}`, label: 'Buka Produk' };
    }
    if (item.targetType === 'CUSTOMER') {
      const found =
        (item.targetId ? customerMap.get(item.targetId) : undefined) ||
        customerMap.get(item.targetName.toLowerCase());
      const waPhone = formatPhoneNumberIndonesian(found?.phone);
      if (waPhone) {
        const text = encodeURIComponent(
          item.whatsappMessage ||
            `Halo ${item.targetName}, kami dari toko ingin menyapa Anda terkait ${item.action}.`,
        );
        return {
          href: `https://wa.me/${waPhone}?text=${text}`,
          external: true,
          label: 'Kirim WhatsApp',
        };
      }
      return { href: `/customers?q=${encodeURIComponent(item.targetName)}`, label: 'Lihat Pelanggan' };
    }
    return { href: '/insights', label: 'Lihat Detail' };
  }

  const netProfit = stats.netProfit;
  const hasNetProfit = typeof netProfit === 'number';
  const overdueKasbon = stats.overdueKasbon ?? [];
  const criticalCount = stats.criticalStockAlertsCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {formatDateIndonesian(new Date())} (WIB)
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Ringkasan Operasional
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/expenses" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            <Wallet className="h-4 w-4" aria-hidden="true" />
            <span>Catat Pengeluaran</span>
          </Link>
          <Link href="/sales" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Buka Kasir POS</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Omset Hari Ini (WIB)</span>
              <TrendingUp className="h-4 w-4 text-accent-text" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-ink">
              {formatCurrency(stats.todayRevenue ?? 0)}
            </p>
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className="tabular-nums">{stats.todaySalesCount} transaksi hari ini</span>
              <span className="font-mono tabular-nums">
                Total {formatCompactCurrency(stats.totalRevenue)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Laba Bersih Estimasi</span>
              {hasNetProfit && netProfit < 0 ? (
                <TrendingDown className="h-4 w-4 text-danger" aria-hidden="true" />
              ) : (
                <Wallet className="h-4 w-4 text-success" aria-hidden="true" />
              )}
            </div>
            <p
              className={cn(
                'text-2xl font-extrabold font-mono tabular-nums',
                hasNetProfit && netProfit < 0 ? 'text-danger' : 'text-ink',
              )}
            >
              {hasNetProfit ? formatCurrency(netProfit) : 'Belum dihitung'}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-ink-muted">
              <span className="whitespace-nowrap">
                {hasNetProfit
                  ? `Biaya ${formatCompactCurrency(stats.totalExpenses ?? 0)}`
                  : 'Isi harga modal produk'}
              </span>
              {typeof stats.todayExpenses === 'number' &&
                stats.todayExpenses > 0 &&
                stats.todayExpenses !== stats.totalExpenses && (
                  <span className="font-mono text-danger tabular-nums whitespace-nowrap">
                    Hari ini -{formatCompactCurrency(stats.todayExpenses)}
                  </span>
                )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Piutang Kasbon Aktif</span>
              <CreditCard className="h-4 w-4 text-accent-text" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-ink">
              {formatCurrency(stats.unpaidKasbonTotal)}
            </p>
            <div className="flex items-center justify-between text-xs">
              <span className={overdueKasbon.length > 0 ? 'text-danger font-semibold' : 'text-ink-muted'}>
                {overdueKasbon.length > 0
                  ? `${overdueKasbon.length} tagihan jatuh tempo`
                  : `${stats.activeCustomersCount} pelanggan aktif`}
              </span>
              <Link href="/customers" className="font-semibold text-accent-text hover:underline">
                Kelola
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>Peringatan Stok</span>
              <Package
                className={cn(
                  'h-4 w-4',
                  stats.lowStockAlertsCount > 0 ? 'text-danger' : 'text-success',
                )}
                aria-hidden="true"
              />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-ink">
              {stats.lowStockAlertsCount}{' '}
              <span className="text-sm font-sans font-semibold text-ink-muted">produk</span>
            </p>
            <div className="flex items-center justify-between text-xs">
              <span className={criticalCount > 0 ? 'text-danger font-semibold' : 'text-ink-muted'}>
                {criticalCount > 0 ? `${criticalCount} stok kritis/habis` : 'Stok dalam batas aman'}
              </span>
              <Link href="/products" className="font-semibold text-accent-text hover:underline">
                Cek Stok
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle>Tren Pendapatan Harian (WIB)</CardTitle>
              <CardDescription>
                {activeChart ? (
                  <>
                    Total {range} hari:{' '}
                    <span className="font-mono font-bold text-ink tabular-nums">
                      {formatCurrency(activeChart.totalPeriodRevenue)}
                    </span>{' '}
                    ({activeChart.revenueChangePct >= 0 ? '+' : ''}
                    {activeChart.revenueChangePct}% vs periode sebelumnya)
                  </>
                ) : (
                  'Data grafik belum tersedia.'
                )}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-line bg-elevated p-1" role="group" aria-label="Pilih rentang hari">
                {([7, 14, 30] as ChartRange[]).map((days) => (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={range === days}
                    onClick={() => {
                      setRange(days);
                      setSelectedIndex(null);
                    }}
                    className={cn(
                      'min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      range === days
                        ? 'bg-accent text-accent-fg'
                        : 'text-ink-secondary hover:text-ink',
                    )}
                  >
                    {days}H
                  </button>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowChartTable((prev) => !prev)}
                aria-pressed={showChartTable}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{showChartTable ? 'Grafik' : 'Tabel'}</span>
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {trend.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-control bg-elevated p-8 text-center text-sm text-ink-muted">
                Belum ada transaksi tercatat pada rentang {range} hari terakhir.
              </div>
            ) : showChartTable ? (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-left text-xs">
                  <thead className="bg-elevated text-ink-muted border-b border-line">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Tanggal (WIB)</th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">Transaksi</th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">Omset</th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">Pengeluaran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {trend.map((point) => (
                      <tr key={point.date}>
                        <td className="px-3.5 py-2.5 font-medium text-ink">{point.displayDate}</td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-ink-secondary">
                          {point.salesCount}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-ink">
                          {formatCurrency(point.revenue)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-danger">
                          {formatCurrency(point.expenses ?? 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <>
                {activePoint && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-elevated px-4 py-2.5 text-xs">
                    <span className="font-bold text-ink">{activePoint.displayDate}</span>
                    <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                      <span className="text-ink">
                        Omset: <strong>{formatCurrency(activePoint.revenue)}</strong>
                      </span>
                      <span className="text-ink-secondary">{activePoint.salesCount} struk</span>
                      {typeof activePoint.expenses === 'number' && activePoint.expenses > 0 && (
                        <span className="text-danger">
                          Biaya: -{formatCurrency(activePoint.expenses)}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div
                  className="flex h-52 items-end gap-1.5 sm:gap-2 rounded-xl border border-line bg-canvas p-4"
                  role="list"
                  aria-label={`Grafik batang omset ${range} hari`}
                >
                  {trend.map((point, idx) => {
                    const heightPct = Math.max(4, Math.round((point.revenue / maxRevenue) * 100));
                    const isSelected = activePoint?.date === point.date;
                    return (
                      <button
                        key={point.date}
                        type="button"
                        role="listitem"
                        onClick={() => setSelectedIndex(idx)}
                        onFocus={() => setSelectedIndex(idx)}
                        aria-label={`${point.displayDate}: omset ${formatCurrency(point.revenue)}, ${point.salesCount} transaksi`}
                        className="group flex flex-1 h-full flex-col items-center justify-end gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
                      >
                        <div className="flex w-full flex-1 items-end">
                          <span
                            style={{ height: `${heightPct}%` }}
                            className={cn(
                              'w-full rounded-t-md transition-colors',
                              isSelected
                                ? 'bg-accent'
                                : 'bg-line-control/45 group-hover:bg-accent/70',
                            )}
                          />
                        </div>
                        {(range === 7 || idx % (range === 14 ? 2 : 5) === 0 || idx === trend.length - 1) && (
                          <span className="text-[10px] font-mono text-ink-muted truncate max-w-full">
                            {point.displayDate.split(' ')[0].replace(/,$/, '')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle>Tindakan Segera</CardTitle>
            <CardDescription>Status shift kasir aktif &amp; kasbon jatuh tempo</CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-xl border border-line bg-elevated p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                  <Clock className="h-4 w-4 text-accent-text" aria-hidden="true" />
                  Shift Kasir Saat Ini
                </span>
                <Badge variant={stats.activeShift ? 'success' : 'default'}>
                  {stats.activeShift ? 'Terbuka' : 'Belum Dibuka'}
                </Badge>
              </div>

              {stats.activeShift ? (
                <div className="space-y-1 text-xs text-ink-secondary">
                  <p>
                    Kasir: <strong className="text-ink">{stats.activeShift.cashierName}</strong>
                  </p>
                  <p>Buka: {formatDateTimeIndonesian(stats.activeShift.openedAt)}</p>
                  <p>
                    Estimasi Kas Laci:{' '}
                    <strong className="font-mono tabular-nums text-ink">
                      {formatCurrency(stats.activeShift.expectedCash)}
                    </strong>
                  </p>
                  <div className="pt-2">
                    <Link
                      href="/shifts"
                      className="inline-flex items-center gap-1 font-semibold text-accent-text hover:underline"
                    >
                      Lihat Z-Report Shift <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-xs text-ink-muted">
                  <p>Belum ada shift kasir yang dibuka untuk operasional hari ini.</p>
                  <Link
                    href="/sales"
                    className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'w-full' })}
                  >
                    Buka Shift di Kasir POS
                  </Link>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-ink">Kasbon Perlu Ditindaklanjuti</p>
                <Link href="/sales/history" className="text-xs font-semibold text-accent-text hover:underline">
                  Semua
                </Link>
              </div>

              {overdueKasbon.length === 0 ? (
                <p className="rounded-xl border border-line bg-canvas p-3.5 text-xs text-ink-muted">
                  Tidak ada kasbon jatuh tempo saat ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {overdueKasbon.slice(0, 4).map((item) => {
                    const waPhone = formatPhoneNumberIndonesian(item.customerPhone);
                    const waText = encodeURIComponent(
                      `Halo ${item.customerName}, kami ingin mengingatkan tagihan kasbon sebesar ${formatCurrency(item.remainingAmount)}. Terima kasih.`,
                    );
                    return (
                      <div
                        key={item.saleId}
                        className="rounded-xl border border-line bg-canvas p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ink truncate">{item.customerName}</p>
                          <p className="text-[11px] font-mono tabular-nums text-danger font-semibold">
                            {formatCurrency(item.remainingAmount)}
                          </p>
                        </div>
                        {waPhone ? (
                          <a
                            href={`https://wa.me/${waPhone}?text=${waText}`}
                            target="_blank"
                            rel="noreferrer"
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Tagih</span>
                          </a>
                        ) : (
                          <Link
                            href="/sales/history"
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                          >
                            Detail
                          </Link>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Brain className="h-5 w-5 text-accent-text" aria-hidden="true" />
              <CardTitle>Briefing AI COO Terbaru</CardTitle>
              {insight?.source && (
                <Badge variant={insight.source === 'deterministic' ? 'outline' : 'warning'}>
                  {insight.source === 'deterministic' ? 'Analisis Aturan' : 'Analisis AI'}
                </Badge>
              )}
            </div>
            <CardDescription>
              {insight?.generatedAt
                ? `Terakhir diperbarui: ${formatDateTimeIndonesian(insight.generatedAt)}`
                : 'Belum ada analisis tersimpan. Tekan tombol untuk menghasilkan briefing.'}
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={refreshingInsight}
              onClick={handleRefreshInsight}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Perbarui Analisis</span>
            </Button>
            <Link href="/insights" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              <span>Buka Arsip AI</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardHeader>

        <CardContent>
          {!insight ? (
            <div className="rounded-xl border border-dashed border-line-control bg-elevated p-6 text-center text-sm text-ink-muted">
              Belum ada briefing operasional hari ini. Klik &ldquo;Perbarui Analisis&rdquo; untuk
              membuat ringkasan berdasarkan data toko Anda.
            </div>
          ) : (
            <div className="space-y-5">
              <p className="rounded-xl border border-line bg-elevated p-4 text-sm text-ink leading-relaxed">
                {insight.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-danger flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Risiko Terdeteksi
                  </p>
                  {insight.risks.length === 0 ? (
                    <p className="text-xs text-ink-muted">Tidak ada risiko besar terdeteksi.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-ink-secondary list-disc pl-4">
                      {insight.risks.map((risk, i) => (
                        <li key={i}>{risk}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-success flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    Peluang Operasional
                  </p>
                  {insight.opportunities.length === 0 ? (
                    <p className="text-xs text-ink-muted">Belum ada peluang tambahan tercatat.</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-ink-secondary list-disc pl-4">
                      {insight.opportunities.map((opp, i) => (
                        <li key={i}>{opp}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {insight.actionItems.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Tindakan Prioritas Hari Ini
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {insight.actionItems.slice(0, 4).map((item, idx) => {
                      const actionLink = resolveActionHref(item);
                      return (
                        <div
                          key={`${item.targetName}-${idx}`}
                          className="rounded-xl border border-line bg-elevated p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-ink">{item.action}</span>
                              <Badge variant="outline">{item.targetType}</Badge>
                            </div>
                            <p className="text-xs text-ink-secondary leading-relaxed">
                              {item.reason}
                            </p>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-line">
                            <span className="text-xs font-medium text-ink-muted truncate">
                              Target: {item.targetName}
                            </span>
                            {actionLink.external ? (
                              <a
                                href={actionLink.href}
                                target="_blank"
                                rel="noreferrer"
                                className={buttonVariants({ variant: 'primary', size: 'sm' })}
                              >
                                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{actionLink.label}</span>
                              </a>
                            ) : (
                              <Link
                                href={actionLink.href}
                                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                              >
                                <span>{actionLink.label}</span>
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
