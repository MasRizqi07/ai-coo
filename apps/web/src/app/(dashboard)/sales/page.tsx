import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import { CashierShift, Customer, Product } from '@ai-coo/shared-types';
import { ErrorState } from '../../../components/ui/ErrorState';
import SalesClientView from './client-view';

export default async function SalesPage() {
  const [token, userProfile] = await Promise.all([getToken(), getMeAction()]);

  if (!token || !userProfile) {
    redirect('/login');
  }

  try {
    const [products, customers, currentShift] = await Promise.all([
      fetchApi<Product[]>('/products?limit=200', { token }),
      fetchApi<Customer[]>('/customers?limit=200', { token }).catch(() => []),
      fetchApi<CashierShift | null>('/shifts/current', { token }).catch(() => null),
    ]);

    return (
      <SalesClientView
        initialProducts={products}
        initialCustomers={customers}
        initialShift={currentShift}
        storeName={userProfile.company?.name || 'Toko UMKM'}
        storeAddress={userProfile.company?.address || null}
        storePhone={userProfile.company?.phone || null}
        receiptFooter={userProfile.company?.receiptFooter || null}
        taxRatePct={userProfile.company?.taxRatePct ?? 0}
        cashierName={userProfile.name || 'Kasir'}
      />
    );
  } catch (error) {
    return (
      <div className="py-10">
        <ErrorState
          title="Kasir POS gagal dimuat"
          message={
            error instanceof Error
              ? error.message
              : 'Tidak dapat mengambil katalog produk dari server.'
          }
        />
      </div>
    );
  }
}
