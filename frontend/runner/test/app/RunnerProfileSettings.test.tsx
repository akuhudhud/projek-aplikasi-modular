
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type {
    RunnerAccount,
    RunnerPublicProfile,
} from '../../src/api';

import { useRunnerProfile } from '../../src/features/profile/useRunnerProfile';
import RunnerProfileSettings from '../../src/app/RunnerProfileSettings';

vi.mock('../../src/features/profile/useRunnerProfile', () => ({
    useRunnerProfile: vi.fn(),
}));

const account: RunnerAccount = {
    id: 1,
    profile_name: 'Runner Tuaran',
    phone: '0123456789',
    email: 'runner@example.com',
    profile_picture: null,
    role: 'USER',
    status: 'ACTIVE',
    runner_status: 'APPROVED',
    identity_verification_status: 'VERIFIED',
};

const profile: RunnerPublicProfile = {
    profile_id: 'profile-001',
    account_id: 1,
    public_slug: 'runner-tuaran',
    profile_name: 'Runner Tuaran',
    bio: 'Runner kawasan Tuaran.',
    base_location: 'Tuaran',
    service_area: 'Tuaran dan Tamparuli',
    services: ['Penghantaran barang'],
    is_published: true,
    views_count: 25,
};

const analytics = {
    profile_views: 25,
    requests_from_profile: 8,
    quotations_for_profile_requests: 5,
    completed_tasks_from_profile_requests: 3,
};

function mockProfileModule(
    currentProfile: RunnerPublicProfile | null = profile,
) {
    vi.mocked(useRunnerProfile).mockReturnValue({
        profile: currentProfile,
        analytics,
        loading: false,
        profileLoadFailed: false,
        saving: false,
        error: '',
        success: '',
        publicSlug: 'runner-tuaran',
        bio: 'Runner kawasan Tuaran.',
        baseLocation: 'Tuaran',
        serviceArea: 'Tuaran dan Tamparuli',
        servicesText: 'Penghantaran barang',
        isPublished: true,
        setPublicSlug: vi.fn(),
        setBio: vi.fn(),
        setBaseLocation: vi.fn(),
        setServiceArea: vi.fn(),
        setServicesText: vi.fn(),
        setIsPublished: vi.fn(),
        loadProfile: vi.fn().mockResolvedValue(undefined),
        saveProfile: vi.fn().mockResolvedValue(undefined),
    });
}

describe('RunnerProfileSettings analytics', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockProfileModule();
    });

    it('displays all four profile analytics values', () => {
        render(
            <RunnerProfileSettings
                account={account}
                onLogout={vi.fn()}
                logoutLoading={false}
            />,
        );

        expect(screen.getByText('LAWATAN PROFIL')).toBeInTheDocument();
        expect(screen.getByText('PERMINTAAN DARI PROFIL')).toBeInTheDocument();
        expect(screen.getByText('QUOTATION DITERIMA')).toBeInTheDocument();
        expect(screen.getByText('TUGASAN SELESAI')).toBeInTheDocument();

        expect(screen.getByText('25')).toBeInTheDocument();
        expect(screen.getByText('8')).toBeInTheDocument();
        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('does not display analytics when no public profile exists', () => {
        mockProfileModule(null);

        render(
            <RunnerProfileSettings
                account={account}
                onLogout={vi.fn()}
                logoutLoading={false}
            />,
        );

        expect(screen.queryByText('LAWATAN PROFIL')).not.toBeInTheDocument();
        expect(screen.queryByText('PERMINTAAN DARI PROFIL')).not.toBeInTheDocument();
        expect(screen.queryByText('QUOTATION DITERIMA')).not.toBeInTheDocument();
        expect(screen.queryByText('TUGASAN SELESAI')).not.toBeInTheDocument();
    });
});
