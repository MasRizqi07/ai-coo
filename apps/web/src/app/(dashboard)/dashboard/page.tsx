import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import {
  Customer,
  DashboardChartsResponse,
  DashboardStatsResponse,
  InsightPayload,
} from '@ai-coo/shared-types';
import { ErrorState } from '../../../components/ui/ErrorState';
import DashboardClientView from './client-view';

export default async function DashboardPage() {
  const [token, profile] = await Promise.all([getToken(), getMeAction()]);

  if (!token || !profile) {
    redirect('/login');
  }

  if (profile.role !== 'OWNER') {
    redirect('/sales');
  }

  try {
    const [stats, charts7, charts14, charts30, insight, customers] = await Promise.all([
      fetchApi<DashboardStatsResponse>('/dashboard/stats', { token }),
      fetchApi<DashboardChartsResponse | null>('/dashboard/charts?days=7', { token }).catch(() => null),
      fetchApi<DashboardChartsResponse | null>('/dashboard/charts?days=14', { token }).catch(() => null),
      fetchApi<DashboardChartsResponse | null>('/dashboard/charts?days=30', { token }).catch(() => null),
      fetchApi<InsightPayload | null>('/ai-insights/latest', { token }).catch(() => null),
      fetchApi<Customer[]>('/customers?limit=100', { token }).catch(() => []),
    ]);

    return (
      <DashboardClientView
        stats={stats}
        charts7={charts7}
        charts14={charts14}
        charts30={charts30}
        insight={insight}
        customers={customers}
      />
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Koneksi ke server API sedang terganggu atau sesi Anda perlu diperbarui.';
    return (
      <div className="py-10">
        <ErrorState title="Ringkasan operasional gagal dimuat" message={message} />
      </div>
    );
  }
}
