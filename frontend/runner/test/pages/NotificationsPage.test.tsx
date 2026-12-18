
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
    RunnerNotification,
    RunnerPagination,
} from '../../src/api';

import NotificationsPage from '../../src/pages/NotificationsPage';

const pagination: RunnerPagination = {
    current_page: 1,
    per_page: 25,
    total: 2,
    last_page: 2,
};

const unreadNotification: RunnerNotification = {
    id: 'NOTIF-001',
    type: 'CUSTOM_DELIVERY',
    data: {
        title: 'Tugasan Baharu',
        message: 'Anda mempunyai permintaan Custom Delivery baharu.',
        event: 'CUSTOM_DELIVERY_CREATED',
    },
    read_at: null,
    created_at: '2026-12-18T08:00:00Z',
};

const readNotification: RunnerNotification = {
    id: 'NOTIF-002',
    type: 'CUSTOM_DELIVERY',
    data: {
        title: 'Tugasan Selesai',
        message: 'Tugasan anda telah selesai.',
        event: 'CUSTOM_DELIVERY_COMPLETED',
    },
    read_at: '2026-12-18T09:00:00Z',
    created_at: '2026-12-18T08:30:00Z',
};

const notifications = [
    unreadNotification,
    readNotification,
];

function renderPage(overrides: {
    notifications?: RunnerNotification[];
    pagination?: RunnerPagination;
    loading?: boolean;
    error?: string;
} = {}) {
    const props = {
        notifications,
        pagination,
        loading: false,
        error: '',
        onRefresh: vi.fn(),
        onPageChange: vi.fn(),
        onMarkRead: vi.fn(),
        ...overrides,
    };

    return {
        ...render(<NotificationsPage {...props} />),
        props,
    };
}

describe('NotificationsPage', () => {
    it('displays the notifications page heading', () => {
        renderPage();

        expect(
            screen.getByRole('heading', {
                name: 'Notifikasi',
            }),
        ).toBeInTheDocument();
    });

    it('displays notification titles and messages', () => {
        renderPage();

        expect(
            screen.getByText('Tugasan Baharu'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                'Anda mempunyai permintaan Custom Delivery baharu.',
            ),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Tugasan Selesai'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                'Tugasan anda telah selesai.',
            ),
        ).toBeInTheDocument();
    });

    it('displays unread status for unread notifications', () => {
        renderPage();

        expect(
            screen.getByText('BELUM DIBACA'),
        ).toBeInTheDocument();
    });

    it('does not display unread status for read notifications', () => {
        renderPage({
            notifications: [readNotification],
        });

        expect(
            screen.queryByText('BELUM DIBACA'),
        ).not.toBeInTheDocument();
    });

    it('displays the mark as read button for unread notifications', () => {
        renderPage();

        expect(
            screen.getByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        ).toBeInTheDocument();
    });

    it('does not display the mark as read button for read notifications', () => {
        renderPage({
            notifications: [readNotification],
        });

        expect(
            screen.queryByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        ).not.toBeInTheDocument();
    });

    it('calls onMarkRead with the selected notification', () => {
        const { props } = renderPage();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        );

        expect(props.onMarkRead).toHaveBeenCalledOnce();

        expect(props.onMarkRead).toHaveBeenCalledWith(
            unreadNotification,
        );
    });

    it('displays fallback title when notification title is missing', () => {
        renderPage({
            notifications: [{
                ...unreadNotification,
                data: {
                    message: 'Makluman tanpa tajuk.',
                },
            }],
        });

        expect(
            screen.getByText('Notifikasi Super Runner'),
        ).toBeInTheDocument();
    });

    it('displays fallback message when notification message is missing', () => {
        renderPage({
            notifications: [{
                ...unreadNotification,
                data: {
                    title: 'Makluman',
                },
            }],
        });

        expect(
            screen.getByText(
                'Anda mempunyai notifikasi baharu.',
            ),
        ).toBeInTheDocument();
    });

    it('displays empty state when there are no notifications', () => {
        renderPage({
            notifications: [],
            pagination: {
                ...pagination,
                total: 0,
                last_page: 1,
            },
        });

        expect(
            screen.getByRole('heading', {
                name: 'Tiada Notifikasi',
            }),
        ).toBeInTheDocument();
    });

    it('displays loading state', () => {
        renderPage({
            loading: true,
        });

        expect(
            screen.getByText('Memuatkan notifikasi...'),
        ).toBeInTheDocument();
    });

    it('displays error message', () => {
        renderPage({
            error: 'Gagal memuatkan notifikasi.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent(
            'Gagal memuatkan notifikasi.',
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

    it('displays pagination controls for multiple pages', () => {
        renderPage();

        expect(
            screen.getByRole('navigation', {
                name: 'Navigasi halaman',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Halaman 1 daripada 2'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/2 rekod/),
        ).toBeInTheDocument();
    });

    it('calls onPageChange when next page is clicked', () => {
        const { props } = renderPage();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SETERUSNYA',
            }),
        );

        expect(props.onPageChange).toHaveBeenCalledWith(2);
    });

    it('does not allow previous page on the first page', () => {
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
