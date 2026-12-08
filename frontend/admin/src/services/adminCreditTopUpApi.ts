
import { adminApi } from './adminApiClient';

export type CreditTopUpStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ALL';

export interface CreditTopUpFilters {
  status?: CreditTopUpStatus;
  page?: number;
  per_page?: number;
}

export interface CreditTopUpAccount {
  id: string;
  profile_name: string;
  phone: string | null;
  email: string | null;
}

export interface CreditTopUpReviewer {
  id: string;
  profile_name: string;
}

export interface CreditTopUpRequest {
  top_up_id: string;
  account_id: string;
  wallet_id: string;
  reference_code: string;
  amount: string | number;
  currency: string;
  payment_method: string;
  payment_reference: string | null;
  status: CreditTopUpStatus;
  rejection_reason: string | null;
  reviewed_by_account_id: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  account: CreditTopUpAccount | null;
  reviewer: CreditTopUpReviewer | null;
}

export interface CreditTopUpPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface CreditTopUpListResult {
  items: CreditTopUpRequest[];
  pagination: CreditTopUpPagination;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export async function getCreditTopUps(
  filters: CreditTopUpFilters = {}
): Promise<CreditTopUpListResult> {
  const response = await adminApi.get<
    ApiResponse<CreditTopUpListResult>
  >('/admin/credit/top-ups', {
    params: filters
  });

  return response.data.data;
}

export async function getCreditTopUpProof(
  topUpId: string
): Promise<Blob> {
  const response = await adminApi.get(
    `/admin/credit/top-ups/${encodeURIComponent(topUpId)}/proof`,
    {
      responseType: 'blob'
    }
  );

  return response.data as Blob;
}

export async function approveCreditTopUp(
  topUpId: string
): Promise<void> {
  await adminApi.post(
    `/admin/credit/top-ups/${encodeURIComponent(topUpId)}/approve`
  );
}

export async function rejectCreditTopUp(
  topUpId: string,
  reason: string
): Promise<void> {
  await adminApi.post(
    `/admin/credit/top-ups/${encodeURIComponent(topUpId)}/reject`,
    { reason }
  );
}
