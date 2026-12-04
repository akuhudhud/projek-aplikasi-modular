
 // @vitest-environment jsdom

import {
    afterEach,
    beforeEach,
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
} from '@testing-library/react';

const { meMock, loginMock } = vi.hoisted(() => ({
    meMock: vi.fn(),
    loginMock: vi.fn(),
}));

vi.mock('axios', () => ({
    default: {
        isAxiosError: vi.fn(() => false),
    },
}));

vi.mock('../src/api', () => ({
    CUSTOMER_SESSION_EXPIRED_EVENT: 'customer-session-expired',
    customerApi: {
        me: meMock,
        login: loginMock,
        logout: vi.fn(),
    },
}));

vi.mock('../src/app/CustomerWorkspace', () => ({
    default: ({
        account,
    }: {
        account: { profile_name: string };
    }) => (
        <main>
            Workspace: {account.profile_name}
        </main>
    ),
}));

import CustomerApp from '../src/app/CustomerApp';

const account = {
    id: 'customer-test-id',
    profile_name: 'Customer Test',
    phone: '0123456789',
    email: 'customer@example.com',
    profile_picture: null,
    role: 'USER',
    status: 'ACTIVE',
};

describe('Customer app session', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        cleanup();
    });

    it('shows the session checking state', () => {
        meMock.mockReturnValue(new Promise(() => undefined));

        render(<CustomerApp />);

        expect(
            screen.getByText('Memeriksa sesi...'),
        ).toBeTruthy();
    });

    it('restores an existing customer session', async () => {
        meMock.mockResolvedValue(account);

        render(<CustomerApp />);

        expect(
            await screen.findByText('Workspace: Customer Test'),
        ).toBeTruthy();

        expect(meMock).toHaveBeenCalledTimes(1);
    });

    it('allows a customer without an active session to log in', async () => {
        meMock.mockRejectedValue(
            new Error('No active session'),
        );

        loginMock.mockResolvedValue(account);

        render(<CustomerApp />);

        await screen.findByRole('heading', {
            name: 'Log Masuk Pelanggan',
        });

        fireEvent.change(
            screen.getByLabelText('Nombor Telefon atau E-mel'),
            {
                target: { value: '0123456789' },
            },
        );

        fireEvent.change(
            screen.getByLabelText('Kata Laluan'),
            {
                target: { value: 'TestPassword123' },
            },
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Log Masuk',
            }),
        );

        expect(
            await screen.findByText('Workspace: Customer Test'),
        ).toBeTruthy();

        expect(loginMock).toHaveBeenCalledWith({
            phone: '0123456789',
            password: 'TestPassword123',
        });
    });
});
