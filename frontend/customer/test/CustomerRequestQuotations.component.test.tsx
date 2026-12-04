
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

import CustomerRequestQuotations from '../src/CustomerRequestQuotations';

const quotationStatuses = [
    { status: 'SUBMITTED', label: 'Dihantar' },
    { status: 'ACCEPTED', label: 'Diterima' },
    { status: 'NOT_SELECTED', label: 'Tidak dipilih' },
    { status: 'WITHDRAWN', label: 'Ditarik balik' },
    { status: 'EXPIRED', label: 'Tamat tempoh' },
];

function makeCustomDeliveryDetail() {
    const now = new Date().toISOString();

    return {
        custom_delivery: {
            custom_delivery_id: 'custom-delivery-test-001',
            customer_account_id: 'customer-test-001',
            target_runner_account_id: null,
            assigned_runner_account_id: null,
            source_type: 'CUSTOMER',
            task_class: 'PICKUP_DELIVERY',
            description: 'Hantar barang kepada pelanggan.',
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
            status: 'OPEN',
            winning_quotation_id: null,
            expires_at: null,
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
            quotations_count: quotationStatuses.length,
        },
        quotations: quotationStatuses.map((item, index) => ({
            quotation_id: `quotation-${index + 1}`,
            custom_delivery_id: 'custom-delivery-test-001',
            amount: '15.00',
            currency: 'MYR',
            message: null,
            status: item.status,
            expires_at: null,
            accepted_at: null,
            withdrawn_at: null,
            created_at: now,
            runner_profile: {
                profile_name: `Runner ${index + 1}`,
            },
        })),
    };
}

describe('Customer Custom Delivery quotations', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        getCustomDeliveryMock.mockResolvedValue(
            makeCustomDeliveryDetail(),
        );
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('displays supported quotation statuses in Malay', async () => {
        render(
            <CustomerRequestQuotations
                requestId="custom-delivery-test-001"
                requestStatus="OPEN"
                autoExpand
                onAwarded={vi.fn()}
            />,
        );

        expect(
            await screen.findByRole('heading', {
                name: 'Sebut Harga daripada Runner',
            }),
        ).toBeTruthy();

        for (const item of quotationStatuses) {
            expect(
                screen.getByText(item.label),
            ).toBeTruthy();
        }

        expect(getCustomDeliveryMock).toHaveBeenCalledWith(
            'custom-delivery-test-001',
        );
    });

    it('does not display raw English quotation status values', async () => {
        render(
            <CustomerRequestQuotations
                requestId="custom-delivery-test-001"
                requestStatus="OPEN"
                autoExpand
                onAwarded={vi.fn()}
            />,
        );

        await screen.findByRole('heading', {
            name: 'Sebut Harga daripada Runner',
        });

        for (const item of quotationStatuses) {
            expect(
                screen.queryByText(item.status, {
                    exact: true,
                }),
            ).toBeNull();
        }
    });

    it('shows an empty message when there are no quotations', async () => {
        getCustomDeliveryMock.mockResolvedValue({
            ...makeCustomDeliveryDetail(),
            quotations: [],
        });

        render(
            <CustomerRequestQuotations
                requestId="custom-delivery-test-001"
                requestStatus="OPEN"
                autoExpand
                onAwarded={vi.fn()}
            />,
        );

        expect(
            await screen.findByText(
                'Belum ada Runner menghantar sebut harga.',
            ),
        ).toBeTruthy();
    });
});
