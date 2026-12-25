import { fetchApi } from '../../../lib/api';
import { getToken } from '../../actions/auth';
import { redirect } from 'next/navigation';
import { Customer, FastMovingProductStat, InsightPayload } from '@ai-coo/shared-types';
import InsightsClientView from './client-view';

export default async function InsightsPage() {
  const token = await getToken();

  if (!token) {
    redirect('/login');
  }

  const [latestInsight, history, velocity, customers] = await Promise.all([
    fetchApi<InsightPayload | null>('/ai-insights/latest', { token }).catch(() => null),
    fetchApi<InsightPayload[]>('/ai-insights/history?limit=14', { token }).catch(() => []),
    fetchApi<FastMovingProductStat[]>('/ai-insights/velocity', { token }).catch(() => []),
    fetchApi<Customer[]>('/customers', { token }).catch(() => []),
  ]);

  return (
    <InsightsClientView
      initialInsight={latestInsight}
      initialHistory={history}
      fastMovingProducts={velocity}
      customers={customers}
    />
  );
}
