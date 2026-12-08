
import axios from 'axios';

export interface RunnerCreditBalance {
    balance: string;
    currency: string;
    status: string;
    can_access_tasks: boolean;
}

export interface RunnerCreditTopUp {
    top_up_id: string;
    reference_code: string;
    amount: string;
    currency: string;
    payment_method: string;
    payment_reference: string | null;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    rejection_reason: string | null;
    reviewed_at: string | null;
    created_at: string;
}

interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data: T;
}

interface CreditBalanceData {
    balance: string;
    currency: string;
    status: string;
    can_access_tasks: boolean;
}

interface PaginatedData<T> {
    items: T[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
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

api.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        if (
            axios.isAxiosError(error)
            && error.response?.status === 401
            && typeof window !== 'undefined'
        ) {
            window.dispatchEvent(
                new Event('runner-session-expired'),
            );
        }

        return Promise.reject(error);
    },
);

export const runnerCreditApi = {
    async getBalance(): Promise<RunnerCreditBalance> {
        const response = await api.get<
            ApiResponse<CreditBalanceData>
        >('/api/me/credit');

        return response.data.data;
    },

    async getTopUps(): Promise<PaginatedData<RunnerCreditTopUp>> {
        const response = await api.get<
            ApiResponse<PaginatedData<RunnerCreditTopUp>>
        >('/api/me/credit/top-ups');

        return response.data.data;
    },

    async submitTopUp(payload: {
        amount: string;
        payment_reference: string;
        proof: File;
    }): Promise<RunnerCreditTopUp> {
        const formData = new FormData();

        formData.append('amount', payload.amount);
        formData.append(
            'payment_reference',
            payload.payment_reference,
        );
        formData.append('proof', payload.proof, payload.proof.name);

        const response = await api.post<
            ApiResponse<{ top_up: RunnerCreditTopUp }>
        >('/api/me/credit/top-ups', formData);

        return response.data.data.top_up;
    },
};
