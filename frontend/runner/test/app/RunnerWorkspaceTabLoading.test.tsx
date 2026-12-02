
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
    default: () => null,
}));

vi.mock('../../src/app/RunnerProfileSettings', () => ({
    default: () => null,
}));

const account: RunnerAccount = {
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
    total: 0,
    last_page: 1,
};

const loadAvailable = vi.fn().mockResolvedValue(undefined);
const loadAssigned = vi.fn().mockResolvedValue(undefined);
const loadHistory = vi.fn().mockResolvedValue(undefined);
const loadNotifications = vi.fn().mockResolvedValue(undefined);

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
    notifications: [],
    notificationsPagination: pagination,
    unreadTotal: 0,
    notificationsLoading: false,
    notificationsError: '',
    loadNotifications,
    markNotificationRead: vi.fn().mockResolvedValue(undefined),
} as unknown as ReturnType<typeof useRunnerNotifications>;

function renderWorkspace() {
    vi.mocked(useRunnerCustomDeliveries)
        .mockReturnValue(customDeliveryModule);

    vi.mocked(useRunnerNotifications)
        .mockReturnValue(notificationsModule);

    return render(
        <RunnerWorkspace
            account={account}
            onLogout={vi.fn()}
            logoutLoading={false}
            logoutError=""
        />,
    );
}

describe('Runner workspace tab loading', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('loads assigned Custom Delivery and history on workspace initialization', () => {
        renderWorkspace();

        expect(loadAssigned).toHaveBeenCalledTimes(1);
        expect(loadHistory).toHaveBeenCalledTimes(1);
    });

    it('loads History again when the Runner opens the History tab', () => {
        renderWorkspace();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SEJARAH',
            }),
        );

        expect(loadHistory).toHaveBeenCalledTimes(2);
    });

    it('does not use the removed Open Request tab', () => {
        renderWorkspace();

        expect(
            screen.queryByRole('button', {
                name: 'OPEN REQUEST',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole('button', {
                name: 'CUSTOM DELIVERY',
            }),
        ).toBeInTheDocument();
    });

    it('loads notifications when the Runner opens the notification tab', () => {
        renderWorkspace();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'NOTIFIKASI',
            }),
        );

        expect(loadNotifications).toHaveBeenCalledTimes(1);
    });

    it('does not reload notifications when opening another tab', () => {
        renderWorkspace();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'NOTIFIKASI',
            }),
        );

        expect(loadNotifications).toHaveBeenCalledTimes(1);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SEJARAH',
            }),
        );

        expect(loadNotifications).toHaveBeenCalledTimes(1);
    });
});
