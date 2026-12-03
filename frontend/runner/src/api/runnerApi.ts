
import axios from 'axios';

import type {
    RunnerAccount,
    RunnerPagination,
    RunnerPublicProfile,
    RunnerNotification,
    RunnerCustomDelivery,
    RunnerCustomDeliveryQuotation,
    RunnerCustomDeliveryListResult,
    RunnerCustomDeliveryDetailResult,
    RunnerCustomDeliveryQuotationPayload,
    RunnerCustomDeliveryCoordinates,
} from './types';

export const RUNNER_SESSION_EXPIRED_EVENT =
    'runner-session-expired';

interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data: T;
}

interface AccountData {
    account: RunnerAccount;
}

interface LoginPayload {
    phone?: string;
    email?: string;
    password: string;
}

interface ProfileData {
    profile: RunnerPublicProfile | null;
}

interface NotificationsData {
    notifications: RunnerNotification[];
    summary: {
        unread_total: number;
    };
    pagination: RunnerPagination;
}

interface CustomDeliveryQuotationData {
    quotation: RunnerCustomDeliveryQuotation;
}

interface CustomDeliveryLifecycleData {
    custom_delivery: Partial<RunnerCustomDelivery>;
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

function isProtectedSessionEndpoint(url?: string): boolean {
    if (!url) {
        return false;
    }

    const pathname = url.split('?')[0].replace(/\/+$/, '');

    return (
        pathname === '/web/auth/me'
        || pathname === '/web/auth/logout'
        || pathname.startsWith('/web/runner/')
        || pathname.startsWith('/api/custom-deliveries')
    );
}

api.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        if (
            axios.isAxiosError(error)
            && error.response?.status === 401
            && isProtectedSessionEndpoint(error.config?.url)
            && typeof window !== 'undefined'
        ) {
            window.dispatchEvent(
                new Event(RUNNER_SESSION_EXPIRED_EVENT),
            );
        }

        return Promise.reject(error);
    },
);

function customDeliveryUrl(customDeliveryId: string): string {
    return `/api/custom-deliveries/${encodeURIComponent(customDeliveryId)}`;
}

