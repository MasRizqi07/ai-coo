'use server';

import { revalidatePath } from 'next/cache';
import { fetchApi } from '../../lib/api';
import { getToken } from './auth';
import { CreateTeamMemberDto, TeamMember, UpdateTeamMemberDto } from '@ai-coo/shared-types';

export async function createTeamMemberAction(dto: CreateTeamMemberDto) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const member = await fetchApi<TeamMember>('/team', {
      method: 'POST',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/settings');
    return { success: true, member };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal menambahkan anggota tim.',
    };
  }
}

export async function updateTeamMemberAction(id: string, dto: UpdateTeamMemberDto) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    const member = await fetchApi<TeamMember>(`/team/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
      token,
    });

    revalidatePath('/settings');
    return { success: true, member };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal memperbarui anggota tim.',
    };
  }
}

export async function resetTeamPasswordAction(id: string, password: string) {
  try {
    const token = await getToken();
    if (!token) throw new Error('Sesi berakhir, silakan login ulang.');

    await fetchApi(`/team/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword: password }),
      token,
    });

    revalidatePath('/settings');
    return { success: true };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Gagal mengatur ulang kata sandi.',
    };
  }
}
