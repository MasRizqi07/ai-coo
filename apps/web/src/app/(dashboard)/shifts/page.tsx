import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import { CashierShift } from '@ai-coo/shared-types';
import { ErrorState } from '../../../components/ui/ErrorState';
import ShiftsClientView from './client-view';

export default async function ShiftsPage() {
  const [token, profile] = await Promise.all([getToken(), getMeAction()]);

  if (!token || !profile) {
    redirect('/login');
  }

  const isOwner = profile.role === 'OWNER';

  try {
    const [currentShift, history] = await Promise.all([
      fetchApi<CashierShift | null>('/shifts/current', { token }),
      isOwner ? fetchApi<CashierShift[]>('/shifts', { token }) : Promise.resolve([]),
    ]);

    return (
      <ShiftsClientView
        initialCurrentShift={currentShift}
        initialHistory={history}
        isOwner={isOwner}
      />
    );
  } catch (error) {
    return (
      <div className="py-10">
        <ErrorState
          title="Data shift kasir gagal dimuat"
          message={
            error instanceof Error
              ? error.message
              : 'Tidak dapat mengambil informasi shift kasir dari server.'
          }
        />
      </div>
    );
  }
}
