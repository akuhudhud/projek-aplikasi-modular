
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
    CustomerTaskRatingPayload,
} from '../../src/api';

import type {
    CustomerTaskDetailItem,
} from '../../src/features/tasks/useCustomerTasks';

import TaskDetailPage from '../../src/pages/TaskDetailPage';

function makeTask(
    status = 'COMPLETED',
    rating: CustomerTaskDetailItem['rating'] = null,
): CustomerTaskDetailItem {
    const now = '2026-11-12T10:00:00.000Z';

    return {
        custom_delivery_id: 'delivery-test-001',
        customer_account_id: 'customer-test-001',
        target_runner_account_id: null,
        assigned_runner_account_id: 'runner-test-001',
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
            latitude: 6.2,
            longitude: 116.25,
        },
        status,
        winning_quotation_id: 'quotation-test-001',
        expires_at: null,
        awarded_at: now,
        assigned_at: now,
        started_at: now,
        pickup_arrived_at: now,
        picked_up_at: now,
        drop_arrived_at: now,
        completed_at: status === 'COMPLETED' ? now : null,
        has_completion_proof: status === 'COMPLETED',
        platform_fee_rate: '20.00',
        platform_fee_amount: '2.00',
        customer_total: '12.00',
        rating,
        created_at: now,
        updated_at: now,
        quotations_count: 1,
    };
}

function renderTaskDetail(
    item: CustomerTaskDetailItem,
    options?: {
        ratingSaving?: boolean;
        ratingError?: string;
        ratingMessage?: string;
        onSubmitRating?: (
            payload: CustomerTaskRatingPayload,
        ) => Promise<void>;
    },
) {
    const onSubmitRating =
        options?.onSubmitRating ??
        vi.fn(async (_payload: CustomerTaskRatingPayload): Promise<void> => {});

    const onBack = vi.fn();

    render(
        <TaskDetailPage
            item={item}
            onBack={onBack}
            onSubmitRating={onSubmitRating}
            ratingSaving={options?.ratingSaving ?? false}
            ratingError={options?.ratingError ?? ''}
            ratingMessage={options?.ratingMessage ?? ''}
        />,
    );

    return { onBack, onSubmitRating };
}

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('TaskDetailPage Custom Delivery', () => {
    it('shows the Custom Delivery ID instead of a separate task ID', () => {
        renderTaskDetail(makeTask());

        expect(
            screen.getByText('delivery-test-001'),
        ).toBeTruthy();

        expect(
            screen.queryByText('ID Tugasan'),
        ).toBeNull();
    });

    it('shows pickup and delivery locations', () => {
        renderTaskDetail(makeTask());

        expect(screen.getByText('Pekan Tuaran')).toBeTruthy();
        expect(screen.getByText('Kampung Tambalang')).toBeTruthy();
    });

    it('shows the rating form only after completion', () => {
        renderTaskDetail(makeTask('ASSIGNED'));

        expect(
            screen.queryByRole('heading', {
                name: 'Nilai Pengalaman Anda',
            }),
        ).toBeNull();

        expect(
            screen.queryByRole('button', {
                name: 'Hantar Penilaian',
            }),
        ).toBeNull();
    });

    it('shows the rating form after completion', () => {
        renderTaskDetail(makeTask('COMPLETED'));

        expect(
            screen.getByRole('heading', {
                name: 'Nilai Pengalaman Anda',
            }),
        ).toBeTruthy();

        expect(
            screen.getByRole('button', {
                name: 'Hantar Penilaian',
            }),
        ).toBeTruthy();
    });

    it('shows five selectable rating stars', () => {
        renderTaskDetail(makeTask());

        for (let value = 1; value <= 5; value += 1) {
            expect(
                screen.getByRole('radio', {
                    name: `${value} bintang`,
                }),
            ).toBeTruthy();
        }

        expect(screen.getByText('Sangat Memuaskan')).toBeTruthy();
    });

    it('submits the selected rating and trimmed review', () => {
        const onSubmitRating = vi.fn(
            async (_payload: CustomerTaskRatingPayload): Promise<void> => {},
        );

        renderTaskDetail(makeTask(), { onSubmitRating });

        fireEvent.click(
            screen.getByRole('radio', { name: '3 bintang' }),
        );

        fireEvent.change(
            screen.getByLabelText('Ulasan (Pilihan)'),
            {
                target: {
                    value: '  Runner sangat membantu.  ',
                },
            },
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Hantar Penilaian' }),
        );

        expect(onSubmitRating).toHaveBeenCalledWith({
            rating: 3,
            review: 'Runner sangat membantu.',
        });
    });

    it('submits null when the optional review is empty', () => {
        const onSubmitRating = vi.fn(
            async (_payload: CustomerTaskRatingPayload): Promise<void> => {},
        );

        renderTaskDetail(makeTask(), { onSubmitRating });

        fireEvent.click(
            screen.getByRole('button', { name: 'Hantar Penilaian' }),
        );

        expect(onSubmitRating).toHaveBeenCalledWith({
            rating: 5,
            review: null,
        });
    });

    it('shows an existing rating and update option', () => {
        const item = makeTask('COMPLETED', {
            rating: 4,
            review: 'Runner menepati masa.',
            created_at: '2026-11-12T10:00:00.000Z',
            updated_at: '2026-11-12T10:00:00.000Z',
        });

        renderTaskDetail(item);

        expect(
            screen.getByRole('heading', {
                name: 'Kemaskini Penilaian',
            }),
        ).toBeTruthy();

        expect(
            screen.getByRole('button', {
                name: 'Kemaskini Penilaian',
            }),
        ).toBeTruthy();

        expect(
            screen.getByLabelText('Ulasan (Pilihan)'),
        ).toHaveProperty('value', 'Runner menepati masa.');
    });

    it('disables rating controls while saving', () => {
        renderTaskDetail(makeTask(), { ratingSaving: true });

        expect(
            screen.getByRole('button', { name: 'Menyimpan...' })
                .hasAttribute('disabled'),
        ).toBe(true);

        expect(
            screen.getByRole('radio', { name: '1 bintang' })
                .hasAttribute('disabled'),
        ).toBe(true);

        expect(
            screen.getByLabelText('Ulasan (Pilihan)')
                .hasAttribute('disabled'),
        ).toBe(true);
    });

    it('shows API error and success messages', () => {
        renderTaskDetail(makeTask(), {
            ratingError: 'Penilaian gagal disimpan.',
            ratingMessage: 'Penilaian berjaya dihantar.',
        });

        expect(screen.getByRole('alert').textContent)
            .toContain('Penilaian gagal disimpan.');

        expect(screen.getByRole('status').textContent)
            .toContain('Penilaian berjaya dihantar.');
    });
});
