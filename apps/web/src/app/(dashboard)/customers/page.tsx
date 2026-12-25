import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import { Customer } from '@ai-coo/shared-types';
import { ErrorState } from '../../../components/ui/ErrorState';
import CustomersClientView from './client-view';

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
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
    const customers = await fetchApi<Customer[]>('/customers?limit=200', { token });

    return (
      <CustomersClientView
        initialCustomers={customers}
        isOwner={profile.role === 'OWNER'}
        initialSearch={resolvedParams.q || ''}
      />
    );
  } catch (error) {
    return (
      <div className="py-10">
        <ErrorState
          title="Data pelanggan gagal dimuat"
          message={
            error instanceof Error
              ? error.message
              : 'Tidak dapat mengambil daftar pelanggan dari server.'
          }
        />
      </div>
    );
  }
}
