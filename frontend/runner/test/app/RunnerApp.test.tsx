
import {
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import RunnerApp from '../../src/app/RunnerApp';

import {
    runnerApi,
    type RunnerAccount,
    type RunnerCustomDelivery,
    type RunnerNotification,
    type RunnerPublicProfile,
    type RunnerProfileAnalytics,
} from '../../src/api';

import {
    useRunnerSession,
} from '../../src/features/auth/useRunnerSession';

vi.mock('../../src/api', () => ({
    runnerApi: {
        me: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),

        getAvailableCustomDeliveries: vi.fn(),
        getAssignedCustomDeliveries: vi.fn(),
        getRunnerCustomDeliveryHistory: vi.fn(),
        getCustomDelivery: vi.fn(),
        submitCustomDeliveryQuotation: vi.fn(),
        withdrawCustomDeliveryQuotation: vi.fn(),
        startCustomDelivery: vi.fn(),
        arriveCustomDeliveryPickup: vi.fn(),
        confirmCustomDeliveryPickup: vi.fn(),
        arriveCustomDeliveryDrop: vi.fn(),
        completeCustomDelivery: vi.fn(),
        getCustomDeliveryCompletionProof: vi.fn(),

        getNotifications: vi.fn(),
        markNotificationAsRead: vi.fn(),

        getProfile: vi.fn(),
        saveProfile: vi.fn(),
        getProfileAnalytics: vi.fn(),
    },
}));

