
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import AppShell, {
    type RunnerDashboardTab,
} from '../../src/app/AppShell';

function renderShell(
    overrides: Partial<React.ComponentProps<typeof AppShell>> = {},
) {
    const onTabChange = vi.fn();
    const onLogout = vi.fn();

    const props: React.ComponentProps<typeof AppShell> = {
        profileName: 'Runner Tuaran',
        activeTab: 'TASKS',
        unreadTotal: 3,
        activeTaskCount: 2,
        completedTaskCount: 15,
        onTabChange,
        onLogout,
        logoutLoading: false,
        children: <div>Dashboard Content</div>,
        ...overrides,
    };

    render(<AppShell {...props} />);

    return { onTabChange, onLogout };
}

describe('AppShell', () => {
    it('memaparkan identiti SUPER RUNNER', () => {
        renderShell();

        expect(screen.getByText('SUPER RUNNER')).toBeInTheDocument();
        expect(screen.getByText('SR')).toBeInTheDocument();
    });

    it('memaparkan nama profil Runner', () => {
        renderShell();

        expect(screen.getByRole('heading', {
            name: 'Runner Tuaran',
        })).toBeInTheDocument();
    });

    it('memaparkan ucapan selamat datang', () => {
        renderShell();

        expect(screen.getByText('SELAMAT DATANG')).toBeInTheDocument();
    });

    it('memaparkan jumlah tugasan aktif', () => {
        renderShell();

        expect(screen.getByText('TUGASAN AKTIF')).toBeInTheDocument();
        expect(screen.getByText('2')).toBeInTheDocument();
    });

    it('memaparkan jumlah tugasan selesai', () => {
        renderShell();

        expect(screen.getByText('TUGASAN SELESAI')).toBeInTheDocument();
        expect(screen.getByText('15')).toBeInTheDocument();
    });

    it('memaparkan jumlah notifikasi belum dibaca', () => {
        renderShell();

        expect(
            screen.getByText('NOTIFIKASI BELUM DIBACA'),
        ).toBeInTheDocument();

        expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('memaparkan tanda sengkang apabila jumlah tugasan sedang dimuatkan', () => {
        renderShell({
            activeTaskCount: null,
            completedTaskCount: null,
        });

        expect(screen.getAllByText('—')).toHaveLength(2);
    });

    it('memaparkan semua menu navigasi utama', () => {
        renderShell();

        expect(screen.getByRole('button', {
            name: 'TUGASAN SAYA',
        })).toBeInTheDocument();

        expect(screen.getByRole('button', {
            name: 'SEJARAH',
        })).toBeInTheDocument();

        expect(screen.getByRole('button', {
            name: 'CUSTOM DELIVERY',
        })).toBeInTheDocument();

        expect(screen.getByRole('button', {
            name: 'CREDIT',
        })).toBeInTheDocument();

        expect(screen.getByRole('button', {
            name: /NOTIFIKASI/,
        })).toBeInTheDocument();

        expect(screen.getByRole('button', {
            name: 'PROFIL & TETAPAN',
        })).toBeInTheDocument();
    });

    it('memaparkan jumlah notifikasi pada menu apabila ada notifikasi belum dibaca', () => {
        renderShell({ unreadTotal: 5 });

        expect(
            screen.getByRole('button', { name: 'NOTIFIKASI (5)' }),
        ).toBeInTheDocument();
    });

    it('tidak memaparkan jumlah notifikasi apabila tiada notifikasi belum dibaca', () => {
        renderShell({ unreadTotal: 0 });

        expect(
            screen.getByRole('button', { name: 'NOTIFIKASI' }),
        ).toBeInTheDocument();
    });

    it.each([
        ['TUGASAN SAYA', 'TASKS'],
        ['SEJARAH', 'HISTORY'],
        ['CUSTOM DELIVERY', 'REQUESTS'],
        ['CREDIT', 'CREDIT'],
        ['NOTIFIKASI', 'NOTIFICATIONS'],
        ['PROFIL & TETAPAN', 'PROFILE'],
    ] as [string, RunnerDashboardTab][])(
        'memanggil callback apabila menu %s dipilih',
        (label, tab) => {
            const { onTabChange } = renderShell();

            fireEvent.click(screen.getByRole('button', {
                name: new RegExp(label),
            }));

            expect(onTabChange).toHaveBeenCalledWith(tab);
        },
    );

    it('menandakan tab aktif menggunakan aria-pressed', () => {
        renderShell({ activeTab: 'CREDIT' });

        expect(
            screen.getByRole('button', { name: 'CREDIT' }),
        ).toHaveAttribute('aria-pressed', 'true');

        expect(
            screen.getByRole('button', { name: 'TUGASAN SAYA' }),
        ).toHaveAttribute('aria-pressed', 'false');
    });

    it('memaparkan kandungan halaman yang diterima', () => {
        renderShell();

        expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
    });

    it('memanggil callback log keluar apabila butang ditekan', () => {
        const { onLogout } = renderShell();

        fireEvent.click(screen.getByRole('button', {
            name: 'LOG KELUAR',
        }));

        expect(onLogout).toHaveBeenCalledTimes(1);
    });

    it('memaparkan status loading pada butang log keluar', () => {
        renderShell({ logoutLoading: true });

        expect(
            screen.getByRole('button', {
                name: 'SEDANG LOG KELUAR...',
            }),
        ).toBeInTheDocument();
    });

    it('melumpuhkan butang log keluar semasa loading', () => {
        renderShell({ logoutLoading: true });

        expect(
            screen.getByRole('button', {
                name: 'SEDANG LOG KELUAR...',
            }),
        ).toBeDisabled();
    });
});
