
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import RunnerProfileForm from '../../../src/components/profile/RunnerProfileForm';
import type {
    RunnerAccount,
    RunnerPublicProfile,
} from '../../../src/api';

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

const profile: RunnerPublicProfile = {
    profile_id: 'profile-001',
    account_id: 1,
    public_slug: 'runner-tuaran',
    profile_name: 'Runner Tuaran',
    bio: 'Runner kawasan Tuaran.',
    base_location: 'Tuaran, Sabah',
    service_area: 'Tuaran dan sekitarnya',
    services: ['Penghantaran', 'Pembelian barang'],
    is_published: true,
    views_count: 10,
};

function renderForm(
    overrides: Partial<React.ComponentProps<typeof RunnerProfileForm>> = {},
) {
    const props = {
        account,
        profile,
        profileLoadFailed: false,
        saving: false,
        publicSlug: 'runner-tuaran',
        bio: 'Runner kawasan Tuaran.',
        baseLocation: 'Tuaran, Sabah',
        serviceArea: 'Tuaran dan sekitarnya',
        servicesText: 'Penghantaran, Pembelian barang',
        isPublished: true,
        onPublicSlugChange: vi.fn(),
        onBioChange: vi.fn(),
        onBaseLocationChange: vi.fn(),
        onServiceAreaChange: vi.fn(),
        onServicesTextChange: vi.fn(),
        onPublishedChange: vi.fn(),
        onSubmit: vi.fn((event) => event.preventDefault()),
        ...overrides,
    };

    const result = render(<RunnerProfileForm {...props} />);

    return { ...result, props };
}

describe('RunnerProfileForm', () => {
    it('renders the profile form heading', () => {
        renderForm();

        expect(
            screen.getByRole('heading', {
                name: 'Maklumat Profil Awam',
            }),
        ).toBeInTheDocument();
    });

    it('renders the account display name as read-only', () => {
        renderForm();

        const input = screen.getByDisplayValue('Runner Tuaran');

        expect(input).toHaveAttribute('readonly');
    });

    it('renders the public profile slug', () => {
        renderForm();

        expect(
            screen.getByDisplayValue('runner-tuaran'),
        ).toBeInTheDocument();
    });

    it('calls onPublicSlugChange when slug changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByPlaceholderText('contoh: runner-tuaran'),
            { target: { value: 'runner-baru' } },
        );

        expect(props.onPublicSlugChange).toHaveBeenCalledWith(
            'runner-baru',
        );
    });

    it('calls onBioChange when biography changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByPlaceholderText(
                'Perkenalkan diri dan perkhidmatan anda...',
            ),
            { target: { value: 'Biodata baharu.' } },
        );

        expect(props.onBioChange).toHaveBeenCalledWith(
            'Biodata baharu.',
        );
    });

    it('calls onBaseLocationChange when base location changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByPlaceholderText('Contoh: Tuaran, Sabah'),
            { target: { value: 'Kota Kinabalu, Sabah' } },
        );

        expect(props.onBaseLocationChange).toHaveBeenCalledWith(
            'Kota Kinabalu, Sabah',
        );
    });

    it('calls onServiceAreaChange when service area changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByPlaceholderText(
                'Contoh: Tuaran dan Kota Kinabalu',
            ),
            { target: { value: 'Tuaran sahaja' } },
        );

        expect(props.onServiceAreaChange).toHaveBeenCalledWith(
            'Tuaran sahaja',
        );
    });

    it('calls onServicesTextChange when services change', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByPlaceholderText(
                /Penghantaran, Pembelian barang/,
            ),
            { target: { value: 'Penghantaran, Runner' } },
        );

        expect(props.onServicesTextChange).toHaveBeenCalledWith(
            'Penghantaran, Runner',
        );
    });

    it('renders published checkbox as checked', () => {
        renderForm({ isPublished: true });

        expect(
            screen.getByRole('checkbox', {
                name: /Terbitkan profil awam/i,
            }),
        ).toBeChecked();
    });

    it('calls onPublishedChange when publication setting changes', () => {
        const { props } = renderForm({ isPublished: false });

        fireEvent.click(
            screen.getByRole('checkbox', {
                name: /Terbitkan profil awam/i,
            }),
        );

        expect(props.onPublishedChange).toHaveBeenCalledWith(true);
    });

    it('calls onSubmit when the profile form is submitted', () => {
        const { props } = renderForm();

        fireEvent.submit(
            screen.getByRole('button', {
                name: 'SIMPAN PROFIL',
            }).closest('form')!,
        );

        expect(props.onSubmit).toHaveBeenCalledTimes(1);
    });

    it('shows saving text while saving', () => {
        renderForm({ saving: true });

        expect(
            screen.getByRole('button', {
                name: 'MENYIMPAN...',
            }),
        ).toBeDisabled();
    });

    it('shows existing public profile link', () => {
        renderForm();

        expect(
            screen.getByText('runner-tuaran'),
        ).toBeInTheDocument();
    });

    it('shows profile loading failure notice', () => {
        renderForm({ profileLoadFailed: true });

        expect(
            screen.getByText(/Profil belum berjaya dimuatkan/i),
        ).toBeInTheDocument();
    });

    it('disables slug input when profile loading fails', () => {
        renderForm({ profileLoadFailed: true });

        expect(
            screen.getByPlaceholderText('contoh: runner-tuaran'),
        ).toBeDisabled();
    });

    it('disables biography input when profile loading fails', () => {
        renderForm({ profileLoadFailed: true });

        expect(
            screen.getByPlaceholderText(
                'Perkenalkan diri dan perkhidmatan anda...',
            ),
        ).toBeDisabled();
    });

    it('disables save button when profile loading fails', () => {
        renderForm({ profileLoadFailed: true });

        expect(
            screen.getByRole('button', {
                name: 'PROFIL BELUM DIMUATKAN',
            }),
        ).toBeDisabled();
    });

    it('does not show profile link when no profile slug exists', () => {
        renderForm({ profile: null });

        expect(
            screen.queryByText(/Pautan profil:/),
        ).not.toBeInTheDocument();
    });
});
