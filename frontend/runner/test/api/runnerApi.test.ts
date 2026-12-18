
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockIsAxiosError = vi.hoisted(() => vi.fn());

const mockApi = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
        response: {
            use: vi.fn(),
        },
    },
}));

vi.mock('axios', () => ({
    default: {
        create: vi.fn(() => mockApi),
        isAxiosError: mockIsAxiosError,
    },
}));

import {
    RUNNER_SESSION_EXPIRED_EVENT,
    runnerApi,
} from '../../src/api/runnerApi';

const account = {
    id: 'account-001',
    uuid: 'uuid-001',
    phone: '0123456789',
    email: 'runner@example.com',
    profile_name: 'Runner Test',
    status: 'ACTIVE',
} as never;

const notification = {
    id: 'notification-001',
    title: 'Tugasan baharu',
    message: 'Permintaan penghantaran tersedia.',
    type: 'CUSTOM_DELIVERY',
    is_read: false,
    created_at: '2026-12-18T10:00:00Z',
} as never;

const quotation = {
    id: 'quotation-001',
    quotation_id: 'quotation-001',
    amount: '25.00',
    platform_fee: '2.00',
    total_amount: '27.00',
    status: 'PENDING',
} as never;

const customDelivery = {
    id: 'delivery-001',
    reference_code: 'CD-001',
    status: 'AWARDED',
} as never;

const coordinates = {
    latitude: 6.123456,
    longitude: 116.123456,
};

const quotationPayload = {
    amount: '25.00',
    notes: 'Kos penghantaran dan upah.',
} as never;

const profile = {
    public_slug: 'runner-test',
    bio: 'Runner kawasan Tuaran.',
    base_location: 'Tuaran',
    service_area: 'Tuaran',
    services: ['CUSTOM_DELIVERY'],
    is_published: true,
} as never;

function getResponseHandler() {
    const handler = mockApi.interceptors.response.use.mock.calls[0]?.[1];

    if (typeof handler !== 'function') {
        throw new Error('Response interceptor tidak didaftarkan.');
    }

    return handler as (error: unknown) => Promise<never>;
}

