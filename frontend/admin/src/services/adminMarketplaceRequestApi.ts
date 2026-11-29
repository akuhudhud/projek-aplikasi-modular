
import { adminApi } from './adminApiClient';

export interface MarketplaceRequestFilters {
  search?: string;
  status?: 'OPEN' | 'AWARDED' | 'CANCELLED' | 'EXPIRED';
  task_class?: 'PICKUP_DELIVERY' | 'NON_DELIVERY';
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

export interface MarketplaceRequestCustomer {
  account_id: string;
  profile_name: string;
  phone: string | null;
}

export interface MarketplaceRequestSummary {
  request_id: string;
  task_class: string;
  description: string;
  status: string;
  customer: MarketplaceRequestCustomer | null;
  quotation_count: number;
  quotation_total_amount: string | number | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MarketplaceRequestPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface MarketplaceRequestListResult {
  requests: MarketplaceRequestSummary[];
  pagination: MarketplaceRequestPagination;
}

export interface MarketplaceRequestPerson {
  account_id: string;
  profile_name: string;
  phone: string | null;
  email?: string | null;
  account_status?: string;
}

export interface MarketplaceRequestQuotation {
  quotation_id: string;
  amount: string | number;
  currency: string;
  message: string | null;
  status: string;
  expires_at: string | null;
  accepted_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
  runner: MarketplaceRequestPerson | null;
}

export interface MarketplaceRequestDetail {
  request_id: string;
  source_type: string;
  task_class: string;
  description: string;
  status: string;
  customer: MarketplaceRequestPerson | null;
  target_runner: MarketplaceRequestPerson | null;
  locations: {
    pickup: Record<string, unknown> | null;
    delivery: Record<string, unknown> | null;
    task: Record<string, unknown> | null;
  };
  winning_quotation_id: string | null;
  quotation_summary: {
    count: number;
    total_amount: string | number | null;
  };
  quotations: MarketplaceRequestQuotation[];
  expires_at: string | null;
  awarded_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export async function getMarketplaceRequests(
  filters: MarketplaceRequestFilters = {}
): Promise<MarketplaceRequestListResult> {
  const response = await adminApi.get<
    ApiResponse<MarketplaceRequestListResult>
  >('/admin/marketplace-requests', {
    params: filters
  });

  return response.data.data;
}

export async function getMarketplaceRequestDetail(
  requestId: string
): Promise<MarketplaceRequestDetail> {
  const response = await adminApi.get<
    ApiResponse<{ request: MarketplaceRequestDetail }>
  >(`/admin/marketplace-requests/${encodeURIComponent(requestId)}`);

  return response.data.data.request;
}
