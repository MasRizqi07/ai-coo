import { redirect } from 'next/navigation';
import { fetchApi } from '../../../../lib/api';
import { getMeAction, getToken } from '../../../actions/auth';
import { Sale } from '@ai-coo/shared-types';
import { ErrorState } from '../../../../components/ui/ErrorState';
import SalesHistoryClientView from './client-view';

export default async function SalesHistoryPage() {
  const [token, profile] = await Promise.all([getToken(), getMeAction()]);

  if (!token || !profile) {
    redirect('/login');
  }

  try {
    const sales = await fetchApi<Sale[]>('/sales?limit=200', { token });

    return (
      <SalesHistoryClientView
        initialSales={sales}
        userRole={profile.role}
        storeName={profile.company?.name || 'Toko UMKM'}
        storeAddress={profile.company?.address || null}
        storePhone={profile.company?.phone || null}
        receiptFooter={profile.company?.receiptFooter || null}
        cashierName={profile.name || 'Kasir'}
      />
    );
  } catch (error) {
    return (
      <div className="py-10">
        <ErrorState
          title="Riwayat transaksi gagal dimuat"
          message={
            error instanceof Error
              ? error.message
              : 'Tidak dapat mengambil riwayat penjualan dari server.'
          }
        />
      </div>
    );
  }
}