vi.mock('../../src/features/auth/useRunnerSession', () => ({
    useRunnerSession: vi.fn(),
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

const mockProfile: RunnerPublicProfile = {
    profile_id: 'profile-001',
    account_id: 1,
    public_slug: 'runner-tuaran',
    profile_name: 'Runner Test',
    bio: 'Runner menyediakan perkhidmatan penghantaran.',
    base_location: 'Tuaran',
    service_area: 'Tuaran dan Tamparuli',
    services: ['Penghantaran barang', 'Pembelian barang'],
    is_published: true,
    views_count: 25,
};

const mockAnalytics: RunnerProfileAnalytics = {
    profile_views: 25,
    requests_from_profile: 8,
    quotations_for_profile: 6,
    completed_tasks_from_profile_requests: 4,
};

const mockDelivery: RunnerCustomDelivery = {
    custom_delivery_id: 'cd-12345678',
    customer_account_id: 2,
    target_runner_account_id: null,
    assigned_runner_account_id: 1,
    source_type: 'CUSTOM',
    task_class: 'PICKUP_DELIVERY',
    description: 'Hantar dokumen ke pejabat',
    pickup_location_snapshot: {
        address: 'Pekan Tuaran, Sabah',
        latitude: 6.176,
        longitude: 116.226,
        contact_name: null,
        phone: null,
    },
    delivery_location_snapshot: {
        address: 'Tamparuli, Sabah',
        latitude: 6.134,
        longitude: 116.265,
        contact_name: null,
        phone: null,
    },
    status: 'COMPLETED',
    winning_quotation_id: 'quotation-001',
    expires_at: null,
    awarded_at: '2026-11-18T10:00:00Z',
    assigned_at: '2026-11-18T10:00:00Z',
    started_at: '2026-11-18T10:15:00Z',
    pickup_arrived_at: '2026-11-18T10:20:00Z',
    pickup_latitude: 6.176,
    pickup_longitude: 116.226,
    picked_up_at: '2026-11-18T10:25:00Z',
    drop_arrived_at: '2026-11-18T10:40:00Z',
    drop_latitude: 6.134,
    drop_longitude: 116.265,
    completed_at: '2026-11-18T10:45:00Z',
    has_completion_proof: true,
    platform_fee_rate: 20,
    platform_fee_amount: 2,
    customer_total: 12,
    fee_debit_status: 'DEBITED',
    fee_debited_at: '2026-11-18T10:45:00Z',
    created_at: '2026-11-18T09:00:00Z',
    updated_at: '2026-11-18T10:45:00Z',
    quotations_count: 2,
};

const mockNotification: RunnerNotification = {
    id: 'notification-001',
    type: 'App\\Notifications\\CustomDeliveryNotification',
    data: {
        event: 'custom_delivery.completed',
        title: 'Tugasan telah selesai',
        message: 'Tugasan penghantaran telah selesai.',
        custom_delivery_id: 'cd-12345678',
    },
    read_at: null,
    created_at: '2026-11-18T10:45:00Z',
};

function mockSession() {
    vi.mocked(useRunnerSession).mockReturnValue({
        account: mockAccount,
        checkingSession: false,
        logoutLoading: false,
        logoutError: '',
        restoreSessionError: '',
        retrySession: vi.fn(),
        setAccount: vi.fn(),
        logout: vi.fn().mockResolvedValue(true),
        clearLogoutError: vi.fn(),
    });
}

function emptyPagination() {
    return {
        current_page: 1,
        per_page: 25,
        total: 0,
        last_page: 1,
    };
}

function mockEmptyCustomDeliveries() {
    const emptyResult = {
        custom_deliveries: [],
        pagination: emptyPagination(),
    };

    vi.mocked(
        runnerApi.getAvailableCustomDeliveries,
    ).mockResolvedValue(emptyResult);

    vi.mocked(
        runnerApi.getAssignedCustomDeliveries,
    ).mockResolvedValue(emptyResult);

    vi.mocked(
        runnerApi.getRunnerCustomDeliveryHistory,
    ).mockResolvedValue(emptyResult);
}

function openProfileTab() {
    fireEvent.click(
        screen.getByRole('button', {
            name: 'PROFIL & TETAPAN',
        }),
    );
}

describe('RunnerApp dashboard', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockSession();
        mockEmptyCustomDeliveries();

        vi.mocked(runnerApi.getNotifications).mockResolvedValue({
            notifications: [],
            summary: {
                unread_total: 0,
            },
            pagination: emptyPagination(),
        });

        vi.mocked(
            runnerApi.markNotificationAsRead,
        ).mockResolvedValue(undefined);

        vi.mocked(runnerApi.getProfile)
            .mockResolvedValue(null);

        vi.mocked(runnerApi.getProfileAnalytics)
            .mockResolvedValue(mockAnalytics);

        vi.mocked(runnerApi.saveProfile)
            .mockResolvedValue(mockProfile);
    });

    it('displays the approved Runner dashboard', async () => {
        render(<RunnerApp />);

        expect(
            screen.getByRole('heading', {
                name: 'Runner Test',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByText('SUPER RUNNER'),
        ).toBeInTheDocument();

        await waitFor(() => {
            expect(
                runnerApi.getAssignedCustomDeliveries,
            ).toHaveBeenCalled();

            expect(
                runnerApi.getRunnerCustomDeliveryHistory,
            ).toHaveBeenCalled();

            expect(
                runnerApi.getNotifications,
            ).toHaveBeenCalled();
        });
    });

    it('loads Custom Delivery data when the dashboard is initialized', async () => {
        render(<RunnerApp />);

        await waitFor(() => {
            expect(
                runnerApi.getAvailableCustomDeliveries,
            ).toHaveBeenCalled();

            expect(
                runnerApi.getAssignedCustomDeliveries,
            ).toHaveBeenCalled();

            expect(
                runnerApi.getRunnerCustomDeliveryHistory,
            ).toHaveBeenCalledTimes(1);
        });
    });

    it('allows an approved Runner to access dashboard without VERIFIED identity status', () => {
        vi.mocked(useRunnerSession).mockReturnValue({
            account: {
                ...mockAccount,
                identity_verification_status: 'PENDING',
            },
            checkingSession: false,
            logoutLoading: false,
            logoutError: '',
            restoreSessionError: '',
            retrySession: vi.fn(),
            setAccount: vi.fn(),
            logout: vi.fn().mockResolvedValue(true),
            clearLogoutError: vi.fn(),
        });

        render(<RunnerApp />);

        expect(
            screen.getByRole('heading', {
                name: 'Runner Test',
            }),
        ).toBeInTheDocument();
    });

    it('loads Custom Delivery history and displays completed delivery', async () => {
        vi.mocked(
            runnerApi.getRunnerCustomDeliveryHistory,
        ).mockResolvedValue({
            custom_deliveries: [mockDelivery],
            pagination: {
                ...emptyPagination(),
                total: 1,
            },
        });

        render(<RunnerApp />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SEJARAH',
            }),
        );

        expect(
            await screen.findByText(
                'Hantar dokumen ke pejabat',
            ),
        ).toBeInTheDocument();
    });

    it('shows unread notification count on the dashboard', async () => {
        vi.mocked(runnerApi.getNotifications).mockResolvedValue({
            notifications: [mockNotification],
            summary: {
                unread_total: 3,
            },
            pagination: {
                ...emptyPagination(),
                total: 3,
            },
        });

        render(<RunnerApp />);

        await waitFor(() => {
            const summaryLabel = screen.getByText(
                'NOTIFIKASI BELUM DIBACA',
            );

            expect(summaryLabel.parentElement).toHaveTextContent('3');
        });
    });

    it('loads notifications and displays them in the notification tab', async () => {
        vi.mocked(runnerApi.getNotifications).mockResolvedValue({
            notifications: [mockNotification],
            summary: {
                unread_total: 1,
            },
            pagination: {
                ...emptyPagination(),
                total: 1,
            },
        });

        render(<RunnerApp />);

        fireEvent.click(
            screen.getByRole('button', {
                name: /NOTIFIKASI/,
            }),
        );

        expect(
            await screen.findByText(
                'Tugasan telah selesai',
            ),
        ).toBeInTheDocument();
    });

    it('marks an unread notification as read', async () => {
        vi.mocked(runnerApi.getNotifications).mockResolvedValue({
            notifications: [mockNotification],
            summary: {
                unread_total: 1,
            },
            pagination: {
                ...emptyPagination(),
                total: 1,
            },
        });

        render(<RunnerApp />);

        fireEvent.click(
            screen.getByRole('button', {
                name: /NOTIFIKASI/,
            }),
        );

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'TANDA SUDAH DIBACA',
            }),
        );

        await waitFor(() => {
            expect(
                runnerApi.markNotificationAsRead,
            ).toHaveBeenCalledWith('notification-001');
        });
    });

    it('does not show private identity information on the dashboard', () => {
        render(<RunnerApp />);

        expect(
            screen.queryByText(/mykad/i),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByText(/verified name/i),
        ).not.toBeInTheDocument();
    });

    it('opens Profil & Tetapan and loads the runner profile', async () => {
        vi.mocked(runnerApi.getProfile)
            .mockResolvedValue(mockProfile);

        vi.mocked(runnerApi.getProfileAnalytics)
            .mockResolvedValue(mockAnalytics);

        render(<RunnerApp />);

        openProfileTab();

        expect(
            await screen.findByRole('heading', {
                name: 'Profil dan Tetapan',
            }),
        ).toBeInTheDocument();

        await waitFor(() => {
            expect(runnerApi.getProfile).toHaveBeenCalledTimes(1);

            expect(
                runnerApi.getProfileAnalytics,
            ).toHaveBeenCalledTimes(1);
        });

        expect(
            screen.getByDisplayValue('Runner Test'),
        ).toBeInTheDocument();

        expect(
            screen.getByDisplayValue('runner-tuaran'),
        ).toBeInTheDocument();

        expect(
            screen.getByDisplayValue('Tuaran'),
        ).toBeInTheDocument();
    });

    it('shows an empty profile form when the runner has no public profile', async () => {
        vi.mocked(runnerApi.getProfile)
            .mockResolvedValue(null);

        render(<RunnerApp />);

        openProfileTab();

        expect(
            await screen.findByRole('heading', {
                name: 'Maklumat Profil Awam',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole('textbox', {
                name: /Nama pautan profil/i,
            }),
        ).toHaveValue('');

        expect(
            runnerApi.getProfileAnalytics,
        ).not.toHaveBeenCalled();
    });

    it('saves the runner public profile with normalized slug and services', async () => {
        vi.mocked(runnerApi.getProfile)
            .mockResolvedValue(null);

        vi.mocked(runnerApi.saveProfile)
            .mockResolvedValue(mockProfile);

        render(<RunnerApp />);

        openProfileTab();

        const slugInput = await screen.findByRole('textbox', {
            name: /Nama pautan profil/i,
        });

        fireEvent.change(slugInput, {
            target: {
                value: 'Runner Tuaran',
            },
        });

        fireEvent.change(
            screen.getByRole('textbox', {
                name: 'Biodata',
            }),
            {
                target: {
                    value: 'Runner menyediakan penghantaran.',
                },
            },
        );

        fireEvent.change(
            screen.getByRole('textbox', {
                name: 'Lokasi asas',
            }),
            {
                target: {
                    value: 'Tuaran',
                },
            },
        );

        fireEvent.change(
            screen.getByRole('textbox', {
                name: 'Kawasan perkhidmatan',
            }),
            {
                target: {
                    value: 'Tuaran dan Tamparuli',
                },
            },
        );

        fireEvent.change(
            screen.getByRole('textbox', {
                name: /Perkhidmatan/,
            }),
            {
                target: {
                    value: 'Penghantaran barang, Pembelian barang',
                },
            },
        );

        fireEvent.click(
            screen.getByRole('checkbox', {
                name: /Terbitkan profil awam/i,
            }),
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SIMPAN PROFIL',
            }),
        );

        await waitFor(() => {
            expect(runnerApi.saveProfile).toHaveBeenCalledWith({
                public_slug: 'runner-tuaran',
                bio: 'Runner menyediakan penghantaran.',
                base_location: 'Tuaran',
                service_area: 'Tuaran dan Tamparuli',
                services: [
                    'Penghantaran barang',
                    'Pembelian barang',
                ],
                is_published: true,
            });
        });
    });

    it('rejects an invalid public profile slug before saving', async () => {
        vi.mocked(runnerApi.getProfile)
            .mockResolvedValue(null);

        render(<RunnerApp />);

        openProfileTab();

        const slugInput = await screen.findByRole('textbox', {
            name: /Nama pautan profil/i,
        });

        fireEvent.change(slugInput, {
            target: {
                value: 'ab',
            },
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SIMPAN PROFIL',
            }),
        );

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Pautan profil mesti 3 hingga 50 aksara',
        );

        expect(
            runnerApi.saveProfile,
        ).not.toHaveBeenCalled();
    });

    it('displays account settings and supports logout', async () => {
        const logout = vi.fn();

        vi.mocked(useRunnerSession).mockReturnValue({
            account: mockAccount,
            checkingSession: false,
            logoutLoading: false,
            logoutError: '',
            restoreSessionError: '',
            retrySession: vi.fn(),
            setAccount: vi.fn(),
            logout,
            clearLogoutError: vi.fn(),
        });

        render(<RunnerApp />);

        openProfileTab();

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'TETAPAN AKAUN',
            }),
        );

        expect(
            screen.getByRole('heading', {
                name: 'Maklumat Akaun',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByText('runner@example.com'),
        ).toBeInTheDocument();

        expect(
            screen.getByText('0123456789'),
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'LOG KELUAR AKAUN',
            }),
        );

        expect(logout).toHaveBeenCalledTimes(1);
    });

    it('shows an error when the runner profile cannot be loaded', async () => {
        vi.mocked(runnerApi.getProfile)
            .mockRejectedValue(new Error('Network error'));

        render(<RunnerApp />);

        openProfileTab();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Tidak berjaya mendapatkan profil Runner.',
        );
    });
});
