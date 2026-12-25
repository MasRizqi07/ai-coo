'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { Customer } from '@ai-coo/shared-types';

export async function createCustomerAction(formData: FormData) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const dto = {
      name: String(formData.get('name') || '').trim(),
      email: (formData.get('email') as string)?.trim() || undefined,
      phone: (formData.get('phone') as string)?.trim() || undefined,
      address: (formData.get('address') as string)?.trim() || undefined,
    };

    const customer = await fetchApi<Customer>('/customers', {
      method: 'POST',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/customers');
    revalidatePath('/sales');
    revalidatePath('/dashboard');
    return { success: true, customer };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menambahkan pelanggan.',
    };
  }
}

export async function updateCustomerAction(id: string, formData: FormData) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const dto = {
      name: (formData.get('name') as string)?.trim() || undefined,
      email: (formData.get('email') as string)?.trim() ?? '',
      phone: (formData.get('phone') as string)?.trim() ?? '',
      address: (formData.get('address') as string)?.trim() ?? '',
    };

    await fetchApi(`/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/customers');
    revalidatePath('/sales');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal memperbarui data pelanggan.',
    };
  }
}

export async function deleteCustomerAction(id: string) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi(`/customers/${id}`, {
      method: 'DELETE',
      token,
    });

    revalidatePath('/customers');
    revalidatePath('/sales');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menghapus pelanggan.',
    };
  }
}
