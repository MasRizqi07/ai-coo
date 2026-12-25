import { redirect } from 'next/navigation';
import { fetchApi } from '../../../lib/api';
import { getMeAction, getToken } from '../../actions/auth';
import { TeamMember } from '@ai-coo/shared-types';
import SettingsClientView from './client-view';

export default async function SettingsPage() {
  const [token, userProfile] = await Promise.all([getToken(), getMeAction()]);

  if (!token || !userProfile) {
    redirect('/login');
  }

  const isOwner = userProfile.role === 'OWNER';
  const teamMembers = isOwner
    ? await fetchApi<TeamMember[]>('/team', { token }).catch(() => [])
    : [];

  return (
    <SettingsClientView
      userProfile={userProfile}
      initialTeamMembers={teamMembers}
    />
  );
}
