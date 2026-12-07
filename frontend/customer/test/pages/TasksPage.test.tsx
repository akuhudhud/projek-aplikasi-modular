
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
    CustomerTaskItem,
} from '../../src/features/tasks/useCustomerTasks';

import TasksPage from '../../src/pages/TasksPage';

function createTask(id: string): CustomerTaskItem {
    return {
        custom_delivery_id: id,
        customer_account_id: 'customer-001',
        target_runner_account_id: null,
        assigned_runner_account_id: null,
        source_type: 'CUSTOM_DELIVERY',
        task_class: 'PICKUP_DELIVERY',
        description: `Penerangan pesanan ${id}`,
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
        status: 'IN_PROGRESS',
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
        rating: null,
        created_at: '2026-11-12T08:00:00.000Z',
        updated_at: '2026-11-12T08:00:00.000Z',
        quotations_count: 0,
    };
}

function renderTasksPage(
    overrides: Partial<React.ComponentProps<typeof TasksPage>> = {},
) {
    const props: React.ComponentProps<typeof TasksPage> = {
        tasks: [],
        tasksLoading: false,
        tasksError: '',
        taskPage: 1,
        taskLastPage: 1,
        onOpenTask: vi.fn(),
        onPageChange: vi.fn(),
        ...overrides,
    };

    return {
        ...render(<TasksPage {...props} />),
        props,
    };
}

describe('TasksPage', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('displays Pesanan Saya heading and description', () => {
        renderTasksPage();

        expect(
            screen.getByRole('heading', {
                name: 'Pesanan Saya',
            }),
        ).toBeTruthy();

        expect(
            screen.getByText(
                'Semua Custom Delivery yang telah anda buat, termasuk pesanan aktif dan yang telah selesai.',
            ),
        ).toBeTruthy();
    });

    it('displays the number of orders', () => {
        renderTasksPage({
            tasks: [
                createTask('delivery-001'),
                createTask('delivery-002'),
            ],
        });

        expect(screen.getByText('2 pesanan')).toBeTruthy();
    });

    it('displays loading state', () => {
        renderTasksPage({
            tasksLoading: true,
        });

        expect(
            screen.getByText('Memuatkan senarai pesanan...'),
        ).toBeTruthy();
    });

    it('displays error state', () => {
        renderTasksPage({
            tasksError: 'Gagal memuatkan senarai pesanan.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent('Gagal memuatkan senarai pesanan.');
    });

    it('displays empty state when there are no orders', () => {
        renderTasksPage();

        expect(
            screen.getByRole('heading', {
                name: 'Belum Ada Pesanan',
            }),
        ).toBeTruthy();

        expect(
            screen.getByText(
                'Custom Delivery yang anda buat akan dipaparkan di sini.',
            ),
        ).toBeTruthy();
    });

    it('displays Custom Delivery label', () => {
        renderTasksPage({
            tasks: [createTask('delivery-003')],
        });

        expect(
            screen.getByText('CUSTOM DELIVERY'),
        ).toBeTruthy();
    });

    it('displays order description and status', () => {
        renderTasksPage({
            tasks: [createTask('delivery-005')],
        });

        expect(
            screen.getByText('Penerangan pesanan delivery-005'),
        ).toBeTruthy();

        expect(
            screen.getByText('Status: Sedang dilaksanakan'),
        ).toBeTruthy();
    });

    it('opens order when its card is clicked', () => {
        const task = createTask('delivery-006');

        const { props } = renderTasksPage({
            tasks: [task],
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: /Penerangan pesanan delivery-006/,
            }),
        );

        expect(props.onOpenTask).toHaveBeenCalledWith(task);
    });

    it('displays multiple orders', () => {
        renderTasksPage({
            tasks: [
                createTask('delivery-007'),
                createTask('delivery-008'),
                createTask('delivery-009'),
            ],
        });

        expect(
            screen.getByText('Penerangan pesanan delivery-007'),
        ).toBeTruthy();

        expect(
            screen.getByText('Penerangan pesanan delivery-008'),
        ).toBeTruthy();

        expect(
            screen.getByText('Penerangan pesanan delivery-009'),
        ).toBeTruthy();
    });

    it('displays current pagination page', () => {
        renderTasksPage({
            tasks: [createTask('delivery-010')],
            taskPage: 2,
            taskLastPage: 5,
        });

        expect(screen.getByText('2 / 5')).toBeTruthy();
    });

    it('navigates to previous page', () => {
        const { props } = renderTasksPage({
            tasks: [createTask('delivery-011')],
            taskPage: 2,
            taskLastPage: 5,
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Sebelum',
            }),
        );

        expect(props.onPageChange).toHaveBeenCalledWith(1);
    });

    it('navigates to next page', () => {
        const { props } = renderTasksPage({
            tasks: [createTask('delivery-012')],
            taskPage: 2,
            taskLastPage: 5,
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Seterusnya',
            }),
        );

        expect(props.onPageChange).toHaveBeenCalledWith(3);
    });

    it('disables previous button on first page', () => {
        renderTasksPage({
            tasks: [createTask('delivery-013')],
            taskPage: 1,
            taskLastPage: 3,
        });

        expect(
            screen.getByRole('button', {
                name: 'Sebelum',
            }),
        ).toBeDisabled();
    });

    it('disables next button on last page', () => {
        renderTasksPage({
            tasks: [createTask('delivery-014')],
            taskPage: 3,
            taskLastPage: 3,
        });

        expect(
            screen.getByRole('button', {
                name: 'Seterusnya',
            }),
        ).toBeDisabled();
    });

    it('hides pagination while orders are loading', () => {
        renderTasksPage({
            tasks: [createTask('delivery-015')],
            tasksLoading: true,
            taskPage: 2,
            taskLastPage: 3,
        });

        expect(
            screen.getByText('Memuatkan senarai pesanan...'),
        ).toBeTruthy();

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
