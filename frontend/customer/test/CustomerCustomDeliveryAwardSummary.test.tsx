
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';

const {
    getCustomDeliveryMock,
} = vi.hoisted(() => ({
    getCustomDeliveryMock: vi.fn(),
}));

vi.mock('../src/features/custom-delivery/customerCustomDeliveryApi', () => ({
    customerCustomDeliveryApi: {
        list: vi.fn(),
        get: getCustomDeliveryMock,
        create: vi.fn(),
        previewQuotation: vi.fn(),
        awardQuotation: vi.fn(),
    },
}));

import CustomerCustomDeliveryAwardSummary from '../src/CustomerCustomDeliveryAwardSummary';

function makeDetail() {
    const now = new Date().toISOString();

    return {
        custom_delivery: {
            custom_delivery_id: 'delivery-001',
            customer_account_id: 'customer-001',
            target_runner_account_id: null,
            assigned_runner_account_id: 'runner-001',
            source_type: 'CUSTOMER',
            task_class: 'PICKUP_DELIVERY',
            description: 'Hantar barang',
            pickup_location_snapshot: {
                address: 'Pekan Tuaran',
                latitude: 6.176,
                longitude: 116.235,
            },
            delivery_location_snapshot: {
                address: 'Kampung Tambalang',
                latitude: 6.15,
                longitude: 116.24,
            },
            status: 'AWARDED',
            winning_quotation_id: 'quotation-001',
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
            platform_fee_amount: '3.00',
            customer_total: '18.00',
            created_at: now,
            updated_at: now,
            quotations_count: 1,
        },
        quotations: [
            {
                quotation_id: 'quotation-001',
                custom_delivery_id: 'delivery-001',
                amount: '15.00',
                currency: 'MYR',
                message: null,
                status: 'ACCEPTED',
                expires_at: null,
                accepted_at: now,
                withdrawn_at: null,
                created_at: now,
                runner_profile: {
                    profile_name: 'Runner Pilihan',
                },
            },
        ],
    };
}

describe('Customer Custom Delivery award summary', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getCustomDeliveryMock.mockResolvedValue(makeDetail());
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('does not display financial details before Award', () => {
        render(
            <CustomerCustomDeliveryAwardSummary
                requestId="delivery-001"
                requestStatus="OPEN"
            />,
        );

        expect(
            screen.queryByRole('button', {
                name: 'Lihat Butiran Bayaran',
            }),
        ).toBeNull();

        expect(getCustomDeliveryMock).not.toHaveBeenCalled();
    });

    it('loads and displays the awarded quotation and financial snapshot', async () => {
        render(
            <CustomerCustomDeliveryAwardSummary
                requestId="delivery-001"
                requestStatus="AWARDED"
            />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Lihat Butiran Bayaran',
            }),
        );

        expect(
            await screen.findByText('Runner Pilihan'),
        ).toBeTruthy();

        expect(
            screen.getByText('Harga Quotation'),
        ).toBeTruthy();

        expect(
            screen.getByText('Platform Fee (20.00%)'),
        ).toBeTruthy();

        expect(
            screen.getByText('Jumlah Bayaran'),
        ).toBeTruthy();

        expect(screen.getByText(/15\.00/)).toBeTruthy();
        expect(screen.getByText(/3\.00/)).toBeTruthy();
        expect(screen.getByText(/18\.00/)).toBeTruthy();

        expect(getCustomDeliveryMock).toHaveBeenCalledWith(
            'delivery-001',
        );
    });

    it('keeps the financial details available for completed delivery', async () => {
        render(
            <CustomerCustomDeliveryAwardSummary
                requestId="delivery-001"
                requestStatus="COMPLETED"
            />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Lihat Butiran Bayaran',
            }),
        );

        expect(
            await screen.findByText('Runner Pilihan'),
        ).toBeTruthy();

        expect(
            screen.getByText('Jumlah Bayaran'),
        ).toBeTruthy();
    });

    it('displays a retry action when detail loading fails', async () => {
        getCustomDeliveryMock.mockRejectedValue(
            new Error('Network error'),
        );

        render(
            <CustomerCustomDeliveryAwardSummary
                requestId="delivery-001"
                requestStatus="AWARDED"
            />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Lihat Butiran Bayaran',
            }),
        );

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Tidak berjaya memuatkan butiran bayaran.',
        );

        expect(
            screen.getByRole('button', {
                name: 'Cuba Semula',
            }),
        ).toBeTruthy();
    });
});
