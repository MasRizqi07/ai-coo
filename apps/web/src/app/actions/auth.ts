'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { fetchApi } from '../../lib/api';
import { AuthResponse, LoginDto, RegisterDto, UserProfile } from '@ai-coo/shared-types';

const TOKEN_NAME = 'ai_coo_token';

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 60 * 60 * 24,
  path: '/',
};

type AuthApiPayload = AuthResponse & { access_token?: string };

export async function loginAction(dto: LoginDto) {
  try {
    const response = await fetchApi<AuthApiPayload>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(dto),
    });

    const token = response.accessToken || response.access_token;
    if (!token) {
      return { success: false, error: 'Token sesi tidak diterima dari server.' };
    }

    const cookieStore = await cookies();
    cookieStore.set(TOKEN_NAME, token, COOKIE_OPTIONS);

    return {
      success: true,
      role: response.user?.role ?? 'OWNER',
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Login gagal. Periksa email dan kata sandi.',
    };
  }
}

export async function registerAction(dto: RegisterDto) {
  try {
    const response = await fetchApi<AuthApiPayload>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(dto),
    });

    const token = response.accessToken || response.access_token;
    if (!token) {
      return { success: false, error: 'Token sesi tidak diterima dari server.' };
    }

    const cookieStore = await cookies();
    cookieStore.set(TOKEN_NAME, token, COOKIE_OPTIONS);

    return {
      success: true,
      role: response.user?.role ?? 'OWNER',
    };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Pendaftaran gagal.',
    };
  }
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete(TOKEN_NAME);
  redirect('/login');
}

export async function getToken() {
  const cookieStore = await cookies();
  return cookieStore.get(TOKEN_NAME)?.value;
}

export async function getMeAction(): Promise<UserProfile | null> {
  const token = await getToken();
  if (!token) return null;
  try {
    return await fetchApi<UserProfile>('/auth/me', { token });
  } catch {
    return null;
  }
}
