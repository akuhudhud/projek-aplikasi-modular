
import {
    fireEvent,
    render,
    screen,
} from '@testing-library/react';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import RunnerWorkspace from '../../src/app/RunnerWorkspace';

import type {
    RunnerAccount,
    RunnerNotification,
    RunnerPagination,
} from '../../src/api';

import {
    useRunnerCustomDeliveries,
} from '../../src/features/custom-delivery/useRunnerCustomDeliveries';

import {
    useRunnerNotifications,
} from '../../src/features/notifications/useRunnerNotifications';

vi.mock('../../src/features/custom-delivery/useRunnerCustomDeliveries', () => ({
    useRunnerCustomDeliveries: vi.fn(),
}));

vi.mock('../../src/features/notifications/useRunnerNotifications', () => ({
    useRunnerNotifications: vi.fn(),
}));

vi.mock('../../src/pages/HistoryPage', () => ({
    default: () => null,
}));

vi.mock('../../src/pages/RequestsPage', () => ({
    default: () => null,
}));

vi.mock('../../src/pages/NotificationsPage', () => ({
    default: ({
        notifications,
        onMarkRead,
    }: {
        notifications: RunnerNotification[];
        onMarkRead: (notification: RunnerNotification) => void;
    }) => (
        <section data-testid="notifications-page">
            {notifications.map((notification) => (
                <article key={notification.id}>
                    <strong>{notification.data.title}</strong>
                    <p>{notification.data.message}</p>

                    {!notification.read_at && (
                        <button
                            type="button"
                            onClick={() => onMarkRead(notification)}
                        >
                            TANDA SUDAH DIBACA
                        </button>
                    )}
                </article>
            ))}
        </section>
    ),
}));

vi.mock('../../src/app/RunnerProfileSettings', () => ({
    default: () => null,
}));

const mockAccount: RunnerAccount = {
    id: 1,
    profile_name: 'Runner Test',
    phone: '0123456789',
    email: 'runner@example.com',
    profile_picture: null,
    role: 'USER',
    status: 'ACTIVE',
    runner_status: 'APPROVED',
    identity_verification_status: 'VERIFIED',
};

const pagination: RunnerPagination = {
    current_page: 1,
    per_page: 25,
    total: 1,
    last_page: 1,
};

const customDeliveryNotification: RunnerNotification = {
    id: 'notification-001',
    type: 'App\\Notifications\\CustomDeliveryNotification',
    data: {
        event: 'custom_delivery.awarded',
        title: 'Custom Delivery baharu',
        message: 'Anda telah menerima tugasan penghantaran.',
        custom_delivery_id: 'cd-12345678',
    },
    read_at: null,
    created_at: '2026-11-20T10:00:00Z',
};

const accountNotification: RunnerNotification = {
    id: 'notification-002',
    type: 'App\\Notifications\\AccountNotification',
    data: {
        event: 'account.updated',
        title: 'Maklumat akaun dikemas kini',
        message: 'Maklumat akaun anda telah dikemas kini.',
    },
    read_at: null,
    created_at: '2026-11-20T10:05:00Z',
};

const loadAvailable = vi.fn().mockResolvedValue(undefined);
const loadAssigned = vi.fn().mockResolvedValue(undefined);
const loadHistory = vi.fn().mockResolvedValue(undefined);

const loadNotifications = vi.fn().mockResolvedValue(undefined);
const markNotificationRead = vi.fn().mockResolvedValue(undefined);

const customDeliveryModule = {
    availableDeliveries: [],
    availablePagination: pagination,
    availableLoading: false,

    assignedDeliveries: [],
    assignedPagination: pagination,
    assignedLoading: false,

    historyDeliveries: [],
    historyPagination: pagination,
    historyLoading: false,

    selectedDelivery: null,
    detailLoading: false,
    actionLoading: false,
    error: '',

    loadAvailable,
    loadAssigned,
    loadHistory,
    loadDetail: vi.fn(),
    clearDetail: vi.fn(),

    submitQuotation: vi.fn(),
    withdrawQuotation: vi.fn(),
    startDelivery: vi.fn(),
    arrivePickup: vi.fn(),
    confirmPickup: vi.fn(),
    arriveDrop: vi.fn(),
    completeDelivery: vi.fn(),
    refresh: vi.fn(),
} as unknown as ReturnType<typeof useRunnerCustomDeliveries>;

const notificationsModule = {
    notifications: [customDeliveryNotification],
    notificationsPagination: pagination,
    unreadTotal: 1,
    notificationsLoading: false,
    notificationsError: '',
    loadNotifications,
    markNotificationRead,
} as unknown as ReturnType<typeof useRunnerNotifications>;

function renderWorkspace(
    notifications: RunnerNotification[] = [
        customDeliveryNotification,
    ],
) {
    vi.mocked(useRunnerCustomDeliveries)
        .mockReturnValue(customDeliveryModule);

    vi.mocked(useRunnerNotifications)
        .mockReturnValue({
            ...notificationsModule,
            notifications,
        });

    return render(
        <RunnerWorkspace
            account={mockAccount}
            onLogout={vi.fn()}
            logoutLoading={false}
            logoutError=""
        />,
    );
}

function openNotificationsTab() {
    fireEvent.click(
        screen.getByRole('button', {
            name: /NOTIFIKASI/,
        }),
    );
}

describe('Runner notification navigation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('displays Custom Delivery notification', () => {
        renderWorkspace();

        openNotificationsTab();

        expect(
            screen.getByText('Custom Delivery baharu'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                'Anda telah menerima tugasan penghantaran.',
            ),
        ).toBeInTheDocument();
    });

    it('marks an unread Custom Delivery notification as read', () => {
        renderWorkspace();

        openNotificationsTab();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        );

        expect(markNotificationRead).toHaveBeenCalledWith(
            customDeliveryNotification,
        );
    });

    it('does not display the removed Open Request navigation', () => {
        renderWorkspace([
            customDeliveryNotification,
            accountNotification,
        ]);

        expect(
            screen.queryByRole('button', {
                name: 'OPEN REQUEST',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole('button', {
                name: 'LIHAT PERMINTAAN',
            }),
        ).not.toBeInTheDocument();
    });

    it('does not mark an already-read notification as unread', () => {
        const readNotification: RunnerNotification = {
            ...customDeliveryNotification,
            read_at: '2026-11-20T10:10:00Z',
        };

        renderWorkspace([readNotification]);

        openNotificationsTab();

        expect(
            screen.queryByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        ).not.toBeInTheDocument();

        expect(markNotificationRead).not.toHaveBeenCalled();
    });
});
