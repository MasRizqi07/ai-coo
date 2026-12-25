import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import { Product } from '@ai-coo/shared-types';
import { ErrorState } from '../../../components/ui/ErrorState';
import ProductsClientView from './client-view';

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ restock?: string; q?: string }>;
}) {
  const [token, profile, resolvedParams] = await Promise.all([
    getToken(),
    getMeAction(),
    searchParams,
  ]);

  if (!token || !profile) {
    redirect('/login');
  }

  try {
    const products = await fetchApi<Product[]>('/products?limit=200', { token });

    return (
      <ProductsClientView
        initialProducts={products}
        isOwner={profile.role === 'OWNER'}
        initialSearch={resolvedParams.q || ''}
        initialRestockId={resolvedParams.restock || ''}
      />
    );
  } catch (error) {
    return (
      <div className="py-10">
        <ErrorState
          title="Katalog produk gagal dimuat"
          message={
            error instanceof Error
              ? error.message
              : 'Tidak dapat mengambil data produk dari server.'
          }
        />
      </div>
    );
  }
}
