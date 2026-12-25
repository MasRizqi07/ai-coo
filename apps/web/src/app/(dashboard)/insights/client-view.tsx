'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Brain,
  Calendar,
  CheckCircle2,
  ShieldAlert,
  Zap,
  Target,
  RefreshCw,
  MessageCircle,
  Package,
  Clock,
} from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { formatCurrency, formatDateIndonesian } from '../../../lib/utils';
import { generateInsightAction } from '../../actions/insights';
import { toast } from 'sonner';
import { Customer, FastMovingProductStat, InsightPayload } from '@ai-coo/shared-types';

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
  const [history, setHistory] = React.useState<InsightPayload[]>(() => {
    if (initialHistory.length > 0) return initialHistory;
    return initialInsight ? [initialInsight] : [];
  });
  const [selectedIndex, setSelectedIndex] = React.useState<number>(0);
  const [generating, setGenerating] = React.useState<boolean>(false);
  const [completedActions, setCompletedActions] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('ai_coo_resolved_actions');
        if (saved) {
          setCompletedActions(JSON.parse(saved));
        }
      } catch {
        // Ignore corrupt local state
      }
    }
  }, []);

  const toggleAction = (id: string) => {
    setCompletedActions((prev) => {
      const updated = { ...prev, [id]: !prev[id] };
      if (typeof window !== 'undefined') {
        localStorage.setItem('ai_coo_resolved_actions', JSON.stringify(updated));
      }
      if (updated[id]) {
        toast.success('Rekomendasi taktis ditandai selesai.');
      }
      return updated;
    });
  };

  const churnRiskCustomers = React.useMemo(() => {
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    return customers
      .filter((c) => {
        if (!c.lastPurchaseAt) return false;
        return Date.now() - new Date(c.lastPurchaseAt).getTime() > fourteenDaysMs;
      })
      .slice(0, 5);
  }, [customers]);

  const currentInsight: InsightPayload | null = history[selectedIndex] || initialInsight;

  async function handleGenerateNewInsight() {
    setGenerating(true);
    const res = await generateInsightAction();
    if (res.success && res.insight) {
      setHistory((prev) => [res.insight!, ...prev.slice(0, 13)]);
      setSelectedIndex(0);
      toast.success('Analisis operasional AI COO terbaru berhasil disusun!');
    } else {
      toast.error(res.error || 'Gagal menghasilkan analisis AI baru');
    }
    setGenerating(false);
  }

  const currentActionItems = currentInsight?.actionItems || [];
  const resolvedCount = currentActionItems.filter((_, idx) => {
    const key = `action_${currentInsight?.id || selectedIndex}_${idx}`;
    return Boolean(completedActions[key]);
  }).length;

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Arsip AI COO &amp; Rekomendasi Taktis
            </h2>
          </div>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Telusuri arsip briefing yang tersimpan di database dan pantau rekomendasi operasional berbasis data aktual toko.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={handleGenerateNewInsight}
          loading={generating}
          className="gap-2 text-xs font-bold"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Generate Insight Baru</span>
        </Button>
      </div>

      {/* Real Persisted Archive Selector */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
            <Calendar className="h-4 w-4 text-amber-400" />
            <span>Arsip Briefing Tersimpan ({history.length})</span>
          </div>
          <span className="text-[11px] text-slate-400">Hingga 14 laporan terakhir</span>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">
            Belum ada arsip briefing tersimpan. Klik &ldquo;Generate Insight Baru&rdquo; untuk membuat laporan pertama Anda.
          </p>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {history.map((entry, idx) => {
              const isSelected = selectedIndex === idx;
              const entryDate = entry.generatedAt ? new Date(entry.generatedAt) : new Date();
              return (
                <button
                  key={entry.id || idx}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className={`flex flex-col items-center justify-center min-w-[120px] min-h-[48px] p-3 rounded-2xl border text-center transition-all cursor-pointer select-none ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 font-black border-amber-400 shadow-lg shadow-amber-500/20'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <span className="text-xs font-bold">
                    {idx === 0 ? 'Terbaru' : `Arsip #${idx + 1}`}
                  </span>
                  <span
                    className={`text-[11px] mt-0.5 ${isSelected ? 'text-slate-950 font-semibold' : 'text-slate-400'}`}
                  >
                    {entryDate.toLocaleDateString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Selected Briefing Detail */}
      {currentInsight && (
        <Card className="rounded-3xl border-amber-500/30 bg-linear-to-br from-slate-900/90 via-slate-950 to-slate-950 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <Brain className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl font-bold text-white">
                  Briefing Operasional:{' '}
                  {currentInsight.generatedAt
                    ? formatDateIndonesian(currentInsight.generatedAt)
                    : 'Hari Ini'}
                </h3>
                <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                  <span>
                    Sumber:{' '}
                    {currentInsight.source === 'openai'
                      ? 'OpenAI gpt-4o-mini (Tersimpan)'
                      : currentInsight.source === 'deterministic'
                        ? 'Analisis Metrik Lokal Deterministik'
                        : 'Arsip Terverifikasi'}
                  </span>
                </p>
              </div>
            </div>

            <Badge variant={currentInsight.isStale ? 'warning' : 'success'} dot className="text-xs">
              {currentInsight.isStale ? 'Data Fallback' : 'Terverifikasi'}
            </Badge>
          </div>

          <div className="mt-5 p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80">
            <p className="text-slate-200 text-sm sm:text-base leading-relaxed">
              {currentInsight.summary}
            </p>
          </div>

          <div className="grid gap-6 mt-6 md:grid-cols-2">
            <div className="p-5 rounded-2xl bg-red-500/5 border border-red-500/20 space-y-3">
              <h4 className="text-xs sm:text-sm font-bold text-red-400 flex items-center gap-2">
                <ShieldAlert className="h-4.5 w-4.5" />
                <span>Evaluasi Risiko Bisnis</span>
              </h4>
              <ul className="space-y-2">
                {currentInsight.risks.map((risk, index) => (
                  <li
                    key={index}
                    className="text-xs text-slate-300 flex items-start gap-2 leading-relaxed"
                  >
                    <span className="text-red-400 font-bold">•</span>
                    <span>{risk}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 space-y-3">
              <h4 className="text-xs sm:text-sm font-bold text-emerald-400 flex items-center gap-2">
                <Zap className="h-4.5 w-4.5" />
                <span>Peluang Pertumbuhan Profit</span>
              </h4>
              <ul className="space-y-2">
                {currentInsight.opportunities.map((opp, index) => (
                  <li
                    key={index}
                    className="text-xs text-slate-300 flex items-start gap-2 leading-relaxed"
                  >
                    <span className="text-emerald-400 font-bold">•</span>
                    <span>{opp}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Target className="h-4.5 w-4.5 text-amber-400" />
                  <span>Checklist Eksekusi Rekomendasi Taktis</span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tandai aksi yang telah selesai dijalankan untuk memantau progres harian.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20 tabular-nums">
                {resolvedCount} / {currentActionItems.length} Selesai
              </span>
            </div>

            {currentActionItems.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                Belum ada action item spesifik pada briefing ini.
              </p>
            ) : (
              <div className="space-y-2.5">
                {currentActionItems.map((item, idx) => {
                  const actionKey = `action_${currentInsight.id || selectedIndex}_${idx}`;
                  const isResolved = Boolean(completedActions[actionKey]);

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleAction(actionKey)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        isResolved
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 h-5 w-5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                            isResolved
                              ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                              : 'border-slate-600 bg-slate-900'
                          }`}
                        >
                          {isResolved && <CheckCircle2 className="h-4 w-4" />}
                        </span>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded">
                              {item.targetType}
                            </span>
                            <span className="text-xs font-bold text-amber-400">
                              {item.targetName}
                            </span>
                          </div>
                          <p
                            className={`text-xs font-semibold ${
                              isResolved ? 'line-through text-slate-400' : 'text-white'
                            }`}
                          >
                            {item.action}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
                            {item.reason}
                          </p>
                        </div>
                      </div>

                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {isResolved ? 'Selesai' : 'Belum'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Real Fast-Moving SKUs & Churn Risk */}
      <div className="grid gap-6 grid-cols-1 md:grid-cols-2">
        <Card className="p-6 bg-slate-900/60 rounded-3xl border-slate-800">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
                <Package className="h-4.5 w-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Produk Terlaris 30 Hari Terakhir</h4>
                <p className="text-[11px] text-slate-400">
                  Berdasarkan kuantitas terjual aktual &amp; estimasi ketahanan stok
                </p>
              </div>
            </div>
            <Link href="/products" className="text-xs text-amber-400 hover:underline font-semibold">
              Lihat Stok
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {fastMovingProducts.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Belum ada riwayat penjualan 30 hari terakhir.
              </p>
            ) : (
              fastMovingProducts.map((p) => (
                <div
                  key={p.productId}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">{p.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                      Terjual {p.unitsSold} unit ({formatCurrency(p.revenue)})
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge
                      variant={p.stockQuantity <= 5 ? 'destructive' : 'warning'}
                      className="text-[10px]"
                    >
                      Sisa {p.stockQuantity} unit
                    </Badge>
                    {p.daysOfStockLeft !== null && (
                      <p className="text-[10px] text-slate-400 mt-1">
                        ~{p.daysOfStockLeft} hari stok
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-6 bg-slate-900/60 rounded-3xl border-slate-800">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                <MessageCircle className="h-4.5 w-4.5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">Deteksi Pelanggan Perlu Disapa</h4>
                <p className="text-[11px] text-slate-400">
                  Belum bertransaksi &gt;14 hari sejak kunjungan terakhir
                </p>
              </div>
            </div>
            <Link href="/customers" className="text-xs text-blue-400 hover:underline font-semibold">
              Lihat CRM
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {churnRiskCustomers.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Semua pelanggan bertransaksi aktif dalam 14 hari terakhir.
              </p>
            ) : (
              churnRiskCustomers.map((c) => {
                const cleanPhone = (c.phone || '').replace(/\D/g, '');
                const waPhone = cleanPhone.startsWith('0')
                  ? '62' + cleanPhone.slice(1)
                  : cleanPhone;
                const waText = encodeURIComponent(
                  `Halo Kak ${c.name}! Sudah lama tidak mampir ke toko kami. Yuk berkunjung lagi hari ini!`,
                );

                return (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-950/50 border border-slate-800/80 text-xs"
                  >
                    <div>
                      <p className="font-bold text-white">{c.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {c.phone || 'Tanpa nomor telepon'}
                      </p>
                    </div>
                    {waPhone ? (
                      <a
                        href={`https://wa.me/${waPhone}?text=${waText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 rounded-lg border border-emerald-500/20 transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Sapa WA</span>
                      </a>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">Tanpa HP</span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
