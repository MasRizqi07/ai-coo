import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import { ExpenseRecord } from '@ai-coo/shared-types';
import { ErrorState } from '../../../components/ui/ErrorState';
import ExpensesClientView from './client-view';

export default async function ExpensesPage() {
  const [token, profile] = await Promise.all([getToken(), getMeAction()]);

  if (!token || !profile) {
    redirect('/login');
  }

  try {
    const expenses = await fetchApi<ExpenseRecord[]>('/expenses?limit=200', { token });

    return (
      <ExpensesClientView
        initialExpenses={expenses}
        isOwner={profile.role === 'OWNER'}
      />
    );
  } catch (error) {
    return (
      <div className="py-10">
        <ErrorState
          title="Catatan pengeluaran gagal dimuat"
          message={
            error instanceof Error
              ? error.message
              : 'Tidak dapat mengambil daftar pengeluaran dari server.'
          }
        />
      </div>
    );
  }
}
