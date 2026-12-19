
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockIsAxiosError = vi.hoisted(() => vi.fn());

const mockApi = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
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

import { runnerCreditApi } from '../../src/api/creditApi';

const balance = {
    balance: '25.00',
    currency: 'MYR',
    status: 'ACTIVE',
    can_access_tasks: true,
};

const topUp = {
    top_up_id: 'topup-001',
    reference_code: 'TU-001',
    amount: '50.00',
    currency: 'MYR',
    payment_method: 'BANK_TRANSFER',
    payment_reference: 'REF-123',
    status: 'PENDING' as const,
    rejection_reason: null,
    reviewed_at: null,
    created_at: '2026-12-18T10:00:00Z',
};

describe('runnerCreditApi', () => {
    beforeEach(() => {
        mockApi.get.mockReset();
        mockApi.post.mockReset();
        mockIsAxiosError.mockReset();
    });

    it('requests current credit balance', async () => {
        mockApi.get.mockResolvedValue({
            data: {
                success: true,
                data: balance,
            },
        });

        const result = await runnerCreditApi.getBalance();

        expect(mockApi.get).toHaveBeenCalledWith('/api/me/credit');
        expect(result).toEqual(balance);
    });

    it('returns paginated top-up history', async () => {
        const history = {
            items: [topUp],
            pagination: {
                current_page: 1,
                last_page: 1,
                per_page: 15,
                total: 1,
            },
        };

        mockApi.get.mockResolvedValue({
            data: {
                success: true,
                data: history,
            },
        });

        const result = await runnerCreditApi.getTopUps();

        expect(mockApi.get).toHaveBeenCalledWith(
            '/api/me/credit/top-ups',
        );
        expect(result).toEqual(history);
    });

    it('submits top-up using multipart form data', async () => {
        const proof = new File(
            ['payment proof'],
            'receipt.jpg',
            { type: 'image/jpeg' },
        );

        mockApi.post.mockResolvedValue({
            data: {
                success: true,
                data: {
                    top_up: topUp,
                },
            },
        });

        const result = await runnerCreditApi.submitTopUp({
            amount: '50.00',
            payment_reference: 'REF-123',
            proof,
        });

        expect(mockApi.post).toHaveBeenCalledTimes(1);

        const [endpoint, formData] = mockApi.post.mock.calls[0];

        expect(endpoint).toBe('/api/me/credit/top-ups');
        expect(formData).toBeInstanceOf(FormData);
        expect(formData.get('amount')).toBe('50.00');
        expect(formData.get('payment_reference')).toBe('REF-123');

        const uploadedProof = formData.get('proof');

        expect(uploadedProof).toBeInstanceOf(File);
        expect(uploadedProof).toHaveProperty('name', 'receipt.jpg');
        expect(result).toEqual(topUp);
    });

    it('propagates balance request errors', async () => {
        const error = new Error('Server unavailable');

        mockApi.get.mockRejectedValue(error);

        await expect(
            runnerCreditApi.getBalance(),
        ).rejects.toBe(error);
    });

    it('propagates top-up submission errors', async () => {
        const error = new Error('Upload failed');

        mockApi.post.mockRejectedValue(error);

        await expect(
            runnerCreditApi.submitTopUp({
                amount: '50.00',
                payment_reference: 'REF-123',
                proof: new File(['proof'], 'proof.jpg'),
            }),
        ).rejects.toBe(error);
    });

    it('dispatches session-expired event when API returns 401', async () => {
        const error = {
            isAxiosError: true,
            response: {
                status: 401,
            },
        };

        mockIsAxiosError.mockReturnValue(true);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        const errorHandler =
            mockApi.interceptors.response.use.mock.calls[0][1];

        await expect(errorHandler(error)).rejects.toBe(error);

        expect(dispatchSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                type: 'runner-session-expired',
            }),
        );

        dispatchSpy.mockRestore();
    });

    it('does not dispatch session-expired event for non-401 errors', async () => {
        const error = {
            isAxiosError: true,
            response: {
                status: 403,
            },
        };

        mockIsAxiosError.mockReturnValue(true);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        const errorHandler =
            mockApi.interceptors.response.use.mock.calls[0][1];

        await expect(errorHandler(error)).rejects.toBe(error);

        expect(dispatchSpy).not.toHaveBeenCalled();

        dispatchSpy.mockRestore();
    });

    it('does not dispatch session-expired event for non-Axios errors', async () => {
        const error = new Error('Network failure');

        mockIsAxiosError.mockReturnValue(false);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        const errorHandler =
            mockApi.interceptors.response.use.mock.calls[0][1];

        await expect(errorHandler(error)).rejects.toBe(error);

        expect(mockIsAxiosError).toHaveBeenCalledWith(error);
        expect(dispatchSpy).not.toHaveBeenCalled();

        dispatchSpy.mockRestore();
    });

    it('does not dispatch session-expired event when response is missing', async () => {
        const error = {
            isAxiosError: true,
            request: {},
        };

        mockIsAxiosError.mockReturnValue(true);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        const errorHandler =
            mockApi.interceptors.response.use.mock.calls[0][1];

        await expect(errorHandler(error)).rejects.toBe(error);

        expect(dispatchSpy).not.toHaveBeenCalled();

        dispatchSpy.mockRestore();
    });
});
