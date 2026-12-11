
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
    mockGetAvailable,
    mockGetAssigned,
    mockGetHistory,
    mockGetDetail,
    mockSubmitQuotation,
    mockWithdrawQuotation,
    mockStartDelivery,
    mockArrivePickup,
    mockConfirmPickup,
    mockArriveDrop,
    mockCompleteDelivery,
} = vi.hoisted(() => ({
    mockGetAvailable: vi.fn(),
    mockGetAssigned: vi.fn(),
    mockGetHistory: vi.fn(),
    mockGetDetail: vi.fn(),
    mockSubmitQuotation: vi.fn(),
    mockWithdrawQuotation: vi.fn(),
    mockStartDelivery: vi.fn(),
    mockArrivePickup: vi.fn(),
    mockConfirmPickup: vi.fn(),
    mockArriveDrop: vi.fn(),
    mockCompleteDelivery: vi.fn(),
}));

vi.mock('../../../src/api', () => ({
    runnerApi: {
        getAvailableCustomDeliveries: mockGetAvailable,
        getAssignedCustomDeliveries: mockGetAssigned,
        getRunnerCustomDeliveryHistory: mockGetHistory,
        getCustomDelivery: mockGetDetail,
        submitCustomDeliveryQuotation: mockSubmitQuotation,
        withdrawCustomDeliveryQuotation: mockWithdrawQuotation,
        startCustomDelivery: mockStartDelivery,
        arriveCustomDeliveryPickup: mockArrivePickup,
        confirmCustomDeliveryPickup: mockConfirmPickup,
        arriveCustomDeliveryDrop: mockArriveDrop,
        completeCustomDelivery: mockCompleteDelivery,
    },
}));

import {
    useRunnerCustomDeliveries,
} from '../../../src/features/custom-delivery/useRunnerCustomDeliveries';

const pagination = {
    current_page: 1,
    per_page: 25,
    total: 1,
    last_page: 1,
};

const delivery = {
    custom_delivery_id: 'CD-001',
    customer_account_id: 10,
    target_runner_account_id: null,
    assigned_runner_account_id: 20,
    source_type: 'CUSTOM_DELIVERY',
    task_class: 'PICKUP_DELIVERY' as const,
    description: 'Hantar barang ke Tuaran',
    pickup_location_snapshot: {
        address: 'Pekan Tuaran',
        latitude: '6.1760',
        longitude: '116.2360',
    },
    delivery_location_snapshot: {
        address: 'Tamparuli',
        latitude: '6.1330',
        longitude: '116.2700',
    },
    status: 'OPEN' as const,
    winning_quotation_id: null,
    expires_at: null,
    awarded_at: null,
    assigned_at: null,
    started_at: null,
    pickup_arrived_at: null,
    pickup_latitude: null,
    pickup_longitude: null,
    picked_up_at: null,
    drop_arrived_at: null,
    drop_latitude: null,
    drop_longitude: null,
    completed_at: null,
    has_completion_proof: false,
    platform_fee_rate: '20.00',
    platform_fee_amount: '2.00',
    customer_total: '12.00',
    created_at: '2026-12-11T10:00:00Z',
    updated_at: '2026-12-11T10:00:00Z',
    quotations_count: 0,
};

const listResult = {
    custom_deliveries: [delivery],
    pagination,
};

const detailResult = {
    custom_delivery: delivery,
    quotations: [],
};

const quotation = {
    quotation_id: 'QUO-001',
    amount: '10.00',
    currency: 'MYR',
    message: null,
    status: 'SUBMITTED',
    expires_at: null,
    accepted_at: null,
    withdrawn_at: null,
    created_at: '2026-12-11T10:00:00Z',
};

