'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { UpdateCompanyDto } from '@ai-coo/shared-types';

export async function updateCompanyAction(dto: UpdateCompanyDto) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi('/companies/profile', {
      method: 'PATCH',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/settings');
    revalidatePath('/dashboard');
    revalidatePath('/sales');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal memperbarui profil toko.',
    };
  }
}

export async function completeOnboardingAction() {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi('/companies/onboarding/complete', {
      method: 'POST',
      token,
    });

    revalidatePath('/dashboard');
    revalidatePath('/settings');
    revalidatePath('/sales');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menyimpan status panduan awal.',
    };
  }
}
