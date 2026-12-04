
// @vitest-environment jsdom

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    act,
    cleanup,
    renderHook,
    waitFor,
} from '@testing-library/react';

const {
    listMock,
    isAxiosErrorMock,
} = vi.hoisted(() => ({
    listMock: vi.fn(),
    isAxiosErrorMock: vi.fn(() => false),
}));

vi.mock('axios', () => ({
    default: {
        isAxiosError: isAxiosErrorMock,
    },
}));

vi.mock('../../../src/features/custom-delivery/customerCustomDeliveryApi', () => ({
    customerCustomDeliveryApi: {
        list: listMock,
    },
}));

import {
    useCustomerRequests,
} from '../../../src/features/requests/useCustomerRequests';

function makeDelivery(id = 'delivery-123') {
    const now = '2026-12-04T07:00:00.000Z';

    return {
        custom_delivery_id: id,
        customer_account_id: 'customer-123',
        target_runner_account_id: null,
        assigned_runner_account_id: null,
        source_type: 'CUSTOMER',
        task_class: 'PICKUP_DELIVERY',
        description: 'Hantar barang dari Tuaran ke Tamparuli.',
        pickup_location_snapshot: {
            address: 'Pekan Tuaran',
            latitude: 6.176,
            longitude: 116.235,
            contact_name: null,
            phone: null,
        },
        delivery_location_snapshot: {
            address: 'Pekan Tamparuli',
            latitude: 6.133,
            longitude: 116.267,
            contact_name: null,
            phone: null,
        },
        status: 'OPEN',
        winning_quotation_id: null,
        expires_at: '2026-12-05T07:00:00.000Z',
        awarded_at: null,
        assigned_at: null,
        started_at: null,
        pickup_arrived_at: null,
        picked_up_at: null,
        drop_arrived_at: null,
        completed_at: null,
        has_completion_proof: false,
        platform_fee_rate: null,
        platform_fee_amount: null,
        customer_total: null,
        created_at: now,
        updated_at: now,
        quotations_count: 0,
    };
}

function makeListResult(deliveries = [makeDelivery()]) {
    return {
        custom_deliveries: deliveries,
        pagination: {
            current_page: 1,
            per_page: 25,
            total: deliveries.length,
            last_page: 3,
        },
    };
}

describe('useCustomerRequests - Custom Delivery', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        listMock.mockResolvedValue(makeListResult());
        isAxiosErrorMock.mockReturnValue(false);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('does not load deliveries when disabled', () => {
        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: false,
            }),
        );

        expect(listMock).not.toHaveBeenCalled();
        expect(result.current.requests).toEqual([]);
        expect(result.current.loading).toBe(false);
    });

    it('loads Custom Delivery list and pagination', async () => {
        const deliveries = [
            makeDelivery('delivery-1'),
            makeDelivery('delivery-2'),
        ];

        listMock.mockResolvedValue(
            makeListResult(deliveries),
        );

        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(listMock).toHaveBeenCalledWith(1);
        expect(result.current.requests).toHaveLength(2);

        expect(result.current.requests[0]).toEqual(
            expect.objectContaining({
                request_id: 'delivery-1',
                task_class: 'PICKUP_DELIVERY',
                status: 'OPEN',
                description: 'Hantar barang dari Tuaran ke Tamparuli.',
            }),
        );

        expect(result.current.total).toBe(2);
        expect(result.current.lastPage).toBe(3);
        expect(result.current.error).toBe('');
    });

    it('changes page and prevents page number below one', async () => {
        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        act(() => {
            result.current.setCurrentPage(2);
        });

        await waitFor(() => {
            expect(listMock).toHaveBeenLastCalledWith(2);
        });

        expect(result.current.currentPage).toBe(2);

        act(() => {
            result.current.setCurrentPage(0);
        });

        await waitFor(() => {
            expect(listMock).toHaveBeenLastCalledWith(1);
        });

        expect(result.current.currentPage).toBe(1);
    });

    it('reloads the list when refresh is called', async () => {
        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(listMock).toHaveBeenCalledTimes(1);
        });

        act(() => {
            result.current.refresh();
        });

        await waitFor(() => {
            expect(listMock).toHaveBeenCalledTimes(2);
        });
    });

    it('shows an error when loading fails', async () => {
        listMock.mockRejectedValue(
            new Error('Network error'),
        );

        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.error).toBe(
            'Tidak berjaya memuatkan senarai Custom Delivery.',
        );
    });

    it('does not cancel a Custom Delivery when cancellation is unavailable', async () => {
        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        await act(async () => {
            await result.current.cancelRequest('delivery-123');
        });

        expect(result.current.actionError).toBe(
            'Pembatalan Custom Delivery belum tersedia.',
        );

        expect(result.current.cancellingRequestId).toBeNull();
    });

    it('updates delivery after quotation is awarded', async () => {
        const onQuotationAwarded = vi.fn();

        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: true,
                onQuotationAwarded,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        const awarded = {
            ...makeDelivery('delivery-123'),
            status: 'AWARDED',
            winning_quotation_id: 'quotation-123',
            awarded_at: '2026-12-04T08:00:00.000Z',
            updated_at: '2026-12-04T08:00:00.000Z',
        };

        act(() => {
            result.current.handleQuotationAwarded(
                'delivery-123',
                awarded,
            );
        });

        expect(result.current.requests[0]).toEqual(
            expect.objectContaining({
                request_id: 'delivery-123',
                status: 'AWARDED',
                awarded_at: '2026-12-04T08:00:00.000Z',
            }),
        );

        expect(result.current.actionMessage).toContain(
            'Custom Delivery kini diteruskan',
        );

        expect(onQuotationAwarded).toHaveBeenCalledTimes(1);

        await waitFor(() => {
            expect(listMock).toHaveBeenCalledTimes(2);
        });
    });

    it('clears action messages', async () => {
        const { result } = renderHook(() =>
            useCustomerRequests({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        await act(async () => {
            await result.current.cancelRequest('delivery-123');
        });

        expect(result.current.actionError).not.toBe('');

        act(() => {
            result.current.clearActionMessages();
        });

        expect(result.current.actionMessage).toBe('');
        expect(result.current.actionError).toBe('');
    });
});