describe('useRunnerCustomDeliveries', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockGetAvailable.mockResolvedValue(listResult);
        mockGetAssigned.mockResolvedValue(listResult);
        mockGetHistory.mockResolvedValue(listResult);
        mockGetDetail.mockResolvedValue(detailResult);

        mockSubmitQuotation.mockResolvedValue(quotation);
        mockWithdrawQuotation.mockResolvedValue(quotation);

        mockStartDelivery.mockResolvedValue({});
        mockArrivePickup.mockResolvedValue({});
        mockConfirmPickup.mockResolvedValue({});
        mockArriveDrop.mockResolvedValue({});
        mockCompleteDelivery.mockResolvedValue({});
    });

    it('loads available Custom Delivery records and pagination', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadAvailable(1);
        });

        expect(mockGetAvailable).toHaveBeenCalledWith(1);
        expect(result.current.availableDeliveries).toEqual([delivery]);
        expect(result.current.availablePagination).toEqual(pagination);
        expect(result.current.availableLoading).toBe(false);
        expect(result.current.error).toBe('');
    });

    it('loads assigned Custom Delivery records', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadAssigned(1);
        });

        expect(mockGetAssigned).toHaveBeenCalledWith(1);
        expect(result.current.assignedDeliveries).toEqual([delivery]);
        expect(result.current.assignedPagination).toEqual(pagination);
        expect(result.current.assignedLoading).toBe(false);
    });

    it('loads Custom Delivery history', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadHistory(1);
        });

        expect(mockGetHistory).toHaveBeenCalledWith(1);
        expect(result.current.historyDeliveries).toEqual([delivery]);
        expect(result.current.historyPagination).toEqual(pagination);
        expect(result.current.historyLoading).toBe(false);
    });

    it('loads a Custom Delivery detail', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadDetail('CD-001');
        });

        expect(mockGetDetail).toHaveBeenCalledWith('CD-001');
        expect(result.current.selectedDelivery).toEqual(detailResult);
        expect(result.current.detailLoading).toBe(false);
    });

    it('clears the selected Custom Delivery detail', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadDetail('CD-001');
        });

        act(() => {
            result.current.clearDetail();
        });

        expect(result.current.selectedDelivery).toBeNull();
        expect(result.current.error).toBe('');
    });

    it('rejects an invalid quotation amount', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        let submitted = false;

        await act(async () => {
            submitted = await result.current.submitQuotation(
                'CD-001',
                'abc',
            );
        });

        expect(submitted).toBe(false);
        expect(mockSubmitQuotation).not.toHaveBeenCalled();
        expect(result.current.error).toBe(
            'Masukkan nilai sebut harga yang sah.',
        );
    });

    it('rejects a zero quotation amount', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        let submitted = false;

        await act(async () => {
            submitted = await result.current.submitQuotation(
                'CD-001',
                '0.00',
            );
        });

        expect(submitted).toBe(false);
        expect(mockSubmitQuotation).not.toHaveBeenCalled();
        expect(result.current.error).toBe(
            'Nilai sebut harga mesti lebih daripada sifar.',
        );
    });

    it('submits a quotation and refreshes the detail and available list', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        let submitted = false;

        await act(async () => {
            submitted = await result.current.submitQuotation(
                'CD-001',
                '10.00',
                'Kos penghantaran dan upah',
            );
        });

        expect(submitted).toBe(true);

        expect(mockSubmitQuotation).toHaveBeenCalledWith(
            'CD-001',
            {
                amount: '10.00',
                message: 'Kos penghantaran dan upah',
            },
        );

        expect(mockGetDetail).toHaveBeenCalledWith('CD-001');
        expect(mockGetAvailable).toHaveBeenCalled();
        expect(result.current.actionLoading).toBe(false);
        expect(result.current.error).toBe('');
    });

    it('shows a safe error when quotation submission fails', async () => {
        mockSubmitQuotation.mockRejectedValue(
            new Error('Insufficient Credit'),
        );

        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        let submitted = true;

        await act(async () => {
            submitted = await result.current.submitQuotation(
                'CD-001',
                '10.00',
            );
        });

        expect(submitted).toBe(false);
        expect(result.current.error).toBe(
            'Sebut harga gagal dihantar. Semak baki Credit dan status tugasan.',
        );
        expect(result.current.actionLoading).toBe(false);
    });

    it('withdraws a quotation and refreshes the detail and available list', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        let withdrawn = false;

        await act(async () => {
            withdrawn = await result.current.withdrawQuotation(
                'CD-001',
                'QUO-001',
            );
        });

        expect(withdrawn).toBe(true);

        expect(mockWithdrawQuotation).toHaveBeenCalledWith(
            'CD-001',
            'QUO-001',
        );

        expect(mockGetDetail).toHaveBeenCalledWith('CD-001');
        expect(mockGetAvailable).toHaveBeenCalled();
        expect(result.current.actionLoading).toBe(false);
    });

    it('starts a delivery and refreshes its related lists', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        let started = false;

        await act(async () => {
            started = await result.current.startDelivery('CD-001');
        });

        expect(started).toBe(true);
        expect(mockStartDelivery).toHaveBeenCalledWith('CD-001');
        expect(mockGetDetail).toHaveBeenCalledWith('CD-001');
        expect(mockGetAssigned).toHaveBeenCalled();
        expect(mockGetHistory).toHaveBeenCalled();
        expect(result.current.actionLoading).toBe(false);
    });

    it('records arrival at pickup with GPS coordinates', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        const coordinates = {
            latitude: 6.1760,
            longitude: 116.2360,
        };

        let completed = false;

        await act(async () => {
            completed = await result.current.arrivePickup(
                'CD-001',
                coordinates,
            );
        });

        expect(completed).toBe(true);
        expect(mockArrivePickup).toHaveBeenCalledWith(
            'CD-001',
            coordinates,
        );
    });

    it('confirms that the item has been picked up', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        let completed = false;

        await act(async () => {
            completed = await result.current.confirmPickup('CD-001');
        });

        expect(completed).toBe(true);
        expect(mockConfirmPickup).toHaveBeenCalledWith('CD-001');
    });

    it('records arrival at drop with GPS coordinates', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        const coordinates = {
            latitude: 6.1330,
            longitude: 116.2700,
        };

        let completed = false;

        await act(async () => {
            completed = await result.current.arriveDrop(
                'CD-001',
                coordinates,
            );
        });

        expect(completed).toBe(true);
        expect(mockArriveDrop).toHaveBeenCalledWith(
            'CD-001',
            coordinates,
        );
    });

    it('rejects a completion proof with an unsupported file type', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        const proof = new File(
            ['invalid'],
            'proof.gif',
            { type: 'image/gif' },
        );

        let completed = true;

        await act(async () => {
            completed = await result.current.completeDelivery(
                'CD-001',
                proof,
            );
        });

        expect(completed).toBe(false);
        expect(mockCompleteDelivery).not.toHaveBeenCalled();
        expect(result.current.error).toBe(
            'Format gambar mesti JPG, PNG atau WebP.',
        );
    });

    it('rejects a completion proof larger than 5 MB', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        const proof = new File(
            [new Uint8Array(5 * 1024 * 1024 + 1)],
            'proof.jpg',
            { type: 'image/jpeg' },
        );

        let completed = true;

        await act(async () => {
            completed = await result.current.completeDelivery(
                'CD-001',
                proof,
            );
        });

        expect(completed).toBe(false);
        expect(mockCompleteDelivery).not.toHaveBeenCalled();
        expect(result.current.error).toBe(
            'Saiz gambar bukti tidak boleh melebihi 5 MB.',
        );
    });

    it('completes a delivery with a valid proof image', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        const proof = new File(
            ['proof-image'],
            'proof.jpg',
            { type: 'image/jpeg' },
        );

        let completed = false;

        await act(async () => {
            completed = await result.current.completeDelivery(
                'CD-001',
                proof,
            );
        });

        expect(completed).toBe(true);
        expect(mockCompleteDelivery).toHaveBeenCalledWith(
            'CD-001',
            proof,
        );
        expect(mockGetDetail).toHaveBeenCalledWith('CD-001');
        expect(mockGetAssigned).toHaveBeenCalled();
        expect(mockGetHistory).toHaveBeenCalled();
    });

    it('refreshes all three Custom Delivery lists', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.refresh();
        });

        expect(mockGetAvailable).toHaveBeenCalledWith(1);
        expect(mockGetAssigned).toHaveBeenCalledWith(1);
        expect(mockGetHistory).toHaveBeenCalledWith(1);
    });

    it('shows an error when the available list cannot be loaded', async () => {
        mockGetAvailable.mockRejectedValue(
            new Error('Network error'),
        );

        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadAvailable(1);
        });

        expect(result.current.error).toBe(
            'Tidak berjaya mendapatkan senarai Custom Delivery.',
        );
        expect(result.current.availableLoading).toBe(false);
    });

    it('shows an error when the delivery detail cannot be loaded', async () => {
        mockGetDetail.mockRejectedValue(
            new Error('Not found'),
        );

        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadDetail('CD-UNKNOWN');
        });

        expect(result.current.selectedDelivery).toBeNull();
        expect(result.current.error).toBe(
            'Butiran Custom Delivery tidak dapat dibuka.',
        );
        expect(result.current.detailLoading).toBe(false);
    });
});
