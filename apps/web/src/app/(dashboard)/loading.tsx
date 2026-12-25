import * as React from 'react';
import { KpiCardSkeleton, Skeleton } from '../../components/ui/Skeleton';

export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat halaman">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Skeleton className="h-11 w-36" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCardSkeleton />
        <KpiCardSkeleton />
        <KpiCardSkeleton />
        <KpiCardSkeleton />
      </div>

      <div className="rounded-2xl border border-line bg-surface p-6 space-y-4">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-56 w-full" />
      </div>
    </div>
  );
}
