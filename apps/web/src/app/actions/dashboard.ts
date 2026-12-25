'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { ProjectionRebuildResponse } from '@ai-coo/shared-types';

export async function rebuildProjectionsAction() {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const result = await fetchApi<ProjectionRebuildResponse>('/dashboard/projections/rebuild', {
      method: 'POST',
      token,
    });

    revalidatePath('/dashboard');
    revalidatePath('/insights');
    revalidatePath('/settings');
    return { success: true, result };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menyinkronkan ulang ringkasan data.',
    };
  }
}
