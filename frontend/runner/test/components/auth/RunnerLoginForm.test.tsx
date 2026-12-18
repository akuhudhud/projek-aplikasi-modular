
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import RunnerLoginForm from '../../../src/components/auth/RunnerLoginForm';

function renderForm(
    overrides: Partial<React.ComponentProps<typeof RunnerLoginForm>> = {},
) {
    const props = {
        identifier: '',
        password: '',
        showPassword: false,
        loading: false,
        error: '',
        onIdentifierChange: vi.fn(),
        onPasswordChange: vi.fn(),
        onTogglePassword: vi.fn(),
        onSubmit: vi.fn((event) => event.preventDefault()),
        ...overrides,
    };

    const result = render(<RunnerLoginForm {...props} />);

    return { ...result, props };
}

describe('RunnerLoginForm', () => {
    it('renders the login heading', () => {
        renderForm();

        expect(
            screen.getByRole('heading', {
                name: 'Log Masuk Runner',
            }),
        ).toBeInTheDocument();
    });

    it('renders the SUPER RUNNER brand', () => {
        renderForm();

        expect(screen.getByText('SUPER RUNNER')).toBeInTheDocument();
        expect(screen.getByText('Runner Platform')).toBeInTheDocument();
    });

    it('renders identifier and password fields', () => {
        renderForm();

        expect(
            screen.getByLabelText('Nombor Telefon atau E-mel'),
        ).toBeInTheDocument();

        expect(
            screen.getByLabelText('Kata Laluan'),
        ).toBeInTheDocument();
    });

    it('renders the supplied identifier value', () => {
        renderForm({ identifier: 'runner@example.com' });

        expect(
            screen.getByLabelText('Nombor Telefon atau E-mel'),
        ).toHaveValue('runner@example.com');
    });

    it('calls onIdentifierChange when identifier changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByLabelText('Nombor Telefon atau E-mel'),
            { target: { value: '0123456789' } },
        );

        expect(props.onIdentifierChange).toHaveBeenCalledWith(
            '0123456789',
        );
    });

    it('calls onPasswordChange when password changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByLabelText('Kata Laluan'),
            { target: { value: 'password123' } },
        );

        expect(props.onPasswordChange).toHaveBeenCalledWith(
            'password123',
        );
    });

    it('hides password by default', () => {
        renderForm();

        expect(
            screen.getByLabelText('Kata Laluan'),
        ).toHaveAttribute('type', 'password');
    });

    it('shows password when showPassword is true', () => {
        renderForm({ showPassword: true });

        expect(
            screen.getByLabelText('Kata Laluan'),
        ).toHaveAttribute('type', 'text');
    });

    it('calls onTogglePassword when visibility button is clicked', () => {
        const { props } = renderForm();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Paparkan kata laluan',
            }),
        );

        expect(props.onTogglePassword).toHaveBeenCalledTimes(1);
    });

    it('shows the hide-password action when password is visible', () => {
        renderForm({ showPassword: true });

        expect(
            screen.getByRole('button', {
                name: 'Sembunyikan kata laluan',
            }),
        ).toBeInTheDocument();
    });

    it('displays the supplied error message', () => {
        renderForm({ error: 'Maklumat log masuk tidak sah.' });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent('Maklumat log masuk tidak sah.');
    });

    it('does not render an error alert when error is empty', () => {
        renderForm();

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('shows loading text while submitting', () => {
        renderForm({ loading: true });

        expect(
            screen.getByRole('button', {
                name: 'Sedang log masuk...',
            }),
        ).toBeDisabled();
    });

    it('disables identifier and password fields while loading', () => {
        renderForm({ loading: true });

        expect(
            screen.getByLabelText('Nombor Telefon atau E-mel'),
        ).toBeDisabled();

        expect(
            screen.getByLabelText('Kata Laluan'),
        ).toBeDisabled();
    });

    it('disables password visibility button while loading', () => {
        renderForm({ loading: true });

        expect(
            screen.getByRole('button', {
                name: 'Paparkan kata laluan',
            }),
        ).toBeDisabled();
    });

    it('calls onSubmit when the form is submitted', () => {
        const { props } = renderForm();

        fireEvent.submit(
            screen.getByRole('button', { name: 'LOG MASUK' }).closest('form')!,
        );

        expect(props.onSubmit).toHaveBeenCalledTimes(1);
    });

    it('renders registration guidance', () => {
        renderForm();

        expect(
            screen.getByText('Belum mempunyai akaun?'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                /Daftar akaun melalui platform Super Runner Customer/,
            ),
        ).toBeInTheDocument();
    });
});
