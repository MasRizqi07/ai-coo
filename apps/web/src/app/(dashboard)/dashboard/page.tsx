import { fetchApi } from '../../../lib/api';
import { getToken } from '../../actions/auth';
import { redirect } from 'next/navigation';
import {
  DashboardChartsResponse,
  DashboardStatsResponse,
  InsightPayload,
} from '@ai-coo/shared-types';
import DashboardClientView from './client-view';

export default async function DashboardPage() {
  const token = await getToken();

  if (!token) {
    redirect('/login');
  }

  try {
    const [stats, charts7, charts14, insight] = await Promise.all([
      fetchApi<DashboardStatsResponse>('/dashboard/stats', { token }),
      fetchApi<DashboardChartsResponse | null>('/dashboard/charts?days=7', { token }).catch(() => null),
      fetchApi<DashboardChartsResponse | null>('/dashboard/charts?days=14', { token }).catch(() => null),
      fetchApi<InsightPayload | null>('/ai-insights/latest', { token }).catch(() => null),
    ]);

    return (
      <DashboardClientView
        stats={stats}
        charts7={charts7}
        charts14={charts14}
        insight={insight}
      />
    );
  } catch (error) {
    console.error('Failed to fetch dashboard stats', error);
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-8">
        <div className="rounded-3xl border border-red-500/30 bg-slate-900/80 p-6 max-w-md w-full text-center shadow-2xl">
          <svg
            className="mx-auto h-10 w-10 text-red-400 mb-3"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
            />
          </svg>
          <h2 className="text-lg font-bold text-white mb-1">Dasbor Belum Dapat Dimuat</h2>
          <p className="text-sm text-slate-300 mb-4">
            Koneksi ke server API sedang terganggu atau sesi Anda perlu diperbarui.
          </p>
          <a
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Muat Ulang Dasbor
          </a>
        </div>
      </div>
    );
  }
}
