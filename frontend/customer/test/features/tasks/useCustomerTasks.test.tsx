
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

import type {
    CustomerCustomDelivery,
    CustomerCustomDeliveryDetail,
} from '../../../src/features/custom-delivery/customerCustomDeliveryApi';

const {
    listMock,
    getMock,
} = vi.hoisted(() => ({
    listMock: vi.fn(),
    getMock: vi.fn(),
}));

vi.mock('../../../src/features/custom-delivery/customerCustomDeliveryApi', () => ({
    customerCustomDeliveryApi: {
        list: listMock,
        get: getMock,
    },
}));

import {
    useCustomerTasks,
} from '../../../src/features/tasks/useCustomerTasks';

function makeTaskItem(
    id = 'delivery-123',
    status = 'AWARDED',
): CustomerCustomDelivery {
    const now = '2026-12-04T07:00:00.000Z';

    return {
        custom_delivery_id: id,
        customer_account_id: 'customer-123',
        target_runner_account_id: null,
        assigned_runner_account_id: 'runner-123',
        source_type: 'CUSTOMER',
        task_class: 'PICKUP_DELIVERY',
        description: 'Hantar barang dari Tuaran ke Tamparuli.',
        pickup_location_snapshot: {
            address: 'Pekan Tuaran',
            latitude: 6.176,
            longitude: 116.235,
            contact_name: 'Ali',
            phone: '0123456789',
        },
        delivery_location_snapshot: {
            address: 'Pekan Tamparuli',
            latitude: 6.133,
            longitude: 116.267,
            contact_name: 'Abu',
            phone: '0198765432',
        },
        status,
        winning_quotation_id: 'quotation-123',
        expires_at: null,
        awarded_at: now,
        assigned_at: now,
        started_at: null,
        pickup_arrived_at: null,
        picked_up_at: null,
        drop_arrived_at: null,
        completed_at: null,
        has_completion_proof: false,
        platform_fee_rate: '20.00',
        platform_fee_amount: '2.00',
        customer_total: '12.00',
        rating: null,
        created_at: now,
        updated_at: now,
        quotations_count: 1,
    };
}

function makeListResult(
    deliveries: CustomerCustomDelivery[] = [makeTaskItem()],
    activeTotal = deliveries.length,
) {
    return {
        custom_deliveries: deliveries,
        pagination: {
            current_page: 1,
            per_page: 25,
            total: deliveries.length,
            last_page: 3,
        },
        summary: {
            active_total: activeTotal,
        },
    };
}

function makeDetailResult(
    delivery: CustomerCustomDelivery,
): CustomerCustomDeliveryDetail {
    return {
        custom_delivery: delivery,
        quotations: [],
    };
}

describe('useCustomerTasks - Custom Delivery', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        listMock.mockResolvedValue(makeListResult());
        getMock.mockImplementation(async (id: string) =>
            makeDetailResult(makeTaskItem(id)),
        );
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('does not load deliveries when disabled', () => {
        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: false,
            }),
        );

        expect(listMock).not.toHaveBeenCalled();
        expect(result.current.tasks).toEqual([]);
        expect(result.current.loading).toBe(false);
    });

    it('loads Custom Delivery list and pagination', async () => {
        const deliveries = [
            makeTaskItem('delivery-1'),
            makeTaskItem('delivery-2'),
        ];

        listMock.mockResolvedValue(
            makeListResult(deliveries, 2),
        );

        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: true,
            }),
        );

        expect(result.current.loading).toBe(true);

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(listMock).toHaveBeenCalledWith(1);
        expect(result.current.tasks).toEqual(deliveries);
        expect(result.current.total).toBe(2);
        expect(result.current.activeTotal).toBe(2);
        expect(result.current.lastPage).toBe(3);
        expect(result.current.error).toBe('');
    });

    it('uses active total from summary instead of current page size', async () => {
        const deliveries = [
            makeTaskItem('delivery-1'),
            makeTaskItem('delivery-2'),
        ];

        listMock.mockResolvedValue(
            makeListResult(deliveries, 37),
        );

        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.tasks).toHaveLength(2);
        expect(result.current.activeTotal).toBe(37);
    });

    it('changes page and prevents page number below one', async () => {
        const { result } = renderHook(() =>
            useCustomerTasks({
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

    it('refreshes the Custom Delivery list', async () => {
        const { result } = renderHook(() =>
            useCustomerTasks({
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

    it('shows an error and clears deliveries when loading fails', async () => {
        listMock.mockRejectedValue(
            new Error('Network error'),
        );

        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.tasks).toEqual([]);
        expect(result.current.error).toBe(
            'Tidak berjaya memuatkan senarai Custom Delivery.',
        );
    });

    it('loads selected Custom Delivery details', async () => {
        const item = makeTaskItem('delivery-detail-123');

        getMock.mockResolvedValue(
            makeDetailResult(item),
        );

        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        act(() => {
            result.current.openTask(item);
        });

        expect(result.current.selectedTaskId).toBe(
            'delivery-detail-123',
        );

        expect(result.current.detailLoading).toBe(true);

        await waitFor(() => {
            expect(result.current.detailLoading).toBe(false);
        });

        expect(getMock).toHaveBeenCalledWith(
            'delivery-detail-123',
        );

        expect(result.current.selectedTask).toEqual({
            ...item,
            rating: null,
        });

        expect(result.current.detailError).toBe('');
    });

    it('shows an error when Custom Delivery details fail to load', async () => {
        getMock.mockRejectedValue(
            new Error('Detail failed'),
        );

        const item = makeTaskItem('delivery-error');

        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        act(() => {
            result.current.openTask(item);
        });

        await waitFor(() => {
            expect(result.current.detailLoading).toBe(false);
        });

        expect(result.current.selectedTask).toBeNull();

        expect(result.current.detailError).toBe(
            'Tidak berjaya memuatkan butiran Custom Delivery. Sila cuba semula.',
        );
    });

    it('closes selected details and clears detail state', async () => {
        const item = makeTaskItem('delivery-close');

        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        act(() => {
            result.current.openTask(item);
        });

        await waitFor(() => {
            expect(result.current.selectedTask).not.toBeNull();
        });

        act(() => {
            result.current.closeTask();
        });

        expect(result.current.selectedTaskId).toBeNull();
        expect(result.current.selectedTask).toBeNull();
        expect(result.current.detailError).toBe('');
        expect(result.current.detailLoading).toBe(false);
    });

    it('ignores detail response after details are closed', async () => {
        let resolveDetail!: (
            value: CustomerCustomDeliveryDetail
        ) => void;

        getMock.mockReturnValue(
            new Promise<CustomerCustomDeliveryDetail>((resolve) => {
                resolveDetail = resolve;
            }),
        );

        const item = makeTaskItem('delivery-late-response');

        const { result } = renderHook(() =>
            useCustomerTasks({
                enabled: true,
            }),
        );

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        act(() => {
            result.current.openTask(item);
        });

        act(() => {
            result.current.closeTask();
        });

        await act(async () => {
            resolveDetail(makeDetailResult(item));
        });

        expect(result.current.selectedTaskId).toBeNull();
        expect(result.current.selectedTask).toBeNull();
        expect(result.current.detailLoading).toBe(false);
    });
});
