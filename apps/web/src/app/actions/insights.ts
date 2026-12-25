'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { ActionExecutionStatus, InsightPayload } from '@ai-coo/shared-types';

export async function generateInsightAction() {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const insight = await fetchApi<InsightPayload>('/ai-insights/generate', {
      method: 'POST',
      token,
    });

    revalidatePath('/insights');
    revalidatePath('/dashboard');
    return { success: true, insight };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menghasilkan analisis AI terbaru.',
    };
  }
}

export async function updateInsightActionStatusAction(
  insightId: string,
  actionIndex: number,
  status: ActionExecutionStatus,
  notes?: string,
) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi(`/ai-insights/${insightId}/actions/${actionIndex}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
      token,
    });

    revalidatePath('/insights');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal memperbarui status tindakan AI.',
    };
  }
}
