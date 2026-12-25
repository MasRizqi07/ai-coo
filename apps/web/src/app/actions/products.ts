'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { AdjustStockDto, InventoryMovementRecord } from '@ai-coo/shared-types';

function parseOptionalNumber(raw: FormDataEntryValue | null): number | undefined {
  if (typeof raw !== 'string' || raw.trim() === '') return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export async function createProductAction(formData: FormData) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const price = parseOptionalNumber(formData.get('price'));
    const stockQuantity = parseOptionalNumber(formData.get('stockQuantity'));
    if (price === undefined || price < 0) {
      return { success: false, error: 'Harga jual harus berupa angka yang valid.' };
    }
    if (stockQuantity === undefined || stockQuantity < 0) {
      return { success: false, error: 'Stok awal harus berupa angka >= 0.' };
    }

    const dto = {
      name: String(formData.get('name') || '').trim(),
      sku: (formData.get('sku') as string)?.trim() || undefined,
      barcode: (formData.get('barcode') as string)?.trim() || undefined,
      unit: (formData.get('unit') as string)?.trim() || 'pcs',
      category: (formData.get('category') as string)?.trim() || 'Umum',
      price,
      costPrice: parseOptionalNumber(formData.get('costPrice')),
      stockQuantity: Math.floor(stockQuantity),
      minStockLevel: Math.floor(parseOptionalNumber(formData.get('minStockLevel')) ?? 10),
    };

    await fetchApi('/products', {
      method: 'POST',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/products');
    revalidatePath('/sales');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menambahkan produk.',
    };
  }
}

export async function updateProductAction(productId: string, formData: FormData) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const rawCost = formData.get('costPrice');
    const costPrice =
      typeof rawCost === 'string' && rawCost.trim() !== '' ? Number(rawCost) : null;
    if (costPrice !== null && !Number.isFinite(costPrice)) {
      return { success: false, error: 'Harga modal tidak valid.' };
    }

    const price = parseOptionalNumber(formData.get('price'));
    const minStockLevel = parseOptionalNumber(formData.get('minStockLevel'));

    const dto = {
      name: (formData.get('name') as string)?.trim() || undefined,
      sku: (formData.get('sku') as string)?.trim() ?? undefined,
      barcode: (formData.get('barcode') as string)?.trim() ?? undefined,
      unit: (formData.get('unit') as string)?.trim() || undefined,
      category: (formData.get('category') as string)?.trim() || 'Umum',
      price,
      costPrice,
      minStockLevel: minStockLevel !== undefined ? Math.floor(minStockLevel) : undefined,
    };

    await fetchApi(`/products/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/products');
    revalidatePath('/sales');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal memperbarui produk.',
    };
  }
}

export async function restockProductAction(productId: string, quantity: number) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    if (!Number.isInteger(quantity) || quantity <= 0) {
      return { success: false, error: 'Jumlah restok harus lebih dari 0.' };
    }

    await fetchApi(`/products/${productId}/restock`, {
      method: 'POST',
      body: JSON.stringify({ quantity }),
      token,
    });

    revalidatePath('/products');
    revalidatePath('/sales');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menambah stok produk.',
    };
  }
}

export async function adjustStockAction(productId: string, dto: AdjustStockDto) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi(`/products/${productId}/adjust-stock`, {
      method: 'POST',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/products');
    revalidatePath('/sales');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menyesuaikan stok produk.',
    };
  }
}

export async function getProductMovementsAction(productId: string): Promise<{
  success: boolean;
  movements: InventoryMovementRecord[];
  error?: string;
}> {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const movements = await fetchApi<InventoryMovementRecord[]>(`/products/${productId}/movements`, {
      token,
    });

    return { success: true, movements };
  } catch (error: unknown) {
    return {
      success: false,
      movements: [],
      error: error instanceof Error ? error.message : 'Gagal memuat riwayat mutasi stok.',
    };
  }
}

export async function deleteProductAction(id: string) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi(`/products/${id}`, {
      method: 'DELETE',
      token,
    });

    revalidatePath('/products');
    revalidatePath('/sales');
    revalidatePath('/dashboard');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menghapus produk.',
    };
  }
}
