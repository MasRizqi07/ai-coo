'use server';

import { fetchApi } from '../../lib/api';
import { HealthStatusResponse } from '@ai-coo/shared-types';

export async function checkSystemHealthAction(): Promise<{
  success: boolean;
  data?: HealthStatusResponse;
  error?: string;
}> {
  try {
    const data = await fetchApi<HealthStatusResponse>('/health');
    return { success: true, data };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Server API tidak dapat dijangkau',
    };
  }
}