describe('runnerApi', () => {
    beforeEach(() => {
        mockApi.get.mockReset();
        mockApi.post.mockReset();
        mockApi.patch.mockReset();
        mockApi.delete.mockReset();
        mockIsAxiosError.mockReset();

        // Jangan reset atau clear interceptor di sini.
        // Interceptor didaftarkan sekali semasa modul runnerApi dimuatkan.
    });

    it('registers response interceptor', () => {
        expect(
            mockApi.interceptors.response.use,
        ).toHaveBeenCalledTimes(1);

        expect(
            mockApi.interceptors.response.use.mock.calls[0][0],
        ).toBeTypeOf('function');

        expect(
            mockApi.interceptors.response.use.mock.calls[0][1],
        ).toBeTypeOf('function');
    });

    it('returns the account after login', async () => {
        const payload = {
            email: 'runner@example.com',
            password: 'password123',
        };

        mockApi.post.mockResolvedValue({
            data: {
                data: { account },
            },
        });

        const result = await runnerApi.login(payload);

        expect(mockApi.post).toHaveBeenCalledWith(
            '/web/auth/login',
            payload,
        );

        expect(result).toEqual(account);
    });

    it('restores the authenticated account', async () => {
        mockApi.get.mockResolvedValue({
            data: {
                data: { account },
            },
        });

        const result = await runnerApi.me();

        expect(mockApi.get).toHaveBeenCalledWith(
            '/web/auth/me',
        );

        expect(result).toEqual(account);
    });

    it('logs out the current account', async () => {
        mockApi.post.mockResolvedValue({});

        await expect(
            runnerApi.logout(),
        ).resolves.toBeUndefined();

        expect(mockApi.post).toHaveBeenCalledWith(
            '/web/auth/logout',
        );
    });

    it('loads notifications using default page', async () => {
        const responseData = {
            notifications: [notification],
            summary: { unread_total: 1 },
            pagination: {
                current_page: 1,
                last_page: 1,
                per_page: 15,
                total: 1,
            },
        };

        mockApi.get.mockResolvedValue({
            data: { data: responseData },
        });

        const result = await runnerApi.getNotifications();

        expect(mockApi.get).toHaveBeenCalledWith(
            '/web/runner/notifications',
            { params: { page: 1 } },
        );

        expect(result).toEqual(responseData);
    });

    it('loads notifications using requested page', async () => {
        mockApi.get.mockResolvedValue({
            data: {
                data: {
                    notifications: [],
                    summary: { unread_total: 0 },
                    pagination: {},
                },
            },
        });

        await runnerApi.getNotifications(3);

        expect(mockApi.get).toHaveBeenCalledWith(
            '/web/runner/notifications',
            { params: { page: 3 } },
        );
    });

    it('marks notification as read with encoded ID', async () => {
        mockApi.patch.mockResolvedValue({});

        await runnerApi.markNotificationAsRead('notification/001');

        expect(mockApi.patch).toHaveBeenCalledWith(
            '/web/runner/notifications/notification%2F001/read',
        );
    });

    it('loads available Custom Delivery requests', async () => {
        const responseData = {
            items: [customDelivery],
            pagination: {},
        };

        mockApi.get.mockResolvedValue({
            data: { data: responseData },
        });

        const result = await runnerApi.getAvailableCustomDeliveries();

        expect(mockApi.get).toHaveBeenCalledWith(
            '/api/custom-deliveries',
            {
                params: {
                    view: 'available',
                    page: 1,
                    per_page: 25,
                },
            },
        );

        expect(result).toEqual(responseData);
    });

    it('loads assigned Custom Delivery requests', async () => {
        mockApi.get.mockResolvedValue({
            data: { data: { items: [], pagination: {} } },
        });

        await runnerApi.getAssignedCustomDeliveries(2, 10);

        expect(mockApi.get).toHaveBeenCalledWith(
            '/api/custom-deliveries',
            {
                params: {
                    view: 'assigned',
                    page: 2,
                    per_page: 10,
                },
            },
        );
    });

    it('loads Custom Delivery history', async () => {
        mockApi.get.mockResolvedValue({
            data: { data: { items: [], pagination: {} } },
        });

        await runnerApi.getRunnerCustomDeliveryHistory(4, 15);

        expect(mockApi.get).toHaveBeenCalledWith(
            '/api/custom-deliveries',
            {
                params: {
                    view: 'history',
                    page: 4,
                    per_page: 15,
                },
            },
        );
    });

    it('loads Custom Delivery detail using encoded ID', async () => {
        mockApi.get.mockResolvedValue({
            data: {
                data: {
                    custom_delivery: customDelivery,
                    quotation: null,
                },
            },
        });

        const result = await runnerApi.getCustomDelivery('delivery/001');

        expect(mockApi.get).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery%2F001',
        );

        expect(result).toEqual({
            custom_delivery: customDelivery,
            quotation: null,
        });
    });

    it('submits quotation for a Custom Delivery', async () => {
        mockApi.post.mockResolvedValue({
            data: {
                data: { quotation },
            },
        });

        const result = await runnerApi.submitCustomDeliveryQuotation(
            'delivery-001',
            quotationPayload,
        );

        expect(mockApi.post).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery-001/quotations',
            quotationPayload,
        );

        expect(result).toEqual(quotation);
    });

    it('withdraws quotation using encoded quotation ID', async () => {
        mockApi.delete.mockResolvedValue({
            data: {
                data: { quotation },
            },
        });

        const result = await runnerApi.withdrawCustomDeliveryQuotation(
            'delivery-001',
            'quotation/001',
        );

        expect(mockApi.delete).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery-001/quotations/quotation%2F001',
        );

        expect(result).toEqual(quotation);
    });

    it('starts an awarded Custom Delivery', async () => {
        const updated = {
            id: 'delivery-001',
            status: 'IN_PROGRESS',
        };

        mockApi.post.mockResolvedValue({
            data: {
                data: { custom_delivery: updated },
            },
        });

        const result = await runnerApi.startCustomDelivery('delivery-001');

        expect(mockApi.post).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery-001/start',
        );

        expect(result).toEqual(updated);
    });

    it('submits coordinates when arriving at pickup', async () => {
        const updated = {
            id: 'delivery-001',
            status: 'ARRIVED_PICKUP',
        };

        mockApi.post.mockResolvedValue({
            data: {
                data: { custom_delivery: updated },
            },
        });

        const result = await runnerApi.arriveCustomDeliveryPickup(
            'delivery-001',
            coordinates,
        );

        expect(mockApi.post).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery-001/arrive-pickup',
            coordinates,
        );

        expect(result).toEqual(updated);
    });

    it('confirms pickup without additional payload', async () => {
        const updated = {
            id: 'delivery-001',
            status: 'PICKED_UP',
        };

        mockApi.post.mockResolvedValue({
            data: {
                data: { custom_delivery: updated },
            },
        });

        const result = await runnerApi.confirmCustomDeliveryPickup(
            'delivery-001',
        );

        expect(mockApi.post).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery-001/confirm-pickup',
        );

        expect(result).toEqual(updated);
    });

    it('submits coordinates when arriving at drop location', async () => {
        const updated = {
            id: 'delivery-001',
            status: 'ARRIVED_DROP',
        };

        mockApi.post.mockResolvedValue({
            data: {
                data: { custom_delivery: updated },
            },
        });

        const result = await runnerApi.arriveCustomDeliveryDrop(
            'delivery-001',
            coordinates,
        );

        expect(mockApi.post).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery-001/arrive-drop',
            coordinates,
        );

        expect(result).toEqual(updated);
    });

    it('uploads completion proof as multipart form data', async () => {
        const proof = new File(
            ['completion proof'],
            'delivery-proof.jpg',
            { type: 'image/jpeg' },
        );

        const updated = {
            id: 'delivery-001',
            status: 'COMPLETED',
        };

        mockApi.post.mockResolvedValue({
            data: {
                data: { custom_delivery: updated },
            },
        });

        const result = await runnerApi.completeCustomDelivery(
            'delivery-001',
            proof,
        );

        expect(mockApi.post).toHaveBeenCalledTimes(1);

        const [endpoint, formData] = mockApi.post.mock.calls[0];

        expect(endpoint).toBe(
            '/api/custom-deliveries/delivery-001/complete',
        );

        expect(formData).toBeInstanceOf(FormData);

        const uploadedProof = formData.get('completion_proof');

        expect(uploadedProof).toBeInstanceOf(File);
        expect(uploadedProof).toHaveProperty(
            'name',
            'delivery-proof.jpg',
        );

        expect(result).toEqual(updated);
    });

    it('downloads completion proof as a Blob', async () => {
        const proof = new Blob(
            ['image-content'],
            { type: 'image/jpeg' },
        );

        mockApi.get.mockResolvedValue({
            data: proof,
        });

        const result = await runnerApi.getCustomDeliveryCompletionProof(
            'delivery-001',
        );

        expect(mockApi.get).toHaveBeenCalledWith(
            '/api/custom-deliveries/delivery-001/completion-proof',
            {
                responseType: 'blob',
                headers: { Accept: 'image/*' },
            },
        );

        expect(result).toBe(proof);
    });

    it('returns the published runner profile', async () => {
        mockApi.get.mockResolvedValue({
            data: {
                data: { profile },
            },
        });

        const result = await runnerApi.getProfile();

        expect(mockApi.get).toHaveBeenCalledWith(
            '/web/runner/profile',
        );

        expect(result).toEqual(profile);
    });

    it('supports an account without a public profile', async () => {
        mockApi.get.mockResolvedValue({
            data: {
                data: { profile: null },
            },
        });

        const result = await runnerApi.getProfile();

        expect(result).toBeNull();
    });

    it('loads runner profile analytics', async () => {
        const analytics = {
            rating_average: 4.8,
            total_reviews: 20,
            completed_tasks: 35,
        };

        mockApi.get.mockResolvedValue({
            data: {
                data: { analytics },
            },
        });

        const result = await runnerApi.getProfileAnalytics();

        expect(mockApi.get).toHaveBeenCalledWith(
            '/web/runner/profile/analytics',
        );

        expect(result).toEqual(analytics);
    });

    it('saves runner profile', async () => {
        mockApi.post.mockResolvedValue({
            data: {
                data: { profile },
            },
        });

        const result = await runnerApi.saveProfile(profile);

        expect(mockApi.post).toHaveBeenCalledWith(
            '/web/runner/profile',
            profile,
        );

        expect(result).toEqual(profile);
    });

    it('rejects invalid profile response when saving', async () => {
        mockApi.post.mockResolvedValue({
            data: {
                data: { profile: null },
            },
        });

        await expect(
            runnerApi.saveProfile(profile),
        ).rejects.toThrow('Respons profil tidak sah.');
    });

    it('dispatches session-expired event for protected endpoint 401', async () => {
        const error = {
            response: { status: 401 },
            config: { url: '/web/runner/profile' },
        };

        mockIsAxiosError.mockReturnValue(true);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: RUNNER_SESSION_EXPIRED_EVENT,
                }),
            );
        } finally {
            dispatchSpy.mockRestore();
        }
    });

    it('dispatches session-expired event for Custom Delivery 401', async () => {
        const error = {
            response: { status: 401 },
            config: {
                url: '/api/custom-deliveries/delivery-001',
            },
        };

        mockIsAxiosError.mockReturnValue(true);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: RUNNER_SESSION_EXPIRED_EVENT,
                }),
            );
        } finally {
            dispatchSpy.mockRestore();
        }
    });

    it('does not dispatch session-expired event for login 401', async () => {
        const error = {
            response: { status: 401 },
            config: { url: '/web/auth/login' },
        };

        mockIsAxiosError.mockReturnValue(true);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).not.toHaveBeenCalled();
        } finally {
            dispatchSpy.mockRestore();
        }
    });

    it('does not dispatch session-expired event for non-401 errors', async () => {
        const error = {
            response: { status: 403 },
            config: { url: '/web/runner/profile' },
        };

        mockIsAxiosError.mockReturnValue(true);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).not.toHaveBeenCalled();
        } finally {
            dispatchSpy.mockRestore();
        }
    });

    it('does not dispatch session-expired event for non-Axios errors', async () => {
        const error = new Error('Unexpected error');

        mockIsAxiosError.mockReturnValue(false);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).not.toHaveBeenCalled();
        } finally {
            dispatchSpy.mockRestore();
        }
    });
});
