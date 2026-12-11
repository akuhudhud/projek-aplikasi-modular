
import axios from 'axios';

export interface CustomerDeliveryLocation {
    address: string;
    latitude: number;
    longitude: number;
    contact_name?: string | null;
    phone?: string | null;
}

export interface CustomerCustomDeliveryRating {
    rating: number;
    review: string | null;
}

export interface CustomerCustomDelivery {
    custom_delivery_id: string;
    customer_account_id: string;
    target_runner_account_id: string | null;
    assigned_runner_account_id: string | null;
    source_type: string;
    task_class: 'PICKUP_DELIVERY';
    description: string;
    pickup_location_snapshot: CustomerDeliveryLocation;
    delivery_location_snapshot: CustomerDeliveryLocation;
    status: string;
    winning_quotation_id: string | null;
    expires_at: string | null;
    awarded_at: string | null;
    assigned_at: string | null;
    started_at: string | null;
    pickup_arrived_at: string | null;
    picked_up_at: string | null;
    drop_arrived_at: string | null;
    completed_at: string | null;
    has_completion_proof: boolean;
    platform_fee_rate: string | null;
    platform_fee_amount: string | null;
    customer_total: string | null;
    rating?: CustomerCustomDeliveryRating | null;
    created_at: string;
    updated_at: string;
    quotations_count: number;
}

export interface CustomerCustomDeliveryQuotation {
    quotation_id: string;
    custom_delivery_id: string;
    amount: string | number;
    currency: string;
    message: string | null;
    status: string;
    expires_at: string | null;
    accepted_at: string | null;
    withdrawn_at: string | null;
    created_at: string;
    runner_profile: {
        profile_name: string;
    } | null;
}

export interface CustomerCustomDeliveryDetail {
    custom_delivery: CustomerCustomDelivery;
    quotations: CustomerCustomDeliveryQuotation[];
}

export interface CustomerCustomDeliveryPagination {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
}

export interface CustomerCustomDeliverySummary {
    active_total: number;
}

export interface CustomerCustomDeliveryListResult {
    custom_deliveries: CustomerCustomDelivery[];
    pagination: CustomerCustomDeliveryPagination;
    summary: CustomerCustomDeliverySummary | null;
}

export interface CustomerQuotationPreview {
    custom_delivery_id: string;
    quotation_id: string;
    quotation_amount: string;
    platform_fee_rate: string;
    platform_fee: string;
    customer_total: string;
    currency: string;
}

export interface CustomerCustomDeliveryRatingPayload {
    rating: number;
    review?: string | null;
}

interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data: T;
}

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL ?? '/',
    withCredentials: true,
    withXSRFToken: true,
    headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    },
});

export const customerCustomDeliveryApi = {
    async list(page = 1): Promise<CustomerCustomDeliveryListResult> {
        const response = await api.get<
            ApiResponse<CustomerCustomDeliveryListResult>
        >('/api/custom-deliveries', {
            params: {
                view: 'mine',
                page,
                per_page: 25,
            },
        });

        return response.data.data;
    },

    async get(
        customDeliveryId: string,
    ): Promise<CustomerCustomDeliveryDetail> {
        const response = await api.get<
            ApiResponse<CustomerCustomDeliveryDetail>
        >(
            `/api/custom-deliveries/${encodeURIComponent(customDeliveryId)}`,
        );

        return response.data.data;
    },

    async submitRating(
        customDeliveryId: string,
        payload: CustomerCustomDeliveryRatingPayload,
    ): Promise<CustomerCustomDeliveryRating> {
        const response = await api.post<
            ApiResponse<{ rating: CustomerCustomDeliveryRating }>
        >(
            `/api/custom-deliveries/${encodeURIComponent(customDeliveryId)}/rating`,
            payload,
        );

        return response.data.data.rating;
    },

    async updateRating(
        customDeliveryId: string,
        payload: CustomerCustomDeliveryRatingPayload,
    ): Promise<CustomerCustomDeliveryRating> {
        const response = await api.patch<
            ApiResponse<{ rating: CustomerCustomDeliveryRating }>
        >(
            `/api/custom-deliveries/${encodeURIComponent(customDeliveryId)}/rating`,
            payload,
        );

        return response.data.data.rating;
    },

    async create(payload: {
        description: string;
        pickup_location_snapshot: CustomerDeliveryLocation;
        delivery_location_snapshot: CustomerDeliveryLocation;
        target_runner_slug?: string | null;
        expires_at?: string;
    }): Promise<CustomerCustomDelivery> {
        const response = await api.post<
            ApiResponse<{ custom_delivery: CustomerCustomDelivery }>
        >('/api/custom-deliveries', payload);

        return response.data.data.custom_delivery;
    },

    async previewQuotation(
        customDeliveryId: string,
        quotationId: string,
    ): Promise<CustomerQuotationPreview> {
        const response = await api.get<
            ApiResponse<{ price_breakdown: CustomerQuotationPreview }>
        >(
            `/api/custom-deliveries/${encodeURIComponent(customDeliveryId)}` +
            `/quotations/${encodeURIComponent(quotationId)}/preview`,
        );

        return response.data.data.price_breakdown;
    },

    async awardQuotation(
        customDeliveryId: string,
        quotationId: string,
        confirmedFeeRate: string,
    ): Promise<CustomerCustomDelivery> {
        const response = await api.post<
            ApiResponse<{ custom_delivery: CustomerCustomDelivery }>
        >(
            `/api/custom-deliveries/${encodeURIComponent(customDeliveryId)}` +
            `/quotations/${encodeURIComponent(quotationId)}/award`,
            {
                confirmed_fee_rate: confirmedFeeRate,
            },
        );

        return response.data.data.custom_delivery;
    },
};
