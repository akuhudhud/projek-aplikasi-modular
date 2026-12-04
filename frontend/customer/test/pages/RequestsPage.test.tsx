
import {
    afterEach,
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

import type {
    CustomerOwnMarketplaceRequest,
} from '../../src/api';

import RequestsPage from '../../src/pages/RequestsPage';

vi.mock('../../src/CustomerRequestQuotations', () => ({
    default: ({
        requestId,
        requestStatus,
    }: {
        requestId: string;
        requestStatus: string;
    }) => (
        <div data-testid="customer-request-quotations">
            Senarai Sebut Harga: {requestId} ({requestStatus})
        </div>
    ),
}));

function createRequest(
    id: string,
    status = 'OPEN',
): CustomerOwnMarketplaceRequest {
    return {
        request_id: id,
        task_class: 'PICKUP_DELIVERY',
        description: `Penerangan ${id}`,
        pickup_location_snapshot: {
            address: 'Kedai Tambalang',
            contact_name: 'Ali',
            phone: '0123456789',
        },
        delivery_location_snapshot: {
            address: 'Pekan Tuaran',
            contact_name: 'Abu',
            phone: '0198765432',
        },
        task_location_snapshot: null,
        status,
        expires_at: '2026-12-05T10:00:00.000Z',
        awarded_at: null,
        cancelled_at: null,
        created_at: '2026-12-04T08:00:00.000Z',
        updated_at: '2026-12-04T08:00:00.000Z',
    } as CustomerOwnMarketplaceRequest;
}

function renderRequestsPage(
    overrides: Partial<React.ComponentProps<typeof RequestsPage>> = {},
) {
    const props: React.ComponentProps<typeof RequestsPage> = {
        requests: [],
        currentPage: 1,
        lastPage: 1,
        total: 0,
        loading: false,
        error: '',
        cancellingRequestId: null,
        actionMessage: '',
        actionError: '',
        onCancel: vi.fn(),
        onPageChange: vi.fn(),
        onQuotationAwarded: vi.fn(),
        ...overrides,
    };

    return {
        ...render(<RequestsPage {...props} />),
        props,
    };
}

describe('RequestsPage - Custom Delivery', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('displays page heading and total', () => {
        renderRequestsPage({
            total: 8,
        });

        expect(
            screen.getByRole('heading', {
                name: 'Custom Delivery Saya',
            }),
        ).toBeTruthy();

        expect(
            screen.getByText('Jumlah rekod: 8'),
        ).toBeTruthy();
    });

    it('displays loading state', () => {
        renderRequestsPage({
            loading: true,
        });

        expect(
            screen.getByText(
                'Memuatkan senarai Custom Delivery...',
            ),
        ).toBeTruthy();
    });

    it('displays loading notification detail state', () => {
        renderRequestsPage({
            focusedRequestLoading: true,
        });

        expect(
            screen.getByText(
                'Memuatkan Custom Delivery daripada notifikasi...',
            ),
        ).toBeTruthy();
    });

    it('displays notification detail error', () => {
        renderRequestsPage({
            focusedRequestError: 'Rekod tidak dijumpai.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent('Rekod tidak dijumpai.');
    });

    it('displays list error', () => {
        renderRequestsPage({
            error: 'Gagal memuatkan Custom Delivery.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent(
            'Gagal memuatkan Custom Delivery.',
        );
    });

    it('displays empty state when there are no deliveries', () => {
        renderRequestsPage();

        expect(
            screen.getByRole('heading', {
                name: 'Tiada Custom Delivery',
            }),
        ).toBeTruthy();
    });

    it('displays action success message', () => {
        renderRequestsPage({
            actionMessage: 'Runner berjaya dipilih.',
        });

        expect(
            screen.getByRole('status'),
        ).toHaveTextContent('Runner berjaya dipilih.');
    });

    it('displays action error message', () => {
        renderRequestsPage({
            actionError: 'Pembatalan belum tersedia.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent('Pembatalan belum tersedia.');
    });

    it('displays Custom Delivery details', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-001'),
            ],
        });

        expect(
            screen.getByText('CUSTOM DELIVERY'),
        ).toBeTruthy();

        expect(
            screen.getByText('Penerangan delivery-001'),
        ).toBeTruthy();

        expect(
            screen.getByText('Kedai Tambalang'),
        ).toBeTruthy();

        expect(
            screen.getByText('Pekan Tuaran'),
        ).toBeTruthy();

        expect(
            screen.getByText('Lokasi Pickup'),
        ).toBeTruthy();

        expect(
            screen.getByText('Lokasi Drop'),
        ).toBeTruthy();
    });

    it('displays OPEN status label', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-002', 'OPEN'),
            ],
        });

        expect(
            screen.getByText('Status: Menunggu Quotation'),
        ).toBeTruthy();
    });

    it('displays AWARDED status label', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-003', 'AWARDED'),
            ],
        });

        expect(
            screen.getByText('Status: Runner Dipilih'),
        ).toBeTruthy();
    });

    it('displays COMPLETED status label', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-004', 'COMPLETED'),
            ],
        });

        expect(
            screen.getByText('Status: Selesai'),
        ).toBeTruthy();
    });

    it('displays CANCELLED status label', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-005', 'CANCELLED'),
            ],
        });

        expect(
            screen.getByText('Status: Dibatalkan'),
        ).toBeTruthy();
    });

    it('displays quotation section for open delivery', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-006', 'OPEN'),
            ],
        });

        expect(
            screen.getByTestId('customer-request-quotations'),
        ).toHaveTextContent('delivery-006');
    });

    it('does not display quotation section for awarded delivery', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-007', 'AWARDED'),
            ],
        });

        expect(
            screen.queryByTestId('customer-request-quotations'),
        ).toBeNull();
    });

    it('does not display quotation section for completed delivery', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-008', 'COMPLETED'),
            ],
        });

        expect(
            screen.queryByTestId('customer-request-quotations'),
        ).toBeNull();
    });

    it('does not display quotation section for cancelled delivery', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-009', 'CANCELLED'),
            ],
        });

        expect(
            screen.queryByTestId('customer-request-quotations'),
        ).toBeNull();
    });

    it('does not display cancellation button', () => {
        renderRequestsPage({
            requests: [
                createRequest('delivery-010'),
            ],
        });

        expect(
            screen.queryByRole('button', {
                name: /Batalkan Permintaan/,
            }),
        ).toBeNull();
    });

    it('displays focused notification delivery before other records', () => {
        const focused = createRequest('delivery-focused');
        const other = createRequest('delivery-other');

        renderRequestsPage({
            requests: [other],
            focusedRequest: focused,
        });

        const cards = document.querySelectorAll(
            '.customer-task-card',
        );

        expect(cards).toHaveLength(2);

        expect(cards[0].textContent).toContain(
            'delivery-focused',
        );

        expect(cards[1].textContent).toContain(
            'delivery-other',
        );
    });

    it('does not duplicate focused delivery in the list', () => {
        const focused = createRequest('delivery-focused');

        renderRequestsPage({
            requests: [
                focused,
                createRequest('delivery-other'),
            ],
            focusedRequest: focused,
        });

        expect(
            document.querySelectorAll('.customer-task-card'),
        ).toHaveLength(2);
    });

    it('navigates to previous page', () => {
        const { props } = renderRequestsPage({
            requests: [createRequest('delivery-011')],
            currentPage: 2,
            lastPage: 3,
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Sebelum',
            }),
        );

        expect(props.onPageChange).toHaveBeenCalledWith(1);
    });

    it('navigates to next page', () => {
        const { props } = renderRequestsPage({
            requests: [createRequest('delivery-012')],
            currentPage: 1,
            lastPage: 3,
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Seterusnya',
            }),
        );

        expect(props.onPageChange).toHaveBeenCalledWith(2);
    });

    it('disables previous page button on first page', () => {
        renderRequestsPage({
            requests: [createRequest('delivery-013')],
            currentPage: 1,
            lastPage: 3,
        });

        expect(
            screen.getByRole('button', {
                name: 'Sebelum',
            }),
        ).toBeDisabled();
    });

    it('disables next page button on last page', () => {
        renderRequestsPage({
            requests: [createRequest('delivery-014')],
            currentPage: 3,
            lastPage: 3,
        });

        expect(
            screen.getByRole('button', {
                name: 'Seterusnya',
            }),
        ).toBeDisabled();
    });

    it('does not display pagination when there is only one page', () => {
        renderRequestsPage({
            requests: [createRequest('delivery-015')],
            currentPage: 1,
            lastPage: 1,
        });

        expect(
            screen.queryByRole('button', {
                name: 'Sebelum',
            }),
        ).toBeNull();

        expect(
            screen.queryByRole('button', {
                name: 'Seterusnya',
            }),
        ).toBeNull();
    });
});
