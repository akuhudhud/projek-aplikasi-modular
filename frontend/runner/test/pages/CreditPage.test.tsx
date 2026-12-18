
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

function createProof(
    type = 'application/pdf',
    size = 1024,
): File {
    return new File(
        [new Uint8Array(size)],
        'payment-proof.pdf',
        { type },
    );
}

function fillTopUpForm(options?: {
    amount?: string;
    paymentReference?: string;
    proof?: File | null;
}) {
    const {
        amount = '50.00',
        paymentReference = 'BANK-NEW-001',
        proof = createProof(),
    } = options ?? {};

    fireEvent.change(
        screen.getByLabelText('Jumlah Top Up (RM)'),
        {
            target: { value: amount },
        },
    );

    fireEvent.change(
        screen.getByLabelText('Rujukan Pembayaran'),
        {
            target: { value: paymentReference },
        },
    );

    if (proof) {
        fireEvent.change(
            screen.getByLabelText(/Bukti Pembayaran/),
            {
                target: { files: [proof] },
            },
        );
    }
}

function submitForm() {
    const button = screen.getByRole('button', {
        name: /HANTAR PERMOHONAN TOP UP|SEDANG MENGHANTAR/,
    });

    fireEvent.submit(button.closest('form')!);
}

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

        const heading = await screen.findByRole(
            'heading',
            { name: 'Baki Credit Semasa' },
        );

        const card = heading.closest('article');

        expect(card).not.toBeNull();

        expect(
            within(card as HTMLElement).getByText(/0\.00/),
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

        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('Sila pilih bukti pembayaran.');

        expect(mockSubmitTopUp).not.toHaveBeenCalled();
    });

    it('rejects a zero Top Up amount', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm({ amount: '0' });
        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('Jumlah Top Up tidak sah.');

        expect(mockSubmitTopUp).not.toHaveBeenCalled();
    });

    it('rejects a negative Top Up amount', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm({ amount: '-10.00' });
        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('Jumlah Top Up tidak sah.');

        expect(mockSubmitTopUp).not.toHaveBeenCalled();
    });

    it('rejects an amount with more than two decimal places', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm({ amount: '10.999' });
        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('Jumlah Top Up tidak sah.');

        expect(mockSubmitTopUp).not.toHaveBeenCalled();
    });

    it('rejects unsupported proof file types', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm({
            proof: createProof('text/plain'),
        });

        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Bukti pembayaran mestilah JPG, PNG atau PDF.',
        );

        expect(mockSubmitTopUp).not.toHaveBeenCalled();
    });

    it('rejects proof files larger than 5MB', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm({
            proof: createProof(
                'application/pdf',
                5 * 1024 * 1024 + 1,
            ),
        });

        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Saiz bukti pembayaran tidak boleh melebihi 5MB.',
        );

        expect(mockSubmitTopUp).not.toHaveBeenCalled();
    });

    it('accepts a valid JPG proof file', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        const proof = createProof('image/jpeg');

        fillTopUpForm({ proof });
        submitForm();

        await waitFor(() => {
            expect(mockSubmitTopUp).toHaveBeenCalledWith({
                amount: '50.00',
                payment_reference: 'BANK-NEW-001',
                proof,
            });
        });
    });

    it('accepts a valid PNG proof file', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        const proof = createProof('image/png');

        fillTopUpForm({ proof });
        submitForm();

        await waitFor(() => {
            expect(mockSubmitTopUp).toHaveBeenCalledWith({
                amount: '50.00',
                payment_reference: 'BANK-NEW-001',
                proof,
            });
        });
    });

    it('submits a valid Top Up request and refreshes Credit data', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        const proof = createProof();

        fillTopUpForm({ proof });
        submitForm();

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

    it('trims whitespace from the payment reference', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        const proof = createProof();

        fillTopUpForm({
            paymentReference: '  BANK-REF-TRIM  ',
            proof,
        });

        submitForm();

        await waitFor(() => {
            expect(mockSubmitTopUp).toHaveBeenCalledWith({
                amount: '50.00',
                payment_reference: 'BANK-REF-TRIM',
                proof,
            });
        });
    });

    it('shows the API error message when Top Up submission fails', async () => {
        mockSubmitTopUp.mockRejectedValue({
            response: {
                data: {
                    message: 'Bukti pembayaran tidak sah.',
                },
            },
        });

        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm();
        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent('Bukti pembayaran tidak sah.');
    });

    it('shows a fallback error when Top Up submission fails without an API message', async () => {
        mockSubmitTopUp.mockRejectedValue(
            new Error('Network error'),
        );

        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm();
        submitForm();

        expect(
            await screen.findByRole('alert'),
        ).toHaveTextContent(
            'Permohonan Top Up gagal dihantar.',
        );
    });

    it('disables the submit button while submitting', async () => {
        let resolveSubmission!: (value: unknown) => void;

        mockSubmitTopUp.mockReturnValue(
            new Promise((resolve) => {
                resolveSubmission = resolve;
            }),
        );

        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fillTopUpForm();
        submitForm();

        const submitButton = await screen.findByRole('button', {
            name: 'SEDANG MENGHANTAR...',
        });

        expect(submitButton).toBeDisabled();

        resolveSubmission(topUp);

        await screen.findByRole('status');
    });

    it('refreshes Credit data when refresh button is clicked', async () => {
        render(<CreditPage />);

        await screen.findByText(/75\.50/);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'SEGARKAN',
            }),
        );

        await waitFor(() => {
            expect(mockGetBalance).toHaveBeenCalledTimes(2);
            expect(mockGetTopUps).toHaveBeenCalledTimes(2);
        });
    });

    it('disables refresh button while loading', () => {
        mockGetBalance.mockReturnValue(
            new Promise(() => {}),
        );

        mockGetTopUps.mockReturnValue(
            new Promise(() => {}),
        );

        render(<CreditPage />);

        expect(
            screen.getByRole('button', {
                name: 'MEMUAT...',
            }),
        ).toBeDisabled();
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
