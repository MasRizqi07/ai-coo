'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';

export async function createProductAction(formData: FormData) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const rawCost = formData.get('costPrice') as string;
    const costPrice = rawCost && rawCost.trim() !== '' ? parseFloat(rawCost) : undefined;

    const dto = {
      name: formData.get('name') as string,
      sku: (formData.get('sku') as string) || undefined,
      category: (formData.get('category') as string) || 'Umum',
      price: parseFloat(formData.get('price') as string),
      costPrice,
      stockQuantity: parseInt(formData.get('stockQuantity') as string, 10),
      minStockLevel: formData.get('minStockLevel')
        ? parseInt(formData.get('minStockLevel') as string, 10)
        : 10,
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
      error: error instanceof Error ? error.message : 'Gagal menambahkan produk',
    };
  }
}

export async function updateProductAction(productId: string, formData: FormData) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const rawCost = formData.get('costPrice') as string;
    const costPrice = rawCost && rawCost.trim() !== '' ? parseFloat(rawCost) : null;

    const dto = {
      name: (formData.get('name') as string) || undefined,
      sku: (formData.get('sku') as string) ?? undefined,
      category: (formData.get('category') as string) || 'Umum',
      price: formData.get('price') ? parseFloat(formData.get('price') as string) : undefined,
      costPrice,
      minStockLevel: formData.get('minStockLevel')
        ? parseInt(formData.get('minStockLevel') as string, 10)
        : undefined,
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
      error: error instanceof Error ? error.message : 'Gagal memperbarui produk',
    };
  }
}

export async function restockProductAction(productId: string, quantity: number) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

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
      error: error instanceof Error ? error.message : 'Gagal menambah stok produk',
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
      error: error instanceof Error ? error.message : 'Gagal menghapus produk',
    };
  }
}
