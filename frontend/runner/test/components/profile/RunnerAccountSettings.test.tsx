
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import RunnerAccountSettings from '../../../src/components/profile/RunnerAccountSettings';
import type { RunnerAccount } from '../../../src/api';

const account: RunnerAccount = {
    id: 1,
    profile_name: 'Runner Tuaran',
    phone: '0123456789',
    email: 'runner@example.com',
    profile_picture: null,
    role: 'RUNNER',
    status: 'ACTIVE',
    runner_status: 'APPROVED',
    identity_verification_status: 'VERIFIED',
};

function renderSettings(
    overrides: Partial<React.ComponentProps<typeof RunnerAccountSettings>> = {},
) {
    const onLogout = vi.fn();

    const props: React.ComponentProps<typeof RunnerAccountSettings> = {
        account,
        onLogout,
        logoutLoading: false,
        ...overrides,
    };

    render(<RunnerAccountSettings {...props} />);

    return { onLogout };
}

describe('RunnerAccountSettings', () => {
    it('memaparkan tajuk maklumat akaun', () => {
        renderSettings();

        expect(screen.getByText('Maklumat Akaun')).toBeInTheDocument();
    });

    it('memaparkan nama paparan runner', () => {
        renderSettings();

        expect(screen.getByText('Runner Tuaran')).toBeInTheDocument();
    });

    it('memaparkan nombor telefon', () => {
        renderSettings();

        expect(screen.getByText('0123456789')).toBeInTheDocument();
    });

    it('memaparkan alamat e-mel', () => {
        renderSettings();

        expect(screen.getByText('runner@example.com')).toBeInTheDocument();
    });

    it('memaparkan status akaun', () => {
        renderSettings();

        expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    });

    it('memaparkan status Runner', () => {
        renderSettings();

        expect(screen.getByText('APPROVED')).toBeInTheDocument();
    });

    it('memaparkan nilai telefon apabila belum ditetapkan', () => {
        renderSettings({
            account: {
                ...account,
                phone: null,
            },
        });

        expect(screen.getByText('Belum ditetapkan')).toBeInTheDocument();
    });

    it('memaparkan nilai e-mel apabila belum ditetapkan', () => {
        renderSettings({
            account: {
                ...account,
                email: null,
            },
        });

        expect(screen.getByText('Belum ditetapkan')).toBeInTheDocument();
    });

    it('memaparkan bahagian keselamatan akaun', () => {
        renderSettings();

        expect(screen.getByText('Keselamatan Akaun')).toBeInTheDocument();
    });

    it('memaparkan penerangan privasi maklumat identiti', () => {
        renderSettings();

        expect(
            screen.getByText(/Maklumat pengesahan identiti digunakan semasa/),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/tidak dipaparkan pada profil awam/),
        ).toBeInTheDocument();
    });

    it('memaparkan butang log keluar akaun', () => {
        renderSettings();

        expect(
            screen.getByRole('button', { name: 'LOG KELUAR AKAUN' }),
        ).toBeInTheDocument();
    });

    it('memanggil callback apabila butang log keluar ditekan', () => {
        const { onLogout } = renderSettings();

        fireEvent.click(
            screen.getByRole('button', { name: 'LOG KELUAR AKAUN' }),
        );

        expect(onLogout).toHaveBeenCalledTimes(1);
    });

    it('memaparkan teks semasa proses log keluar', () => {
        renderSettings({ logoutLoading: true });

        expect(
            screen.getByRole('button', { name: 'SEDANG LOG KELUAR...' }),
        ).toBeInTheDocument();
    });

    it('melumpuhkan butang log keluar semasa loading', () => {
        renderSettings({ logoutLoading: true });

        expect(
            screen.getByRole('button', { name: 'SEDANG LOG KELUAR...' }),
        ).toBeDisabled();
    });

    it('membenarkan butang log keluar apabila tidak loading', () => {
        renderSettings();

        expect(
            screen.getByRole('button', { name: 'LOG KELUAR AKAUN' }),
        ).toBeEnabled();
    });
});
