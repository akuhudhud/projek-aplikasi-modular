
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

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

const balance = {
    balance: '75.50',
    currency: 'MYR',
    status: 'ACTIVE',
    can_access_tasks: true,
};

const topUp = {
    top_up_id: 'TOPUP-001',
    reference_code: 'SR-TOPUP-001',
    amount: '50.00',
    currency: 'MYR',
    payment_method: 'MANUAL_TRANSFER',
    payment_reference: 'BANK-REF-001',
    status: 'APPROVED' as const,
    rejection_reason: null,
    reviewed_at: '2026-12-11T10:00:00Z',
    created_at: '2026-12-10T10:00:00Z',
};

const pagination = {
    current_page: 1,
    last_page: 1,
    per_page: 20,
    total: 1,
};

describe('CreditPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockGetBalance.mockResolvedValue(balance);

        mockGetTopUps.mockResolvedValue({
            items: [topUp],
            pagination,
        });

        mockSubmitTopUp.mockResolvedValue({
            ...topUp,
            top_up_id: 'TOPUP-002',
            status: 'PENDING',
        });
    });

    it('loads and displays the current Credit balance', async () => {
        render(<CreditPage />);

        expect(
            await screen.findByText(/75\.50/),
        ).toBeInTheDocument();

        expect(mockGetBalance).toHaveBeenCalledOnce();
        expect(mockGetTopUps).toHaveBeenCalledOnce();

        expect(
            screen.getByText(
                'Baki Credit mencukupi untuk mengakses tugasan.',
            ),
        ).toBeInTheDocument();
    });

    it('shows the insufficient Credit message when balance is not positive', async () => {
        mockGetBalance.mockResolvedValue({
            ...balance,
            balance: '0.00',
            can_access_tasks: false,
        });

        render(<CreditPage />);

        const balanceHeading = await screen.findByRole(
            'heading',
            { name: 'Baki Credit Semasa' },
        );

        const balanceCard = balanceHeading.closest('article');

        expect(balanceCard).not.toBeNull();

        expect(
            within(balanceCard as HTMLElement).getByText(/0\.00/),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                'Baki Credit tidak mencukupi. Tambah nilai untuk mengakses tugasan baharu dan menghantar Quotation.',
            ),
        ).toBeInTheDocument();
    });

    it('displays Top Up history and approval status', async () => {
        render(<CreditPage />);

        expect(
            await screen.findByText('Diluluskan'),
        ).toBeInTheDocument();

        expect(
            screen.queryByText('Menunggu Semakan'),
        ).not.toBeInTheDocument();

        expect(
            screen.getByText(
                (_, element) =>
                    element?.tagName === 'P'
                    && Boolean(
                        element.textContent?.includes('SR-TOPUP-001'),
                    ),
            ),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                (_, element) =>
                    element?.tagName === 'P'
                    && Boolean(
                        element.textContent?.includes('BANK-REF-001'),
                    ),
            ),
        ).toBeInTheDocument();
    });

    it('displays an empty state when there are no Top Up requests', async () => {
        mockGetTopUps.mockResolvedValue({
            items: [],
            pagination: {
                ...pagination,
                total: 0,
            },
        });

        render(<CreditPage />);

        expect(
            await screen.findByRole('heading', {
                name: 'Belum Ada Permohonan',
            }),
        ).toBeInTheDocument();
    });

    it('requires proof of payment before submitting a Top Up', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fireEvent.submit(
            screen.getByRole('button', {
                name: 'HANTAR PERMOHONAN TOP UP',
            }).closest('form')!,
        );

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('Sila pilih bukti pembayaran.');

        expect(mockSubmitTopUp).not.toHaveBeenCalled();
    });

    it('submits a valid Top Up request and refreshes Credit data', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fireEvent.change(
            screen.getByLabelText('Jumlah Top Up (RM)'),
            {
                target: {
                    value: '50.00',
                },
            },
        );

        fireEvent.change(
            screen.getByLabelText('Rujukan Pembayaran'),
            {
                target: {
                    value: 'BANK-NEW-001',
                },
            },
        );

        const proof = new File(
            ['payment proof'],
            'payment-proof.pdf',
            {
                type: 'application/pdf',
            },
        );

        fireEvent.change(
            screen.getByLabelText(/Bukti Pembayaran/),
            {
                target: {
                    files: [proof],
                },
            },
        );

        fireEvent.submit(
            screen.getByRole('button', {
                name: 'HANTAR PERMOHONAN TOP UP',
            }).closest('form')!,
        );

        await waitFor(() => {
            expect(mockSubmitTopUp).toHaveBeenCalledWith({
                amount: '50.00',
                payment_reference: 'BANK-NEW-001',
                proof,
            });
        });

        expect(
            await screen.findByRole('status'),
        ).toHaveTextContent(
            'Permohonan Top Up berjaya dihantar. Menunggu semakan Admin.',
        );

        expect(mockGetBalance).toHaveBeenCalledTimes(2);
        expect(mockGetTopUps).toHaveBeenCalledTimes(2);
    });

    it('shows an error when Credit data cannot be loaded', async () => {
        mockGetBalance.mockRejectedValue(
            new Error('Network error'),
        );

        render(<CreditPage />);

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Tidak berjaya mendapatkan maklumat Credit. Sila cuba semula.',
        );
    });

    it('shows the rejection reason in Top Up history', async () => {
        mockGetTopUps.mockResolvedValue({
            items: [{
                ...topUp,
                status: 'REJECTED',
                rejection_reason: 'Bukti pembayaran tidak sah.',
            }],
            pagination,
        });

        render(<CreditPage />);

        expect(
            await screen.findByText('Ditolak'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(
                'Sebab penolakan: Bukti pembayaran tidak sah.',
            ),
        ).toBeInTheDocument();
    });
});