export const runnerApi = {
    /* Authentication */

    async login(payload: LoginPayload): Promise<RunnerAccount> {
        const response = await api.post<ApiResponse<AccountData>>(
            '/web/auth/login',
            payload,
        );

        return response.data.data.account;
    },

    async me(): Promise<RunnerAccount> {
        const response = await api.get<ApiResponse<AccountData>>(
            '/web/auth/me',
        );

        return response.data.data.account;
    },

    async logout(): Promise<void> {
        await api.post('/web/auth/logout');
    },

    /* Notifications */

    async getNotifications(page = 1): Promise<NotificationsData> {
        const response = await api.get<ApiResponse<NotificationsData>>(
            '/web/runner/notifications',
            {
                params: { page },
            },
        );

        return response.data.data;
    },

    async markNotificationAsRead(
        notificationId: string,
    ): Promise<void> {
        await api.patch(
            `/web/runner/notifications/${encodeURIComponent(notificationId)}/read`,
        );
    },

    /* Custom Delivery - Listing */

    async getAvailableCustomDeliveries(
        page = 1,
        perPage = 25,
    ): Promise<RunnerCustomDeliveryListResult> {
        const response = await api.get<
            ApiResponse<RunnerCustomDeliveryListResult>
        >(
            '/api/custom-deliveries',
            {
                params: {
                    view: 'available',
                    page,
                    per_page: perPage,
                },
            },
        );

        return response.data.data;
    },

    async getAssignedCustomDeliveries(
        page = 1,
        perPage = 25,
    ): Promise<RunnerCustomDeliveryListResult> {
        const response = await api.get<
            ApiResponse<RunnerCustomDeliveryListResult>
        >(
            '/api/custom-deliveries',
            {
                params: {
                    view: 'assigned',
                    page,
                    per_page: perPage,
                },
            },
        );

        return response.data.data;
    },

    async getRunnerCustomDeliveryHistory(
        page = 1,
        perPage = 25,
    ): Promise<RunnerCustomDeliveryListResult> {
        const response = await api.get<
            ApiResponse<RunnerCustomDeliveryListResult>
        >(
            '/api/custom-deliveries',
            {
                params: {
                    view: 'history',
                    page,
                    per_page: perPage,
                },
            },
        );

        return response.data.data;
    },

    async getCustomDelivery(
        customDeliveryId: string,
    ): Promise<RunnerCustomDeliveryDetailResult> {
        const response = await api.get<
            ApiResponse<RunnerCustomDeliveryDetailResult>
        >(
            customDeliveryUrl(customDeliveryId),
        );

        return response.data.data;
    },

    /* Custom Delivery - Quotation */

    async submitCustomDeliveryQuotation(
        customDeliveryId: string,
        payload: RunnerCustomDeliveryQuotationPayload,
    ): Promise<RunnerCustomDeliveryQuotation> {
        const response = await api.post<
            ApiResponse<CustomDeliveryQuotationData>
        >(
            `${customDeliveryUrl(customDeliveryId)}/quotations`,
            payload,
        );

        return response.data.data.quotation;
    },

    async withdrawCustomDeliveryQuotation(
        customDeliveryId: string,
        quotationId: string,
    ): Promise<RunnerCustomDeliveryQuotation> {
        const response = await api.delete<
            ApiResponse<CustomDeliveryQuotationData>
        >(
            `${customDeliveryUrl(customDeliveryId)}/quotations/${encodeURIComponent(quotationId)}`,
        );

        return response.data.data.quotation;
    },

    /* Custom Delivery - Lifecycle */

    async startCustomDelivery(
        customDeliveryId: string,
    ): Promise<Partial<RunnerCustomDelivery>> {
        const response = await api.post<
            ApiResponse<CustomDeliveryLifecycleData>
        >(
            `${customDeliveryUrl(customDeliveryId)}/start`,
        );

        return response.data.data.custom_delivery;
    },

    async arriveCustomDeliveryPickup(
        customDeliveryId: string,
        coordinates: RunnerCustomDeliveryCoordinates,
    ): Promise<Partial<RunnerCustomDelivery>> {
        const response = await api.post<
            ApiResponse<CustomDeliveryLifecycleData>
        >(
            `${customDeliveryUrl(customDeliveryId)}/arrive-pickup`,
            coordinates,
        );

        return response.data.data.custom_delivery;
    },

    async confirmCustomDeliveryPickup(
        customDeliveryId: string,
    ): Promise<Partial<RunnerCustomDelivery>> {
        const response = await api.post<
            ApiResponse<CustomDeliveryLifecycleData>
        >(
            `${customDeliveryUrl(customDeliveryId)}/confirm-pickup`,
        );

        return response.data.data.custom_delivery;
    },

    async arriveCustomDeliveryDrop(
        customDeliveryId: string,
        coordinates: RunnerCustomDeliveryCoordinates,
    ): Promise<Partial<RunnerCustomDelivery>> {
        const response = await api.post<
            ApiResponse<CustomDeliveryLifecycleData>
        >(
            `${customDeliveryUrl(customDeliveryId)}/arrive-drop`,
            coordinates,
        );

        return response.data.data.custom_delivery;
    },

    async completeCustomDelivery(
        customDeliveryId: string,
        completionProof: File,
    ): Promise<Partial<RunnerCustomDelivery>> {
        const formData = new FormData();

        formData.append(
            'completion_proof',
            completionProof,
            completionProof.name,
        );

        const response = await api.post<
            ApiResponse<CustomDeliveryLifecycleData>
        >(
            `${customDeliveryUrl(customDeliveryId)}/complete`,
            formData,
        );

        return response.data.data.custom_delivery;
    },

    async getCustomDeliveryCompletionProof(
        customDeliveryId: string,
    ): Promise<Blob> {
        const response = await api.get<Blob>(
            `${customDeliveryUrl(customDeliveryId)}/completion-proof`,
            {
                responseType: 'blob',
                headers: {
                    Accept: 'image/*',
                },
            },
        );

        return response.data;
    },

    /* Runner Public Profile */

    async getProfile(): Promise<RunnerPublicProfile | null> {
        const response = await api.get<ApiResponse<ProfileData>>(
            '/web/runner/profile',
        );

        return response.data.data.profile;
    },

    async saveProfile(
        payload: {
            public_slug: string;
            bio?: string | null;
            base_location?: string | null;
            service_area?: string | null;
            services?: string[];
            is_published?: boolean;
        },
    ): Promise<RunnerPublicProfile> {
        const response = await api.post<ApiResponse<ProfileData>>(
            '/web/runner/profile',
            payload,
        );

        if (!response.data.data.profile) {
            throw new Error('Respons profil tidak sah.');
        }

        return response.data.data.profile;
    },
};
