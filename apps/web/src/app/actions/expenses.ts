'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { CreateExpenseDto, ExpenseRecord } from '@ai-coo/shared-types';

export async function createExpenseAction(dto: CreateExpenseDto) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const expense = await fetchApi<ExpenseRecord>('/expenses', {
      method: 'POST',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/expenses');
    revalidatePath('/shifts');
    revalidatePath('/dashboard');
    return { success: true, expense };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal mencatat pengeluaran.',
    };
  }
}

export async function deleteExpenseAction(id: string) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi(`/expenses/${id}`, {
      method: 'DELETE',
      token,
    });

    revalidatePath('/expenses');
    revalidatePath('/shifts');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menghapus pengeluaran.',
    };
  }
}
