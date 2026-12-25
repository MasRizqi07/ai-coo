'use client';

import * as React from 'react';
import { Clock, Lock, Unlock } from 'lucide-react';
import { CashierShift } from '@ai-coo/shared-types';
import { cn, formatCurrency, formatDateTimeIndonesian } from '../../../lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ShiftModal } from '../sales/components/ShiftModal';
import { useRouter } from 'next/navigation';

interface ShiftsClientViewProps {
  initialCurrentShift: CashierShift | null;
  initialHistory: CashierShift[];
  isOwner: boolean;
}

export default function ShiftsClientView({
  initialCurrentShift,
  initialHistory,
  isOwner,
}: ShiftsClientViewProps) {
  const router = useRouter();
  const [currentShift, setCurrentShift] = React.useState<CashierShift | null>(initialCurrentShift);
  const [modalOpen, setModalOpen] = React.useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Shift Kasir &amp; Z-Report
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Rekonsiliasi laci uang kasir, rincian pembayaran non-tunai, dan selisih per shift.
          </p>
        </div>

        <Button
          variant={currentShift ? 'danger' : 'primary'}
          onClick={() => setModalOpen(true)}
        >
          {currentShift ? (
            <>
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Tutup Shift Aktif</span>
            </>
          ) : (
            <>
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>Buka Shift Baru</span>
            </>
          )}
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle>Status Shift Saat Ini</CardTitle>
            <CardDescription>
              {currentShift
                ? `Kasir: ${currentShift.cashierName || 'Kasir'} | Dibuka ${formatDateTimeIndonesian(currentShift.openedAt)}`
                : 'Belum ada shift kasir yang terbuka saat ini.'}
            </CardDescription>
          </div>
          <Badge variant={currentShift ? 'success' : 'default'}>
            {currentShift ? 'SHIFT TERBUKA' : 'TUTUP'}
          </Badge>
        </CardHeader>

        <CardContent>
          {!currentShift ? (
            <div className="rounded-xl border border-dashed border-line-control bg-elevated p-6 text-center space-y-3">
              <p className="text-sm text-ink-secondary">
                Buka shift kasir terlebih dahulu untuk mencatat modal awal laci dan merekam Z-Report
                harian secara akurat.
              </p>
              <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
                Buka Shift Sekarang
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="rounded-xl border border-line bg-elevated p-3.5">
                <p className="text-[11px] text-ink-muted">Modal Awal</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-ink">
                  {formatCurrency(currentShift.openingFloat)}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-elevated p-3.5">
                <p className="text-[11px] text-ink-muted">Tunai Masuk</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-success">
                  +{formatCurrency(currentShift.systemCashSales ?? 0)}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-elevated p-3.5">
                <p className="text-[11px] text-ink-muted">Pengeluaran Kas</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-danger">
                  -{formatCurrency(currentShift.cashExpenseTotal ?? 0)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3.5">
                <p className="text-[11px] text-accent-text font-semibold">Ekspektasi Laci</p>
                <p className="mt-1 font-mono text-sm font-extrabold tabular-nums text-ink">
                  {formatCurrency(currentShift.expectedCash ?? currentShift.openingFloat)}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-elevated p-3.5">
                <p className="text-[11px] text-ink-muted">QRIS + Transfer</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-ink">
                  {formatCurrency((currentShift.qrisTotal ?? 0) + (currentShift.transferTotal ?? 0))}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-elevated p-3.5">
                <p className="text-[11px] text-ink-muted">Kasbon / Void</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-ink">
                  {formatCurrency(currentShift.kasbonTotal ?? 0)}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Z-Report Shift</CardTitle>
            <CardDescription>Daftar shift kasir yang telah ditutup beserta selisih kas</CardDescription>
          </CardHeader>
          <CardContent>
            {initialHistory.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="Belum ada riwayat shift"
                description="Riwayat Z-Report akan muncul otomatis setelah kasir membuka dan menutup shift."
              />
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto rounded-xl border border-line">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-line bg-elevated text-ink-muted">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Kasir &amp; Waktu</th>
                        <th className="px-4 py-3 font-semibold text-right">Modal Awal</th>
                        <th className="px-4 py-3 font-semibold text-right">Ekspektasi Kas</th>
                        <th className="px-4 py-3 font-semibold text-right">Aktual Laci</th>
                        <th className="px-4 py-3 font-semibold text-right">Selisih</th>
                        <th className="px-4 py-3 font-semibold text-right">Non-Tunai</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {initialHistory.map((shift) => {
                        const diff = shift.discrepancy ?? 0;
                        return (
                          <tr key={shift.id}>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-ink">
                                {shift.cashierName || 'Kasir'}
                              </p>
                              <p className="text-[11px] text-ink-muted">
                                {formatDateTimeIndonesian(shift.openedAt)}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-secondary">
                              {formatCurrency(shift.openingFloat)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                              {shift.expectedCash !== null && shift.expectedCash !== undefined
                                ? formatCurrency(shift.expectedCash)
                                : '-'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-ink">
                              {shift.actualCash !== null && shift.actualCash !== undefined
                                ? formatCurrency(shift.actualCash)
                                : '-'}
                            </td>
                            <td
                              className={cn(
                                'px-4 py-3 text-right font-mono font-bold tabular-nums',
                                diff === 0 ? 'text-success' : diff < 0 ? 'text-danger' : 'text-accent-text',
                              )}
                            >
                              {shift.discrepancy !== null && shift.discrepancy !== undefined
                                ? `${diff > 0 ? '+' : ''}${formatCurrency(diff)}`
                                : '-'}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-secondary">
                              {formatCurrency((shift.qrisTotal ?? 0) + (shift.transferTotal ?? 0))}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={shift.status === 'OPEN' ? 'success' : 'outline'}>
                                {shift.status === 'OPEN' ? 'Aktif' : 'Ditutup'}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden space-y-3">
                  {initialHistory.map((shift) => {
                    const diff = shift.discrepancy ?? 0;
                    return (
                      <div
                        key={shift.id}
                        className="rounded-xl border border-line bg-elevated p-4 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-ink">{shift.cashierName || 'Kasir'}</p>
                            <p className="text-ink-muted">{formatDateTimeIndonesian(shift.openedAt)}</p>
                          </div>
                          <Badge variant={shift.status === 'OPEN' ? 'success' : 'outline'}>
                            {shift.status === 'OPEN' ? 'Aktif' : 'Ditutup'}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line font-mono tabular-nums">
                          <div>
                            <p className="font-sans text-[11px] text-ink-muted">Ekspektasi</p>
                            <p className="font-semibold text-ink">
                              {formatCurrency(shift.expectedCash ?? shift.openingFloat)}
                            </p>
                          </div>
                          <div>
                            <p className="font-sans text-[11px] text-ink-muted">Selisih</p>
                            <p
                              className={cn(
                                'font-bold',
                                diff === 0 ? 'text-success' : diff < 0 ? 'text-danger' : 'text-accent-text',
                              )}
                            >
                              {shift.discrepancy !== null && shift.discrepancy !== undefined
                                ? `${diff > 0 ? '+' : ''}${formatCurrency(diff)}`
                                : '-'}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <ShiftModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        currentShift={currentShift}
        onShiftUpdated={(next) => {
          setCurrentShift(next);
          router.refresh();
        }}
      />
    </div>
  );
}
