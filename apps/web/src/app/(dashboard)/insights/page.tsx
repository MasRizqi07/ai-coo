import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import { Customer, FastMovingProductStat, InsightPayload } from '@ai-coo/shared-types';
import { ErrorState } from '../../../components/ui/ErrorState';
import InsightsClientView from './client-view';

export default async function InsightsPage() {
  const [token, profile] = await Promise.all([getToken(), getMeAction()]);

  if (!token || !profile) {
    redirect('/login');
  }

  if (profile.role !== 'OWNER') {
    redirect('/sales');
  }

  try {
    const [latestInsight, history, velocity, customers] = await Promise.all([
      fetchApi<InsightPayload | null>('/ai-insights/latest', { token }),
      fetchApi<InsightPayload[]>('/ai-insights/history?limit=14', { token }).catch(() => []),
      fetchApi<FastMovingProductStat[]>('/ai-insights/velocity', { token }).catch(() => []),
      fetchApi<Customer[]>('/customers?limit=100', { token }).catch(() => []),
    ]);

    return (
      <InsightsClientView
        initialInsight={latestInsight}
        initialHistory={history}
        fastMovingProducts={velocity}
        customers={customers}
      />
    );
  } catch (error) {
    return (
      <div className="py-10">
        <ErrorState
          title="Halaman Ringkasan AI gagal dimuat"
          message={
            error instanceof Error
              ? error.message
              : 'Tidak dapat mengambil data analisis AI dari server.'
          }
        />
      </div>
    );
  }
}
