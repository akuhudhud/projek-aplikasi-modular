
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
    within,
} from '@testing-library/react';

import { useState } from 'react';

import AppShell from '../src/app/AppShell';

import type { CustomerNotification } from '../src/api';
import type { CustomerPage } from '../src/app/navigation';
import type {
    CustomerNotifications,
} from '../src/features/notifications/useCustomerNotifications';

function createNotifications(): CustomerNotifications {
    return {
        notifications: [],
        unreadTotal: 0,
        currentPage: 1,
        lastPage: 1,
        total: 0,
        loading: false,
        error: '',
        actionLoadingId: null,
        deletingAll: false,
        actionMessage: '',
        actionError: '',
        setCurrentPage: vi.fn(),
        refresh: vi.fn(),
        markAsRead: vi.fn().mockResolvedValue(true),
        deleteNotification: vi.fn().mockResolvedValue(true),
        deleteAll: vi.fn().mockResolvedValue(true),
        clearActionMessages: vi.fn(),
    };
}

type AppShellHarnessProps = {
    onLogout: () => void;
    onOpenNotification?: (notification: CustomerNotification) => void;
};

function AppShellHarness({
    onLogout,
    onOpenNotification = vi.fn(),
}: AppShellHarnessProps) {
    const [activePage, setActivePage] =
        useState<CustomerPage>('dashboard');

    const notifications = createNotifications();

    return (
        <AppShell
            activePage={activePage}
            accountName="Customer Test"
            onNavigate={setActivePage}
            onLogout={onLogout}
            onOpenNotification={onOpenNotification}
            notifications={notifications}
        >
            <section>
                <h1>Kandungan Ruang Kerja</h1>
            </section>
        </AppShell>
    );
}

describe('Integrasi AppShell Pelanggan', () => {
    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
    });

    it('tidak memaparkan bottom navigation', () => {
        render(
            <AppShellHarness onLogout={vi.fn()} />,
        );

        expect(
            screen.queryByRole('navigation', {
                name: 'Navigasi utama',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByRole('button', {
                name: 'Custom Delivery',
            }),
        ).not.toBeInTheDocument();
    });

    it('membuka drawer melalui hamburger menu dan mengemas kini aria-expanded', () => {
        render(
            <AppShellHarness onLogout={vi.fn()} />,
        );

        const menuButton = screen.getByRole('button', {
            name: 'Buka menu',
        });

        expect(menuButton).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(menuButton);

        const drawer = screen.getByRole('dialog', {
            name: 'Menu pelanggan',
        });

        expect(drawer).toBeInTheDocument();

        const topMenuButton = document.querySelector(
            '.sr-top-app-bar__menu',
        );

        expect(topMenuButton).toHaveAttribute('aria-expanded', 'true');
        expect(topMenuButton).toHaveAttribute('aria-label', 'Tutup menu');

        expect(
            within(drawer).getByRole('button', {
                name: /Utama/,
            }),
        ).toBeInTheDocument();

        expect(
            within(drawer).getByRole('button', {
                name: /Pesanan Saya/,
            }),
        ).toBeInTheDocument();

        expect(
            within(drawer).getByRole('button', {
                name: /Akaun Saya/,
            }),
        ).toBeInTheDocument();
    });

    it('menavigasi ke Pesanan Saya dan menutup drawer', () => {
        render(
            <AppShellHarness onLogout={vi.fn()} />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Buka menu',
            }),
        );

        const drawer = screen.getByRole('dialog', {
            name: 'Menu pelanggan',
        });

        fireEvent.click(
            within(drawer).getByRole('button', {
                name: /Pesanan Saya/,
            }),
        );

        expect(
            screen.queryByRole('dialog', {
                name: 'Menu pelanggan',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.getByText('Pesanan Saya'),
        ).toBeInTheDocument();
    });

    it('menavigasi ke Akaun Saya dan menutup drawer', () => {
        render(
            <AppShellHarness onLogout={vi.fn()} />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Buka menu',
            }),
        );

        const drawer = screen.getByRole('dialog', {
            name: 'Menu pelanggan',
        });

        fireEvent.click(
            within(drawer).getByRole('button', {
                name: /Akaun Saya/,
            }),
        );

        expect(
            screen.queryByRole('dialog', {
                name: 'Menu pelanggan',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.getByText('Akaun Saya'),
        ).toBeInTheDocument();
    });

    it('menutup drawer menggunakan butang tutup', () => {
        render(
            <AppShellHarness onLogout={vi.fn()} />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Buka menu',
            }),
        );

        const drawer = screen.getByRole('dialog', {
            name: 'Menu pelanggan',
        });

        fireEvent.click(
            within(drawer).getByRole('button', {
                name: 'Tutup menu',
            }),
        );

        expect(
            screen.queryByRole('dialog', {
                name: 'Menu pelanggan',
            }),
        ).not.toBeInTheDocument();

        expect(
            screen.getByRole('button', {
                name: 'Buka menu',
            }),
        ).toHaveAttribute('aria-expanded', 'false');
    });

    it('menutup drawer apabila pengguna menekan Escape', () => {
        render(
            <AppShellHarness onLogout={vi.fn()} />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Buka menu',
            }),
        );

        fireEvent.keyDown(document, {
            key: 'Escape',
        });

        expect(
            screen.queryByRole('dialog', {
                name: 'Menu pelanggan',
            }),
        ).not.toBeInTheDocument();
    });

    it('membuka notifikasi dan memanggil refresh', () => {
        const notifications = createNotifications();

        render(
            <AppShell
                activePage="dashboard"
                accountName="Customer Test"
                onNavigate={vi.fn()}
                onLogout={vi.fn()}
                onOpenNotification={vi.fn()}
                notifications={notifications}
            >
                <p>Kandungan Ruang Kerja</p>
            </AppShell>,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Notifikasi',
            }),
        );

        expect(notifications.refresh).toHaveBeenCalledTimes(1);
    });

    it('memanggil fungsi log keluar apabila butang ditekan', () => {
        const onLogout = vi.fn();

        render(
            <AppShellHarness onLogout={onLogout} />,
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Keluar',
            }),
        );

        expect(onLogout).toHaveBeenCalledTimes(1);
    });

    it('menyahaktifkan butang log keluar semasa proses sedang berjalan', () => {
        render(
            <AppShell
                activePage="dashboard"
                accountName="Customer Test"
                onNavigate={vi.fn()}
                onLogout={vi.fn()}
                onOpenNotification={vi.fn()}
                loading
                notifications={createNotifications()}
            >
                <p>Kandungan Ruang Kerja</p>
            </AppShell>,
        );

        const logoutButton = screen.getByRole('button', {
            name: 'Keluar',
        });

        expect(logoutButton).toBeDisabled();
        expect(logoutButton).toHaveTextContent('...');
    });
});
