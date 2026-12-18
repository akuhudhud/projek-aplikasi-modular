
import type { FormEvent } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import RunnerQuotationForm from '../../../src/components/requests/RunnerQuotationForm';

function renderForm(
    overrides: Partial<React.ComponentProps<typeof RunnerQuotationForm>> = {},
) {
    const props = {
        quotationAmount: '',
        quotationMessage: '',
        quotationLoading: false,
        hasPreviousQuotation: false,
        previousQuotationStatus: '',
        onAmountChange: vi.fn(),
        onMessageChange: vi.fn(),
        onClose: vi.fn(),
        onSubmit: vi.fn((event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
        }),
        ...overrides,
    };

    const result = render(<RunnerQuotationForm {...props} />);

    return { ...result, props };
}

describe('RunnerQuotationForm', () => {
    it('renders quotation amount field', () => {
        renderForm();

        expect(
            screen.getByLabelText(/Jumlah sebut harga/i),
        ).toBeInTheDocument();
    });

    it('renders customer message field', () => {
        renderForm();

        expect(
            screen.getByLabelText(/Mesej kepada pelanggan/i),
        ).toBeInTheDocument();
    });

    it('renders the supplied quotation amount', () => {
        renderForm({ quotationAmount: '15.50' });

        expect(
            screen.getByLabelText(/Jumlah sebut harga/i),
        ).toHaveValue(15.5);
    });

    it('renders the supplied quotation message', () => {
        renderForm({
            quotationMessage: 'Saya boleh hantar hari ini.',
        });

        expect(
            screen.getByLabelText(/Mesej kepada pelanggan/i),
        ).toHaveValue('Saya boleh hantar hari ini.');
    });

    it('calls onAmountChange when amount changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByLabelText(/Jumlah sebut harga/i),
            { target: { value: '25.00' } },
        );

        expect(props.onAmountChange).toHaveBeenCalledWith('25.00');
    });

    it('calls onMessageChange when message changes', () => {
        const { props } = renderForm();

        fireEvent.change(
            screen.getByLabelText(/Mesej kepada pelanggan/i),
            { target: { value: 'Saya akan hubungi pelanggan.' } },
        );

        expect(props.onMessageChange).toHaveBeenCalledWith(
            'Saya akan hubungi pelanggan.',
        );
    });

    it('sets minimum quotation amount to 0.01', () => {
        renderForm();

        expect(
            screen.getByLabelText(/Jumlah sebut harga/i),
        ).toHaveAttribute('min', '0.01');
    });

    it('sets quotation amount step to 0.01', () => {
        renderForm();

        expect(
            screen.getByLabelText(/Jumlah sebut harga/i),
        ).toHaveAttribute('step', '0.01');
    });

    it('requires quotation amount', () => {
        renderForm();

        expect(
            screen.getByLabelText(/Jumlah sebut harga/i),
        ).toBeRequired();
    });

    it('shows previous quotation notice when available', () => {
        renderForm({
            hasPreviousQuotation: true,
            previousQuotationStatus: 'REJECTED',
        });

        expect(
            screen.getByText(/Sebut harga terdahulu: REJECTED/i),
        ).toBeInTheDocument();
    });

    it('does not show previous quotation notice when unavailable', () => {
        renderForm();

        expect(
            screen.queryByText(/Sebut harga terdahulu/i),
        ).not.toBeInTheDocument();
    });

    it('calls onClose when cancel button is clicked', () => {
        const { props } = renderForm();

        fireEvent.click(
            screen.getByRole('button', { name: 'BATAL' }),
        );

        expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    it('calls onSubmit when form is submitted', () => {
        const { props } = renderForm();

        fireEvent.submit(
            screen.getByRole('button', {
                name: 'HANTAR SEBUT HARGA',
            }).closest('form')!,
        );

        expect(props.onSubmit).toHaveBeenCalledTimes(1);
    });

    it('shows sending text while quotation is loading', () => {
        renderForm({ quotationLoading: true });

        expect(
            screen.getByRole('button', { name: 'MENGHANTAR...' }),
        ).toBeDisabled();
    });

    it('disables cancel button while quotation is loading', () => {
        renderForm({ quotationLoading: true });

        expect(
            screen.getByRole('button', { name: 'BATAL' }),
        ).toBeDisabled();
    });

    it('disables submit button while quotation is loading', () => {
        renderForm({ quotationLoading: true });

        expect(
            screen.getByRole('button', { name: 'MENGHANTAR...' }),
        ).toBeDisabled();
    });

    it('shows normal submit text when not loading', () => {
        renderForm();

        expect(
            screen.getByRole('button', {
                name: 'HANTAR SEBUT HARGA',
            }),
        ).toBeEnabled();
    });
});
