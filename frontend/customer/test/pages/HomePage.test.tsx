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

import type { CustomerAccount } from '../../src/api';
import type { CustomerTaskItem } from '../../src/features/tasks/useCustomerTasks';

import HomePage from '../../src/pages/HomePage';

const account: CustomerAccount = {
    id: 'customer-001',
    profile_name: 'Nazim',
    phone: '0123456789',
    email: null,
    profile_picture: null,
    role: 'USER',
    status: 'ACTIVE',
};

function createDelivery(
    index: number,
    status = 'OPEN',
): CustomerTaskItem {
    return {
        custom_delivery_id: `delivery-${index}`,
        customer_account_id: 'customer-001',
        target_runner_account_id: null,
        assigned_runner_account_id: null,
        source_type: 'CUSTOMER',
        task_class: 'PICKUP_DELIVERY',
        description: `Custom Delivery ${index}`,
        pickup_location_snapshot: {
            address: 'Pekan Tuaran',
            latitude: 6.176,
            longitude: 116.235,
        },
        delivery_location_snapshot: {
            address: 'Kampung Tambalang',
            latitude: 6.2,
            longitude: 116.25,
        },
        status,
        winning_quotation_id: null,
        expires_at: '2026-12-08T10:00:00.000Z',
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
        rating: null,
        created_at: '2026-12-07T08:00:00.000Z',
        updated_at: '2026-12-07T08:00:00.000Z',
        quotations_count: 0,
    };
}

function renderHomePage(
    overrides: Partial<React.ComponentProps<typeof HomePage>> = {},
) {
    const props: React.ComponentProps<typeof HomePage> = {
        account,
        taskTotal: 0,
        activeTaskTotal: 0,
        ownRequestTotal: 0,
        tasks: [],
        ownRequests: [],
        tasksLoading: false,
        tasksError: '',
        ownRequestsLoading: false,
        ownRequestsError: '',
        onOpenTask: vi.fn(),
        onNavigateTasks: vi.fn(),
        onNavigateRequests: vi.fn(),
        onNavigateCreate: vi.fn(),
        ...overrides,
    };

    return {
        ...render(<HomePage {...props} />),
        props,
    };
}

describe('HomePage - Custom Delivery', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('displays customer welcome message', () => {
        renderHomePage();

        expect(
            screen.getByRole('heading', {
                name: 'Hai, Nazim',
            }),
        ).toBeTruthy();

        expect(
            screen.getByText('Selamat datang ke Super Runner.'),
        ).toBeTruthy();
    });

    it('displays Custom Delivery quick action', () => {
        const { props } = renderHomePage();

        expect(
            screen.getByRole('heading', {
                name: 'Custom Delivery',
            }),
        ).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', {
                name: '+ Cipta Custom Delivery',
            }),
        );

        expect(props.onNavigateCreate).toHaveBeenCalledTimes(1);
    });

    it('displays empty state when there are no active deliveries', () => {
        renderHomePage();

        expect(
            screen.getByRole('heading', {
                name: 'Tiada Pesanan Aktif',
            }),
        ).toBeTruthy();

        expect(
            screen.getByText(
                'Custom Delivery yang masih berjalan akan dipaparkan di sini.',
            ),
        ).toBeTruthy();
    });

    it('displays active Custom Delivery', () => {
        renderHomePage({
            tasks: [createDelivery(1)],
        });

        expect(
            screen.getByText('Custom Delivery 1'),
        ).toBeTruthy();

        expect(
            screen.getByText('CUSTOM DELIVERY'),
        ).toBeTruthy();
    });

    it('opens Custom Delivery details from an active card', () => {
        const delivery = createDelivery(1);
        const { props } = renderHomePage({
            tasks: [delivery],
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Lihat butiran Custom Delivery 1',
            }),
        );

        expect(props.onOpenTask).toHaveBeenCalledWith(delivery);
    });

    it('does not display completed deliveries', () => {
        renderHomePage({
            tasks: [
                createDelivery(1, 'COMPLETED'),
            ],
        });

        expect(
            screen.getByRole('heading', {
                name: 'Tiada Pesanan Aktif',
            }),
        ).toBeTruthy();

        expect(
            screen.queryByText('Custom Delivery 1'),
        ).toBeNull();
    });

    it('does not display cancelled deliveries', () => {
        renderHomePage({
            tasks: [
                createDelivery(1, 'CANCELLED'),
            ],
        });

        expect(
            screen.getByRole('heading', {
                name: 'Tiada Pesanan Aktif',
            }),
        ).toBeTruthy();

        expect(
            screen.queryByText('Custom Delivery 1'),
        ).toBeNull();
    });

    it('displays only active deliveries', () => {
        renderHomePage({
            tasks: [
                createDelivery(1, 'OPEN'),
                createDelivery(2, 'COMPLETED'),
                createDelivery(3, 'AWARDED'),
                createDelivery(4, 'CANCELLED'),
            ],
        });

        expect(screen.getByText('Custom Delivery 1')).toBeTruthy();
        expect(screen.getByText('Custom Delivery 3')).toBeTruthy();

        expect(screen.queryByText('Custom Delivery 2')).toBeNull();
        expect(screen.queryByText('Custom Delivery 4')).toBeNull();
    });

    it('limits the active delivery list to five records', () => {
        renderHomePage({
            tasks: [
                createDelivery(1),
                createDelivery(2),
                createDelivery(3),
                createDelivery(4),
                createDelivery(5),
                createDelivery(6),
            ],
        });

        expect(screen.getByText('Custom Delivery 1')).toBeTruthy();
        expect(screen.getByText('Custom Delivery 5')).toBeTruthy();
        expect(screen.queryByText('Custom Delivery 6')).toBeNull();
    });

    it('displays loading state', () => {
        renderHomePage({
            tasksLoading: true,
        });

        expect(
            screen.getByText('Sedang memuatkan Custom Delivery...'),
        ).toBeTruthy();
    });

    it('displays loading error', () => {
        renderHomePage({
            tasksError: 'Tidak dapat memuatkan Custom Delivery.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent(
            'Tidak dapat memuatkan Custom Delivery.',
        );
    });

    it('navigates to all Custom Delivery records', () => {
        const { props } = renderHomePage();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Lihat Semua',
            }),
        );

        expect(props.onNavigateTasks).toHaveBeenCalledTimes(1);
    });

    it('creates Custom Delivery from empty state', () => {
        const { props } = renderHomePage();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Cipta Custom Delivery',
            }),
        );

        expect(props.onNavigateCreate).toHaveBeenCalledTimes(1);
    });

    it('displays fallback when description is empty', () => {
        renderHomePage({
            tasks: [
                {
                    ...createDelivery(1),
                    description: '',
                },
            ],
        });

        expect(
            screen.getByText('Custom Delivery', {
                selector: '.customer-task-card strong',
            }),
        ).toBeTruthy();
    });
});
