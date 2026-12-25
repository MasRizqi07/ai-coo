'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Circle,
  MessageCircle,
  RefreshCw,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  ActionExecutionStatus,
  Customer,
  FastMovingProductStat,
  InsightActionItem,
  InsightPayload,
} from '@ai-coo/shared-types';
import {
  cn,
  formatCurrency,
  formatDateTimeIndonesian,
  formatPhoneNumberIndonesian,
} from '../../../lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button, buttonVariants } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import {
  generateInsightAction,
  updateInsightActionStatusAction,
} from '../../actions/insights';
import { toast } from 'sonner';

interface InsightsClientViewProps {
  initialInsight: InsightPayload | null;
  initialHistory: InsightPayload[];
  fastMovingProducts: FastMovingProductStat[];
  customers: Customer[];
}

export default function InsightsClientView({
  initialInsight,
  initialHistory,
  fastMovingProducts,
  customers,
}: InsightsClientViewProps) {
  const [history, setHistory] = React.useState<InsightPayload[]>(initialHistory);
  const [selectedInsight, setSelectedInsight] = React.useState<InsightPayload | null>(
    initialInsight || initialHistory[0] || null,
  );
  const [generating, setGenerating] = React.useState(false);
  const [updatingIdx, setUpdatingIdx] = React.useState<number | null>(null);

  const customerMap = React.useMemo(() => {
    const map = new Map<string, Customer>();
    for (const c of customers) {
      map.set(c.id, c);
      map.set(c.name.toLowerCase(), c);
    }
    return map;
  }, [customers]);

  async function handleGenerate() {
    setGenerating(true);
    const res = await generateInsightAction();
    setGenerating(false);
    if (res.success && res.insight) {
      setSelectedInsight(res.insight);
      setHistory((prev) => [res.insight!, ...prev.filter((item) => item.id !== res.insight!.id)]);
      toast.success('Analisis AI terbaru berhasil dihasilkan.');
    } else {
      toast.error(res.error || 'Gagal menghasilkan analisis AI.');
    }
  }

  async function handleToggleStatus(idx: number, nextStatus: ActionExecutionStatus) {
    if (!selectedInsight?.id) {
      toast.error('Briefing ini belum memiliki ID tersimpan di server.');
      return;
    }

    setUpdatingIdx(idx);
    const res = await updateInsightActionStatusAction(selectedInsight.id, idx, nextStatus);
    setUpdatingIdx(null);

    if (!res.success) {
      toast.error(res.error || 'Gagal memperbarui status tindakan.');
      return;
    }

    const updateList = (insight: InsightPayload): InsightPayload => ({
      ...insight,
      actionItems: insight.actionItems.map((item, i) =>
        i === idx
          ? {
              ...item,
              executionStatus: nextStatus,
              completedAt:
                nextStatus === ActionExecutionStatus.COMPLETED ? new Date().toISOString() : null,
            }
          : item,
      ),
    });

    setSelectedInsight((prev) => (prev ? updateList(prev) : prev));
    setHistory((prev) =>
      prev.map((item) => (item.id === selectedInsight.id ? updateList(item) : item)),
    );
    toast.success(
      nextStatus === ActionExecutionStatus.COMPLETED
        ? 'Tindakan ditandai selesai.'
        : nextStatus === ActionExecutionStatus.DISMISSED
          ? 'Tindakan diabaikan.'
          : 'Status tindakan dikembalikan ke tertunda.',
    );
  }

  function resolveActionTarget(item: InsightActionItem): { href: string; external?: boolean; label: string } {
    if (item.targetType === 'PRODUCT' || item.targetType === 'INVENTORY') {
      return {
        href: item.targetId
          ? `/products?restock=${encodeURIComponent(item.targetId)}`
          : `/products?q=${encodeURIComponent(item.targetName)}`,
        label: 'Restok di Produk',
      };
    }
    if (item.targetType === 'CUSTOMER') {
      const c =
        (item.targetId ? customerMap.get(item.targetId) : undefined) ||
        customerMap.get(item.targetName.toLowerCase());
      const phone = formatPhoneNumberIndonesian(c?.phone);
      if (phone) {
        const msg = encodeURIComponent(
          item.whatsappMessage || `Halo ${item.targetName}, kami dari toko ingin menyapa Anda.`,
        );
        return { href: `https://wa.me/${phone}?text=${msg}`, external: true, label: 'Kirim WA' };
      }
      return {
        href: `/customers?q=${encodeURIComponent(item.targetName)}`,
        label: 'Buka Pelanggan',
      };
    }
    return { href: '/dashboard', label: 'Buka Ringkasan' };
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Ringkasan &amp; Arsip AI COO
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Briefing operasional harian dari data transaksi, stok, dan piutang kasbon toko Anda.
          </p>
        </div>

        <Button variant="primary" loading={generating} onClick={handleGenerate}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Buat Analisis Baru</span>
        </Button>
      </div>

      {!selectedInsight ? (
        <EmptyState
          icon={Brain}
          title="Belum ada ringkasan AI"
          description="Tekan tombol di bawah untuk menganalisis omset, kecepatan produk terjual, stok kritis, dan piutang kasbon Anda."
          actionLabel="Buat Analisis Pertama"
          onAction={handleGenerate}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <Card>
              <CardHeader className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>Briefing Operasional</CardTitle>
                    <Badge
                      variant={selectedInsight.source === 'deterministic' ? 'outline' : 'warning'}
                    >
                      {selectedInsight.source === 'deterministic'
                        ? 'Aturan Deterministik'
                        : selectedInsight.modelUsed || 'AI Terstruktur'}
                    </Badge>
                    {selectedInsight.isStale && <Badge variant="default">Perlu Pembaruan</Badge>}
                  </div>
                  {selectedInsight.generatedAt && (
                    <span className="text-xs font-mono text-ink-muted">
                      {formatDateTimeIndonesian(selectedInsight.generatedAt)}
                    </span>
                  )}
                </div>
                {(selectedInsight.promptTokens || selectedInsight.completionTokens) && (
                  <p className="text-xs font-mono text-ink-muted">
                    Token: {selectedInsight.promptTokens ?? 0} prompt /{' '}
                    {selectedInsight.completionTokens ?? 0} output
                  </p>
                )}
              </CardHeader>

              <CardContent className="space-y-5">
                <p className="rounded-xl border border-line bg-elevated p-4 text-sm text-ink leading-relaxed">
                  {selectedInsight.summary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-danger flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      Risiko ({selectedInsight.risks.length})
                    </p>
                    {selectedInsight.risks.length === 0 ? (
                      <p className="text-xs text-ink-muted">Tidak ada risiko utama.</p>
                    ) : (
                      <ul className="space-y-1.5 text-xs text-ink-secondary list-disc pl-4">
                        {selectedInsight.risks.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-success flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                      Peluang ({selectedInsight.opportunities.length})
                    </p>
                    {selectedInsight.opportunities.length === 0 ? (
                      <p className="text-xs text-ink-muted">Tidak ada peluang tambahan.</p>
                    ) : (
                      <ul className="space-y-1.5 text-xs text-ink-secondary list-disc pl-4">
                        {selectedInsight.opportunities.map((o, i) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-ink">
                      Daftar Tindakan ({selectedInsight.actionItems.length})
                    </h2>
                    <span className="text-xs text-ink-muted">Status tersimpan otomatis di server</span>
                  </div>

                  {selectedInsight.actionItems.length === 0 ? (
                    <p className="text-xs text-ink-muted">Belum ada tindakan spesifik.</p>
                  ) : (
                    <div className="space-y-3">
                      {selectedInsight.actionItems.map((item, idx) => {
                        const status = item.executionStatus || ActionExecutionStatus.PENDING;
                        const isDone = status === ActionExecutionStatus.COMPLETED;
                        const isDismissed = status === ActionExecutionStatus.DISMISSED;
                        const target = resolveActionTarget(item);

                        return (
                          <div
                            key={`${item.targetName}-${idx}`}
                            className={cn(
                              'rounded-xl border p-4 space-y-3 transition-colors',
                              isDone
                                ? 'border-[var(--status-success-border)] bg-[var(--status-success-soft)]'
                                : isDismissed
                                  ? 'border-line bg-canvas opacity-70'
                                  : 'border-line bg-elevated',
                            )}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p
                                    className={cn(
                                      'text-sm font-bold text-ink',
                                      isDone && 'line-through',
                                    )}
                                  >
                                    {item.action}
                                  </p>
                                  <Badge variant="outline">{item.targetType}</Badge>
                                  {isDone && <Badge variant="success">Selesai</Badge>}
                                  {isDismissed && <Badge variant="default">Diabaikan</Badge>}
                                </div>
                                <p className="text-xs text-ink-secondary leading-relaxed">
                                  {item.reason}
                                </p>
                                <p className="text-xs text-ink-muted">
                                  Target: <strong className="text-ink">{item.targetName}</strong>
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  size="sm"
                                  variant={isDone ? 'secondary' : 'primary'}
                                  loading={updatingIdx === idx}
                                  onClick={() =>
                                    handleToggleStatus(
                                      idx,
                                      isDone
                                        ? ActionExecutionStatus.PENDING
                                        : ActionExecutionStatus.COMPLETED,
                                    )
                                  }
                                >
                                  {isDone ? (
                                    <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                  <span>{isDone ? 'Batal Selesai' : 'Tandai Selesai'}</span>
                                </Button>

                                {!isDone && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={updatingIdx === idx}
                                    onClick={() =>
                                      handleToggleStatus(
                                        idx,
                                        isDismissed
                                          ? ActionExecutionStatus.PENDING
                                          : ActionExecutionStatus.DISMISSED,
                                      )
                                    }
                                  >
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{isDismissed ? 'Aktifkan' : 'Abaikan'}</span>
                                  </Button>
                                )}
                              </div>

                              {target.external ? (
                                <a
                                  href={target.href}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{target.label}</span>
                                </a>
                              ) : (
                                <Link
                                  href={target.href}
                                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                                >
                                  <span>{target.label}</span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Kecepatan Penjualan Produk (30 Hari)</CardTitle>
                <CardDescription>
                  Proyeksi harian produk terlaris beserta perkiraan sisa hari sebelum stok habis
                </CardDescription>
              </CardHeader>
              <CardContent>
                {fastMovingProducts.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    Belum ada data kecepatan penjualan produk pada 30 hari terakhir.
                  </p>
                ) : (
                  <>
                    <div className="hidden md:block overflow-x-auto rounded-xl border border-line">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-elevated text-ink-muted border-b border-line">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Produk</th>
                            <th className="px-4 py-3 font-semibold text-right">Terjual</th>
                            <th className="px-4 py-3 font-semibold text-right">Omset</th>
                            <th className="px-4 py-3 font-semibold text-right">Sisa Stok</th>
                            <th className="px-4 py-3 font-semibold text-right">Estimasi Habis</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {fastMovingProducts.map((p) => (
                            <tr key={p.productId}>
                              <td className="px-4 py-3 font-semibold text-ink">{p.name}</td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-secondary">
                                {p.unitsSold}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-ink">
                                {formatCurrency(p.revenue)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                                {p.stockQuantity}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <Badge
                                  variant={
                                    p.daysOfStockLeft !== null && p.daysOfStockLeft <= 5
                                      ? 'destructive'
                                      : 'success'
                                  }
                                >
                                  {p.daysOfStockLeft !== null ? `${p.daysOfStockLeft} hari` : 'Stabil'}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="md:hidden space-y-2.5">
                      {fastMovingProducts.map((p) => (
                        <div
                          key={p.productId}
                          className="rounded-xl border border-line bg-elevated p-3.5 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-ink">{p.name}</p>
                            <Badge
                              variant={
                                p.daysOfStockLeft !== null && p.daysOfStockLeft <= 5
                                  ? 'destructive'
                                  : 'success'
                              }
                            >
                              {p.daysOfStockLeft !== null ? `${p.daysOfStockLeft} hari` : 'Stabil'}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <p className="text-ink-muted">Terjual</p>
                              <p className="font-mono font-bold text-ink tabular-nums">
                                {p.unitsSold}
                              </p>
                            </div>
                            <div>
                              <p className="text-ink-muted">Sisa Stok</p>
                              <p className="font-mono font-bold text-ink tabular-nums">
                                {p.stockQuantity}
                              </p>
                            </div>
                            <div>
                              <p className="text-ink-muted">Omset</p>
                              <p className="font-mono font-bold text-ink tabular-nums">
                                {formatCurrency(p.revenue)}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-4">
            <Card>
              <CardHeader>
                <CardTitle>Riwayat Briefing ({history.length})</CardTitle>
                <CardDescription>Pilih arsip untuk meninjau rekomendasi sebelumnya</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {history.length === 0 ? (
                  <p className="text-xs text-ink-muted">Belum ada riwayat briefing tersimpan.</p>
                ) : (
                  history.map((item, idx) => {
                    const isSelected = selectedInsight?.id && item.id === selectedInsight.id;
                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        onClick={() => setSelectedInsight(item)}
                        className={cn(
                          'w-full text-left rounded-xl border p-3.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isSelected
                            ? 'border-accent bg-[var(--accent-soft)]'
                            : 'border-line bg-elevated hover:border-line-control',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-ink-muted">
                          <span>
                            {item.generatedAt ? formatDateTimeIndonesian(item.generatedAt) : 'Terbaru'}
                          </span>
                          <span>{item.actionItems.length} aksi</span>
                        </div>
                        <p className="mt-1.5 text-xs text-ink line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      </button>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
