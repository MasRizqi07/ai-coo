'use client';

import * as React from 'react';
import {
  ShoppingBag,
  BarChart3,
  Brain,
  AlertTriangle,
  CheckCircle2,
  Receipt,
} from 'lucide-react';
import { cn } from '../lib/utils';

type TabKey = 'pos' | 'ledger' | 'ai';

export function LandingPreview() {
  const [activeTab, setActiveTab] = React.useState<TabKey>('pos');

  const tabs: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'pos', label: 'Kasir & Shift', icon: ShoppingBag },
    { key: 'ledger', label: 'Buku Kas WIB', icon: BarChart3 },
    { key: 'ai', label: 'Ringkasan AI', icon: Brain },
  ];

  return (
    <div className="rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-elevated px-4 py-3">
        <div role="tablist" aria-label="Pratinjau modul AI COO" className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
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
                  'inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  selected
                    ? 'bg-accent text-accent-fg'
                    : 'text-ink-secondary hover:bg-surface hover:text-ink',
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="rounded-md border border-line-control bg-surface px-2 py-0.5 text-[11px] font-mono font-semibold text-ink-muted">
          Data Contoh
        </span>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {activeTab === 'pos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-ink">Shift Pagi #SH-0412</p>
                <p className="text-ink-muted">Kasir: Rina S. | Modal Awal Rp 300.000</p>
              </div>
              <span className="rounded-full border border-[var(--status-success-border)] bg-[var(--status-success-soft)] px-2.5 py-0.5 font-semibold text-success">
                Shift Aktif
              </span>
            </div>

            <div className="rounded-xl border border-line bg-elevated p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-ink-muted font-semibold pb-2 border-b border-line">
                <span className="inline-flex items-center gap-1.5">
                  <Receipt className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
                  Struk #INV-2612-014
                </span>
                <span className="font-mono">QRIS / Tunai / Kasbon</span>
              </div>
              <div className="flex justify-between text-ink">
                <span>2x Kopi Susu Gula Aren</span>
                <span className="font-mono tabular-nums">Rp 36.000</span>
              </div>
              <div className="flex justify-between text-ink">
                <span>1x Roti Bakar Coklat Keju</span>
                <span className="font-mono tabular-nums">Rp 16.000</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Diskon Member</span>
                <span className="font-mono tabular-nums">-Rp 2.000</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-line font-bold text-sm text-ink">
                <span>Total Tagihan</span>
                <span className="font-mono tabular-nums text-accent-text">Rp 50.000</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-line bg-canvas p-3">
                <p className="text-ink-muted">Potong Stok Atomik</p>
                <p className="font-semibold text-ink mt-0.5">Anti stok minus saat ramai</p>
              </div>
              <div className="rounded-xl border border-line bg-canvas p-3">
                <p className="text-ink-muted">Cetak &amp; WhatsApp</p>
                <p className="font-semibold text-ink mt-0.5">Struk 58mm/80mm &amp; WA</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ledger' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line bg-elevated p-3.5">
                <p className="text-xs text-ink-muted">Omset Hari Ini (WIB)</p>
                <p className="mt-1 text-lg sm:text-xl font-extrabold font-mono tabular-nums text-ink">
                  Rp 4.850.000
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-success">142 transaksi selesai</p>
              </div>
              <div className="rounded-xl border border-line bg-elevated p-3.5">
                <p className="text-xs text-ink-muted">Laba Bersih Estimasi</p>
                <p className="mt-1 text-lg sm:text-xl font-extrabold font-mono tabular-nums text-ink">
                  Rp 1.420.000
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">Setelah HPP &amp; pengeluaran</p>
              </div>
            </div>

            <div className="rounded-xl border border-line bg-elevated p-3.5 space-y-2 text-xs">
              <p className="font-bold text-ink">Pemisahan Arus Kas Otomatis</p>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Tunai masuk laci kasir</span>
                <span className="font-mono tabular-nums text-ink">Rp 2.310.000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">QRIS &amp; Transfer Bank</span>
                <span className="font-mono tabular-nums text-ink">Rp 2.190.000</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Piutang Kasbon (belum dibayar)</span>
                <span className="font-mono tabular-nums text-accent-text">Rp 350.000</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-line">
                <span className="text-ink-secondary">Pengeluaran operasional kas</span>
                <span className="font-mono tabular-nums text-danger">-Rp 285.000</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-accent-text">
                Briefing Terjadwal 06:00 WIB
              </p>
              <p className="mt-1 text-sm font-bold text-ink leading-snug">
                Stok Susu UHT tinggal 6 liter, berisiko habis sebelum jam ramai sore.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-elevated p-3">
                <AlertTriangle className="h-4 w-4 text-danger shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold text-ink">Restok Susu UHT Plain 1L (+18 liter)</p>
                  <p className="text-ink-muted mt-0.5">
                    Terjual rata-rata 9 liter per hari selama 7 hari terakhir.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-elevated p-3">
                <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold text-ink">Ingatkan pelunasan Kasbon Pak Hadi</p>
                  <p className="text-ink-muted mt-0.5">
                    Tagihan Rp 185.000 lewat jatuh tempo 2 hari. Siap kirim via WhatsApp.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
