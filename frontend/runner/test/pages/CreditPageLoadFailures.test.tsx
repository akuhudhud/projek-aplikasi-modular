
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
    mockGetBalance,
    mockGetTopUps,
    mockSubmitTopUp,
} = vi.hoisted(() => ({
    mockGetBalance: vi.fn(),
    mockGetTopUps: vi.fn(),
    mockSubmitTopUp: vi.fn(),
}));

vi.mock('../../src/api/creditApi', () => ({
    runnerCreditApi: {
        getBalance: mockGetBalance,
        getTopUps: mockGetTopUps,
        submitTopUp: mockSubmitTopUp,
    },
}));

import CreditPage from '../../src/pages/CreditPage';

describe('CreditPage loading failures', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockGetBalance.mockResolvedValue({
            balance: '75.50',
            currency: 'MYR',
            status: 'ACTIVE',
            can_access_tasks: true,
        });

        mockGetTopUps.mockResolvedValue({
            items: [],
            pagination: {
                current_page: 1,
                last_page: 1,
                per_page: 20,
                total: 0,
            },
        });
    });

    it('shows unavailable Credit information when Top Up history request fails', async () => {
        mockGetTopUps.mockRejectedValue(
            new Error('Top Up history unavailable'),
        );

        render(<CreditPage />);

        expect(
            await screen.findByText(
                'Tidak berjaya mendapatkan maklumat Credit. Sila cuba semula.',
            ),
        ).toBeInTheDocument();

        expect(mockGetBalance).toHaveBeenCalledOnce();
        expect(mockGetTopUps).toHaveBeenCalledOnce();

        expect(
            screen.getByText('Maklumat Credit tidak tersedia.'),
        ).toBeInTheDocument();
    });

    it('shows unavailable Credit information when balance request fails', async () => {
        mockGetBalance.mockRejectedValue(
            new Error('Balance unavailable'),
        );

        render(<CreditPage />);

        expect(
            await screen.findByText(
                'Tidak berjaya mendapatkan maklumat Credit. Sila cuba semula.',
            ),
        ).toBeInTheDocument();

        expect(mockGetBalance).toHaveBeenCalledOnce();
        expect(mockGetTopUps).toHaveBeenCalledOnce();

        expect(
            screen.getByText('Maklumat Credit tidak tersedia.'),
        ).toBeInTheDocument();
    });
});
