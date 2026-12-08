
import { adminApi } from './adminApiClient';

export interface FinanceSummary {
  generated_at: string;
  period: {
    date_from: string | null;
    date_to: string | null;
  };
  platform_income: number;
  runner_income: number;
  top_up_total: number;
  completed_deliveries: number;
  pending_platform_fees_count?: number;
  pending_platform_fees_total?: number;
  runner_credit: {
    wallet_count: number;
    total_balance: number;
    negative_balance_count: number;
  };
  pending_top_ups: number;
}

export interface FinancePagination {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface FinanceTransaction {
  transaction_id: string;
  account_id: string;
  profile_name: string | null;
  phone: string | null;
  type: string;
  direction: 'CREDIT' | 'DEBIT';
  amount: number;
  balance_before: number;
  balance_after: number;
  currency: string;
  reference_type: string | null;
  reference_id: string | null;
  description: string | null;
  created_at: string | null;
}

export interface RunnerCreditWallet {
  wallet_id: string;
  account_id: string;
  profile_name: string | null;
  phone: string | null;
  runner_status: string | null;
  balance: number;
  currency: string;
  wallet_status: string;
  updated_at: string | null;
}

export interface PendingPlatformFee {
  custom_delivery_id: string;
  runner_account_id: string | null;
  runner_name: string | null;
  runner_phone: string | null;
  platform_fee_amount: number;
  currency: string;
  completed_at: string | null;
  fee_debit_status: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface PaginatedResult<T> {
  items: T[];
  pagination: FinancePagination;
}

export interface FinanceFilters {
  date_from?: string;
  date_to?: string;
}

export interface TransactionFilters extends FinanceFilters {
  type?: string;
  direction?: 'CREDIT' | 'DEBIT' | '';
  search?: string;
  page?: number;
  per_page?: number;
}

export interface RunnerCreditFilters {
  search?: string;
  negative_only?: boolean;
  page?: number;
  per_page?: number;
}

export interface PendingPlatformFeeFilters extends FinanceFilters {
  search?: string;
  page?: number;
  per_page?: number;
}

export async function getFinanceSummary(
  filters: FinanceFilters = {}
): Promise<FinanceSummary> {
  const response = await adminApi.get<ApiResponse<FinanceSummary>>(
    '/admin/finance/summary',
    { params: filters }
  );

  return response.data.data;
}

export async function getFinanceTransactions(
  filters: TransactionFilters = {}
): Promise<PaginatedResult<FinanceTransaction>> {
  const response = await adminApi.get<
    ApiResponse<PaginatedResult<FinanceTransaction>>
  >('/admin/finance/transactions', {
    params: filters
  });

  return response.data.data;
}

export async function getRunnerCreditWallets(
  filters: RunnerCreditFilters = {}
): Promise<PaginatedResult<RunnerCreditWallet>> {
  const response = await adminApi.get<
    ApiResponse<PaginatedResult<RunnerCreditWallet>>
  >('/admin/finance/runner-credits', {
    params: filters
  });

  return response.data.data;
}

export async function getPendingPlatformFees(
  filters: PendingPlatformFeeFilters = {}
): Promise<PaginatedResult<PendingPlatformFee>> {
  const response = await adminApi.get<
    ApiResponse<PaginatedResult<PendingPlatformFee>>
  >('/admin/finance/pending-platform-fees', {
    params: filters
  });

  return response.data.data;
}
