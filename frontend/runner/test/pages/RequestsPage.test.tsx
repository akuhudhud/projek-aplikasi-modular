
import {
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

const { mockUseRunnerCustomDeliveries } = vi.hoisted(() => ({
    mockUseRunnerCustomDeliveries: vi.fn(),
}));

vi.mock('../../src/features/custom-delivery/useRunnerCustomDeliveries', () => ({
    useRunnerCustomDeliveries: mockUseRunnerCustomDeliveries,
}));

import RequestsPage from '../../src/pages/RequestsPage';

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
    assigned_runner_account_id: null,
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

const detail = {
    custom_delivery: delivery,
    quotations: [],
};

const moduleState = {
    availableDeliveries: [delivery],
    availablePagination: pagination,
    availableLoading: false,

    assignedDeliveries: [],
    assignedPagination: {
        ...pagination,
        total: 0,
    },
    assignedLoading: false,

    historyDeliveries: [],
    historyPagination: {
        ...pagination,
        total: 0,
    },
    historyLoading: false,

    selectedDelivery: null as typeof detail | null,
    detailLoading: false,
    actionLoading: false,
    error: '',

    loadAvailable: vi.fn().mockResolvedValue(undefined),
    loadAssigned: vi.fn().mockResolvedValue(undefined),
    loadHistory: vi.fn().mockResolvedValue(undefined),

    loadDetail: vi.fn().mockResolvedValue(undefined),
    clearDetail: vi.fn(),

    submitQuotation: vi.fn().mockResolvedValue(true),
    withdrawQuotation: vi.fn().mockResolvedValue(true),

    startDelivery: vi.fn().mockResolvedValue(true),
    arrivePickup: vi.fn().mockResolvedValue(true),
    confirmPickup: vi.fn().mockResolvedValue(true),
    arriveDrop: vi.fn().mockResolvedValue(true),
    completeDelivery: vi.fn().mockResolvedValue(true),

    refresh: vi.fn().mockResolvedValue(undefined),
};

describe('RequestsPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        moduleState.availableDeliveries = [delivery];
        moduleState.selectedDelivery = null;
        moduleState.error = '';
        moduleState.actionLoading = false;
        moduleState.detailLoading = false;

        moduleState.loadAvailable.mockResolvedValue(undefined);
        moduleState.loadAssigned.mockResolvedValue(undefined);
        moduleState.loadDetail.mockResolvedValue(undefined);
        moduleState.submitQuotation.mockResolvedValue(true);

        mockUseRunnerCustomDeliveries.mockReturnValue(moduleState);
    });

    it('loads available and assigned Custom Delivery lists', async () => {
        render(<RequestsPage />);

        await waitFor(() => {
            expect(moduleState.loadAvailable).toHaveBeenCalledWith(1);
            expect(moduleState.loadAssigned).toHaveBeenCalledWith(1);
        });
    });

    it('displays available Custom Delivery records', () => {
        render(<RequestsPage />);

        expect(
            screen.getByRole('heading', {
                name: 'Custom Delivery',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Hantar barang ke Tuaran'),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Pekan Tuaran'),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Tamparuli'),
        ).toBeInTheDocument();
    });

    it('opens the selected Custom Delivery detail', () => {
        render(<RequestsPage />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'LIHAT BUTIRAN',
            }),
        );

        expect(moduleState.loadDetail).toHaveBeenCalledWith('CD-001');
    });

    it('displays the quotation form and upfront-cost notice for OPEN delivery', () => {
        moduleState.selectedDelivery = detail;

        render(<RequestsPage />);

        expect(
            screen.getByRole('heading', {
                name: 'Hantar Sebut Harga',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText(
                /Harga Quotation \(Kos Penghantaran \+ Upah\)/,
            ),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                /Kos pembelian barang yang perlu didahulukan oleh Runner tidak termasuk/,
            ),
        ).toBeInTheDocument();
    });

    it('submits the quotation with amount and optional message', async () => {
        moduleState.selectedDelivery = detail;

        render(<RequestsPage />);

        fireEvent.change(
            screen.getByLabelText(
                /Harga Quotation \(Kos Penghantaran \+ Upah\)/,
            ),
            {
                target: {
                    value: '10.00',
                },
            },
        );

        fireEvent.change(
            screen.getByLabelText('Catatan (pilihan)'),
            {
                target: {
                    value: 'Kos penghantaran dan upah',
                },
            },
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'HANTAR SEBUT HARGA',
            }),
        );

        await waitFor(() => {
            expect(moduleState.submitQuotation).toHaveBeenCalledWith(
                'CD-001',
                '10.00',
                'Kos penghantaran dan upah',
            );
        });

        expect(
            await screen.findByRole('status'),
        ).toHaveTextContent('Sebut harga berjaya dihantar.');
    });

    it('does not display quotation form for an assigned delivery', () => {
        moduleState.selectedDelivery = {
            custom_delivery: {
                ...delivery,
                status: 'TO_PICKUP',
            },
            quotations: [quotation],
        };

        render(<RequestsPage />);

        expect(
            screen.queryByRole('heading', {
                name: 'Hantar Sebut Harga',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole('button', {
                name: 'MULA TUGASAN',
            }),
        ).not.toBeInTheDocument();
    });

    it('closes the delivery detail', () => {
        moduleState.selectedDelivery = detail;

        render(<RequestsPage />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'TUTUP BUTIRAN',
            }),
        );

        expect(moduleState.clearDetail).toHaveBeenCalledOnce();
    });
});
