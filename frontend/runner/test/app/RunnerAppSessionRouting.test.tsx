
import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import RunnerApp from '../../src/app/RunnerApp';
import type { RunnerAccount } from '../../src/api';
import { useRunnerSession } from '../../src/features/auth/useRunnerSession';

vi.mock('../../src/features/auth/useRunnerSession', () => ({
    useRunnerSession: vi.fn(),
}));

vi.mock('../../src/features/auth/RunnerAuthPage', () => ({
    default: ({ onAuthenticated }: {
        onAuthenticated: (account: RunnerAccount) => void;
    }) => (
        <div data-testid="runner-auth-page">
            <button
                type="button"
                onClick={() => onAuthenticated(mockAccount)}
            >
                AUTHENTICATE
            </button>
        </div>
    ),
}));

vi.mock('../../src/features/auth/RunnerAccessPage', () => ({
    default: ({
        account,
        reason,
    }: {
        account: RunnerAccount;
        reason: string;
    }) => (
        <div data-testid="runner-access-page">
            <span>{account.profile_name}</span>
            <span data-testid="access-reason">{reason}</span>
        </div>
    ),
}));

vi.mock('../../src/app/RunnerWorkspace', () => ({
    default: () => (
        <div data-testid="runner-workspace">
            Runner Workspace
        </div>
    ),
}));

const mockAccount: RunnerAccount = {
    id: 1,
    profile_name: 'Runner Test',
    phone: '0123456789',
    email: 'runner@example.com',
    profile_picture: null,
    role: 'USER',
    status: 'ACTIVE',
    runner_status: 'APPROVED',
    identity_verification_status: 'VERIFIED',
};

function createSession(
    overrides: Partial<ReturnType<typeof useRunnerSession>> = {},
): ReturnType<typeof useRunnerSession> {
    return {
        account: mockAccount,
        checkingSession: false,
        restoreSessionError: '',
        logoutLoading: false,
        logoutError: '',
        retrySession: vi.fn(),
        setAccount: vi.fn(),
        logout: vi.fn().mockResolvedValue(true),
        clearLogoutError: vi.fn(),
        ...overrides,
    };
}

describe('RunnerApp session routing', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(useRunnerSession).mockReturnValue(createSession());
    });

    it('shows loading screen while checking session', () => {
        vi.mocked(useRunnerSession).mockReturnValue(
            createSession({
                account: null,
                checkingSession: true,
            }),
        );

        render(<RunnerApp />);

        expect(
            screen.getByRole('status'),
        ).toHaveTextContent('Memeriksa sesi akaun...');

        expect(
            screen.queryByTestId('runner-auth-page'),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByTestId('runner-workspace'),
        ).not.toBeInTheDocument();
    });

    it('shows connection error when session restoration fails', () => {
        const retrySession = vi.fn();

        vi.mocked(useRunnerSession).mockReturnValue(
            createSession({
                account: null,
                restoreSessionError: 'Sambungan server gagal.',
                retrySession,
            }),
        );

        render(<RunnerApp />);

        expect(
            screen.getByRole('heading', {
                name: 'MASALAH SAMBUNGAN',
            }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent('Sambungan server gagal.');

        fireEvent.click(
            screen.getByRole('button', {
                name: 'CUBA SEMULA',
            }),
        );

        expect(retrySession).toHaveBeenCalledTimes(1);
    });

    it('shows authentication page when no account session exists', () => {
        vi.mocked(useRunnerSession).mockReturnValue(
            createSession({
                account: null,
            }),
        );

        render(<RunnerApp />);

        expect(
            screen.getByTestId('runner-auth-page'),
        ).toBeInTheDocument();

        expect(
            screen.queryByTestId('runner-workspace'),
        ).not.toBeInTheDocument();
    });

    it('passes authenticated account to session setter', () => {
        const setAccount = vi.fn();

        vi.mocked(useRunnerSession).mockReturnValue(
            createSession({
                account: null,
                setAccount,
            }),
        );

        render(<RunnerApp />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'AUTHENTICATE',
            }),
        );

        expect(setAccount).toHaveBeenCalledWith(mockAccount);
    });

    it('blocks inactive account before checking runner approval', () => {
        vi.mocked(useRunnerSession).mockReturnValue(
            createSession({
                account: {
                    ...mockAccount,
                    status: 'SUSPENDED',
                    runner_status: 'APPROVED',
                },
            }),
        );

        render(<RunnerApp />);

        expect(
            screen.getByTestId('access-reason'),
        ).toHaveTextContent('ACCOUNT_INACTIVE');

        expect(
            screen.queryByTestId('runner-workspace'),
        ).not.toBeInTheDocument();
    });

    it.each([
        ['PENDING', 'RUNNER_PENDING'],
        ['REJECTED', 'RUNNER_REJECTED'],
        ['SUSPENDED', 'RUNNER_SUSPENDED'],
        ['NOT_REGISTERED', 'RUNNER_NOT_REGISTERED'],
    ] as const)(
        'blocks runner status %s with reason %s',
        (runnerStatus, expectedReason) => {
            vi.mocked(useRunnerSession).mockReturnValue(
                createSession({
                    account: {
                        ...mockAccount,
                        runner_status: runnerStatus,
                    },
                }),
            );

            render(<RunnerApp />);

            expect(
                screen.getByTestId('runner-access-page'),
            ).toBeInTheDocument();

            expect(
                screen.getByTestId('access-reason'),
            ).toHaveTextContent(expectedReason);

            expect(
                screen.queryByTestId('runner-workspace'),
            ).not.toBeInTheDocument();
        },
    );

    it('allows active approved Runner to access workspace', () => {
        vi.mocked(useRunnerSession).mockReturnValue(
            createSession({
                account: {
                    ...mockAccount,
                    status: 'ACTIVE',
                    runner_status: 'APPROVED',
                },
            }),
        );

        render(<RunnerApp />);

        expect(
            screen.getByTestId('runner-workspace'),
        ).toBeInTheDocument();

        expect(
            screen.queryByTestId('runner-access-page'),
        ).not.toBeInTheDocument();
    });
});
