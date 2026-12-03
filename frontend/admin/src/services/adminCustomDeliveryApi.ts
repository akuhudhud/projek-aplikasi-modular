import { adminApi } from './adminApiClient';

export type CustomDeliveryStatus =
  | 'OPEN'
  | 'AWARDED'
  | 'ASSIGNED'
  | 'TO_PICKUP'
  | 'ARRIVED_PICKUP'
  | 'TO_DROP'
  | 'ARRIVED_DROP'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export type FeeDebitStatus =
  | 'NOT_DUE'
  | 'PENDING'
  | 'DEBITED';

export interface CustomDeliveryFilters {
  search?: string;
  status?: CustomDeliveryStatus;
  fee_debit_status?: FeeDebitStatus;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

export interface CustomDeliveryPerson {
  account_id: string;
  profile_name: string;
  phone: string | null;
  email?: string | null;
  account_status?: string;
}

export interface CustomDeliverySummary {
  custom_delivery_id: string;
  description: string | null;
  status: CustomDeliveryStatus;
  customer: CustomDeliveryPerson | null;
  runner: CustomDeliveryPerson | null;
  quotations_count: number;
  customer_total: string | number | null;
  platform_fee_amount: string | number | null;
  fee_debit_status: FeeDebitStatus;
  expires_at: string | null;
  awarded_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomDeliveryPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface CustomDeliveryListResult {
  custom_deliveries: CustomDeliverySummary[];
  pagination: CustomDeliveryPagination;
}

export interface CustomDeliveryQuotation {
  quotation_id: string;
  amount: string | number;
  currency: string;
  message: string | null;
  status: string;
  runner: CustomDeliveryPerson | null;
  expires_at: string | null;
  accepted_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
}

export interface CustomDeliveryDetail {
  custom_delivery_id: string;
  source_type: string;
  task_class: string;
  description: string | null;
  status: CustomDeliveryStatus;
  customer: CustomDeliveryPerson | null;
  target_runner: CustomDeliveryPerson | null;
  assigned_runner: CustomDeliveryPerson | null;
  locations: {
    pickup: Record<string, unknown> | null;
    delivery: Record<string, unknown> | null;
  };
  winning_quotation_id: string | null;
  quotations_count: number;
  quotations: CustomDeliveryQuotation[];
  expires_at: string | null;
  awarded_at: string | null;
  assigned_at: string | null;
  started_at: string | null;
  pickup_arrived_at: string | null;
  picked_up_at: string | null;
  drop_arrived_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  has_completion_proof: boolean;
  platform_fee: {
    rate: string | number | null;
    amount: string | number | null;
    debit_status: FeeDebitStatus;
    debited_at: string | null;
  };
  customer_total: string | number | null;
  created_at: string;
  updated_at: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export async function getCustomDeliveries(
  filters: CustomDeliveryFilters = {}
): Promise<CustomDeliveryListResult> {
  const response = await adminApi.get<
    ApiResponse<CustomDeliveryListResult>
  >('/admin/custom-deliveries', {
    params: filters
  });

  return response.data.data;
}

export async function getCustomDeliveryDetail(
  customDeliveryId: string
): Promise<CustomDeliveryDetail> {
  const response = await adminApi.get<
    ApiResponse<{ custom_delivery: CustomDeliveryDetail }>
  >(
    `/admin/custom-deliveries/${encodeURIComponent(customDeliveryId)}`
  );

  return response.data.data.custom_delivery;
}
