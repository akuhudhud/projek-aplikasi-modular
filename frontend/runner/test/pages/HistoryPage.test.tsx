
import {
    fireEvent,
    render,
    screen,
} from '@testing-library/react';

import {
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type {
    RunnerCustomDelivery,
    RunnerPagination,
} from '../../src/api';

import HistoryPage from '../../src/pages/HistoryPage';

const pagination: RunnerPagination = {
    current_page: 1,
    per_page: 25,
    total: 3,
    last_page: 2,
};

function createDelivery(
    id: string,
    status: 'COMPLETED' | 'CANCELLED' | 'EXPIRED',
): RunnerCustomDelivery {
    return {
        custom_delivery_id: id,
        customer_account_id: 10,
        target_runner_account_id: null,
        assigned_runner_account_id: 20,
        source_type: 'CUSTOM_DELIVERY',
        task_class: 'PICKUP_DELIVERY',
        description: `Tugasan ${id}`,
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
        status,
        winning_quotation_id: 'QUO-001',
        expires_at: status === 'EXPIRED'
            ? '2026-12-12T10:00:00Z'
            : null,
        awarded_at: '2026-12-10T10:00:00Z',
        assigned_at: '2026-12-10T10:30:00Z',
        started_at: '2026-12-10T11:00:00Z',
        pickup_arrived_at: null,
        pickup_latitude: null,
        pickup_longitude: null,
        picked_up_at: null,
        drop_arrived_at: null,
        drop_latitude: null,
        drop_longitude: null,
        completed_at: status === 'COMPLETED'
            ? '2026-12-11T12:00:00Z'
            : null,
        has_completion_proof: status === 'COMPLETED',
        platform_fee_rate: '20.00',
        platform_fee_amount: '2.00',
        customer_total: '12.00',
        created_at: '2026-12-10T09:00:00Z',
        updated_at: '2026-12-11T12:00:00Z',
        quotations_count: 1,
    };
}

const history = [
    createDelivery('CD-001', 'COMPLETED'),
    createDelivery('CD-002', 'CANCELLED'),
    createDelivery('CD-003', 'EXPIRED'),
];

function renderPage(overrides: Partial<
    React.ComponentProps<typeof HistoryPage>
> = {}) {
    const props = {
        history,
        pagination,
        loading: false,
        error: '',
        onRefresh: vi.fn(),
        onPageChange: vi.fn(),
        ...overrides,
    };

    return {
        ...render(<HistoryPage {...props} />),
        props,
    };
}

describe('HistoryPage', () => {
    it('displays the history page heading', () => {
        renderPage();

        expect(
            screen.getByRole('heading', {
                name: 'Sejarah Tugasan',
            }),
        ).toBeInTheDocument();
    });

    it('displays completed, cancelled and expired records', () => {
        renderPage();

        expect(screen.getByText('Tugasan CD-001'))
            .toBeInTheDocument();

        expect(screen.getByText('Tugasan CD-002'))
            .toBeInTheDocument();

        expect(screen.getByText('Tugasan CD-003'))
            .toBeInTheDocument();

        expect(screen.getByText('Selesai'))
            .toBeInTheDocument();

        expect(screen.getByText('Dibatalkan'))
            .toBeInTheDocument();

        expect(screen.getByText('Tamat Tempoh'))
            .toBeInTheDocument();
    });

    it('displays pickup and delivery locations', () => {
        renderPage();

        expect(
            screen.getAllByText('Pekan Tuaran'),
        ).toHaveLength(3);

        expect(
            screen.getAllByText('Tamparuli'),
        ).toHaveLength(3);
    });

    it('displays completion date for completed deliveries', () => {
        renderPage();

        expect(
            screen.getByText(/Selesai pada:/),
        ).toBeInTheDocument();
    });

    it('displays expiry date for expired deliveries', () => {
        renderPage();

        expect(
            screen.getByText(/Tamat tempoh:/),
        ).toBeInTheDocument();
    });

    it('displays an empty state when history is empty', () => {
        renderPage({
            history: [],
            pagination: {
                ...pagination,
                total: 0,
                last_page: 1,
            },
        });

        expect(
            screen.getByRole('heading', {
                name: 'Belum Ada Sejarah',
            }),
        ).toBeInTheDocument();
    });

    it('displays loading state', () => {
        renderPage({
            loading: true,
        });

        expect(
            screen.getByText('Memuatkan sejarah...'),
        ).toBeInTheDocument();
    });

    it('displays error message', () => {
        renderPage({
            error: 'Gagal memuatkan sejarah.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent(
            'Gagal memuatkan sejarah.',
        );
    });

    it('calls refresh when refresh button is clicked', () => {
        const { props } = renderPage();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SEGARKAN',
            }),
        );

        expect(props.onRefresh).toHaveBeenCalledOnce();
    });

    it('disables refresh button while loading', () => {
        renderPage({
            loading: true,
        });

        expect(
            screen.getByRole('button', {
                name: 'MEMUAT...',
            }),
        ).toBeDisabled();
    });

    it('displays pagination controls', () => {
        renderPage();

        expect(
            screen.getByText('Halaman 1 daripada 2'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/3 rekod/),
        ).toBeInTheDocument();
    });

    it('moves to the next page', () => {
        const { props } = renderPage();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SETERUSNYA',
            }),
        );

        expect(props.onPageChange).toHaveBeenCalledWith(2);
    });

    it('does not allow previous page on first page', () => {
        renderPage();

        expect(
            screen.getByRole('button', {
                name: 'SEBELUMNYA',
            }),
        ).toBeDisabled();
    });

    it('does not display pagination for a single page', () => {
        renderPage({
            pagination: {
                ...pagination,
                last_page: 1,
            },
        });

        expect(
            screen.queryByRole('navigation', {
                name: 'Navigasi halaman',
            }),
        ).not.toBeInTheDocument();
    });
});
