'use client';

import * as React from 'react';
import { ErrorState } from '../../components/ui/ErrorState';

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-12">
      <ErrorState
        title="Halaman gagal dimuat"
        message={
          error.message ||
          'Terjadi gangguan saat mengambil data dari server. Silakan coba muat ulang.'
        }
        onRetry={reset}
      />
    </div>
  );
}
