
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import RunnerNotificationCard from '../../../src/components/shared/RunnerNotificationCard';
import type { RunnerNotification } from '../../../src/api';

function createNotification(
    overrides: Partial<RunnerNotification> = {},
): RunnerNotification {
    return {
        id: 'notification-001',
        type: 'custom_delivery',
        data: {
            event: 'QUOTATION_RECEIVED',
            title: 'Quotation baharu diterima',
            message: 'Pelanggan menerima quotation anda.',
            request_id: 'request-001',
        },
        read_at: null,
        created_at: '2026-12-18T10:00:00.000Z',
        ...overrides,
    };
}

describe('RunnerNotificationCard', () => {
    it('renders notification title', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification()}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.getByText('Quotation baharu diterima'),
        ).toBeInTheDocument();
    });

    it('renders notification message', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification()}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                'Pelanggan menerima quotation anda.',
            ),
        ).toBeInTheDocument();
    });

    it('shows unread status when notification is unread', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification({
                    read_at: null,
                })}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.getByText('BELUM DIBACA'),
        ).toBeInTheDocument();
    });

    it('does not show unread status when notification is read', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification({
                    read_at: '2026-12-18T11:00:00.000Z',
                })}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.queryByText('BELUM DIBACA'),
        ).not.toBeInTheDocument();
    });

    it('shows mark-read button for unread notification', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification({
                    read_at: null,
                })}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.getByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        ).toBeInTheDocument();
    });

    it('does not show mark-read button for read notification', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification({
                    read_at: '2026-12-18T11:00:00.000Z',
                })}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.queryByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        ).not.toBeInTheDocument();
    });

    it('passes the exact notification to onMarkRead', () => {
        const notification = createNotification();
        const onMarkRead = vi.fn();

        render(
            <RunnerNotificationCard
                notification={notification}
                onMarkRead={onMarkRead}
            />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        );

        expect(onMarkRead).toHaveBeenCalledTimes(1);
        expect(onMarkRead).toHaveBeenCalledWith(notification);
    });

    it('uses fallback title when title is missing', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification({
                    data: {
                        message: 'Mesej notifikasi.',
                    },
                })}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.getByText('Notifikasi Super Runner'),
        ).toBeInTheDocument();
    });

    it('uses fallback message when message is missing', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification({
                    data: {
                        title: 'Notifikasi ujian',
                    },
                })}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.getByText(
                'Anda mempunyai notifikasi baharu.',
            ),
        ).toBeInTheDocument();
    });

    it('renders fallback date when created_at is invalid', () => {
        render(
            <RunnerNotificationCard
                notification={createNotification({
                    created_at: 'invalid-date',
                })}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            screen.getByText('—'),
        ).toBeInTheDocument();
    });

    it('renders notification inside an article element', () => {
        const { container } = render(
            <RunnerNotificationCard
                notification={createNotification()}
                onMarkRead={vi.fn()}
            />,
        );

        expect(
            container.querySelector('article'),
        ).toBeInTheDocument();
    });
});
