
import { adminApi } from './adminApiClient';

export type CoreTaskStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CoreTaskFilters {
  search?: string;
  status?: CoreTaskStatus;
  task_type?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

export interface CoreTaskPerson {
  account_id: string;
  profile_name: string | null;
}

export interface CoreTaskSummary {
  task_id: string;
  module_key: string;
  task_type: string;
  source_type: string;
  source_id: string;
  status: CoreTaskStatus;
  creator: CoreTaskPerson | null;
  runner: CoreTaskPerson | null;
  rating_count: number;
  assigned_at: string | null;
  started_at: string | null;
  arrived_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoreTaskPagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface CoreTaskListResult {
  tasks: CoreTaskSummary[];
  pagination: CoreTaskPagination;
}

export interface CoreTaskDetail
  extends Omit<CoreTaskSummary, 'rating_count'> {
  arrival_latitude: string | null;
  arrival_longitude: string | null;
  marketplace_request: {
    request_id: string;
    description: string;
    task_class: string;
    status: string;
    created_at: string;
  } | null;
  rating: {
    rating_id: string;
    rating: number;
    review: string | null;
    created_at: string;
  } | null;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface CoreTaskDetailResponse {
  task: Omit<CoreTaskDetail, 'marketplace_request' | 'rating'>;
  marketplace_request: CoreTaskDetail['marketplace_request'];
  rating: CoreTaskDetail['rating'];
}

export async function getCoreTasks(
  filters: CoreTaskFilters = {}
): Promise<CoreTaskListResult> {
  const response = await adminApi.get<
    ApiResponse<CoreTaskListResult>
  >('/admin/marketplace-tasks', {
    params: filters
  });

  return response.data.data;
}

export async function getCoreTaskDetail(
  taskId: string
): Promise<CoreTaskDetail> {
  const response = await adminApi.get<
    ApiResponse<CoreTaskDetailResponse>
  >(`/admin/marketplace-tasks/${encodeURIComponent(taskId)}`);

  const result = response.data.data;

  return {
    ...result.task,
    marketplace_request: result.marketplace_request,
    rating: result.rating
  };
}
