
import { adminApi } from './adminApiClient';

export interface PlatformFeeSetting {
  fee_rate: string;
  updated_by_account_id: string | null;
  updated_at: string | null;
}

export interface PlatformFeeHistoryItem {
  history_id: string;
  previous_rate: string | null;
  new_rate: string;
  changed_by_account_id: string | null;
  reason: string | null;
  changed_at: string;
  changed_by: {
    id: string;
    profile_name: string;
    role: string;
  } | null;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export async function getPlatformFee(): Promise<PlatformFeeSetting> {
  const response = await adminApi.get<ApiResponse<PlatformFeeSetting>>(
    '/admin/platform-fee/'
  );

  return response.data.data;
}

export async function getPlatformFeeHistory(
  limit = 50
): Promise<PlatformFeeHistoryItem[]> {
  const response = await adminApi.get<
    ApiResponse<{ items: PlatformFeeHistoryItem[] }>
  >('/admin/platform-fee/history', {
    params: { limit }
  });

  return response.data.data.items;
}

export async function updatePlatformFee(
  feeRate: string,
  reason: string
): Promise<PlatformFeeSetting> {
  const response = await adminApi.put<ApiResponse<PlatformFeeSetting>>(
    '/admin/platform-fee/',
    {
      fee_rate: feeRate,
      reason: reason.trim() || null
    }
  );

  return response.data.data;
}
