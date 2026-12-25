import * as React from 'react';
import { redirect } from 'next/navigation';
import { getMeAction, getToken } from '../actions/auth';
import { DashboardShell } from './dashboard-shell';
import { fetchApi } from '../../lib/api';
import { ProductAlertSummary } from '@ai-coo/shared-types';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [userProfile, token] = await Promise.all([getMeAction(), getToken()]);

  if (!token || !userProfile) {
    redirect('/login');
  }

  let criticalStockCount = 0;
  try {
    const summary = await fetchApi<ProductAlertSummary>('/products/alerts/summary', { token });
    criticalStockCount = summary.lowStockCount;
  } catch {
    criticalStockCount = 0;
  }

  return (
    <DashboardShell userProfile={userProfile} criticalStockCount={criticalStockCount}>
      {children}
    </DashboardShell>
  );
}
