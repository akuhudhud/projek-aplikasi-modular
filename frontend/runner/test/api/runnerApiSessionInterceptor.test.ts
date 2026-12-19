
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockIsAxiosError = vi.hoisted(() => vi.fn());

const mockApi = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    interceptors: {
        response: {
            use: vi.fn(),
        },
    },
}));

vi.mock('axios', () => ({
    default: {
        create: vi.fn(() => mockApi),
        isAxiosError: mockIsAxiosError,
    },
}));

import {
    RUNNER_SESSION_EXPIRED_EVENT,
} from '../../src/api/runnerApi';

function getResponseErrorHandler() {
    const handler = mockApi.interceptors.response.use.mock.calls[0]?.[1];

    if (typeof handler !== 'function') {
        throw new Error('Response interceptor tidak didaftarkan.');
    }

    return handler as (error: unknown) => Promise<never>;
}

describe('runnerApi session interceptor', () => {
    beforeEach(() => {
        mockIsAxiosError.mockReset();
        mockIsAxiosError.mockReturnValue(true);
    });

    it.each([
        ['/web/auth/me', 'authenticated account endpoint'],
        ['/web/auth/logout', 'logout endpoint'],
        ['/web/auth/me/?include=profile', 'endpoint with query and trailing slash'],
    ])('dispatches session-expired event for %s', async (url) => {
        const error = {
            response: { status: 401 },
            config: { url },
        };

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseErrorHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: RUNNER_SESSION_EXPIRED_EVENT,
                }),
            );
        } finally {
            dispatchSpy.mockRestore();
        }
    });

    it('does not dispatch event when request URL is missing', async () => {
        const error = {
            response: { status: 401 },
            config: {},
        };

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseErrorHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).not.toHaveBeenCalled();
        } finally {
            dispatchSpy.mockRestore();
        }
    });

    it('does not dispatch event for an unrelated endpoint', async () => {
        const error = {
            response: { status: 401 },
            config: {
                url: '/web/auth/login',
            },
        };

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseErrorHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).not.toHaveBeenCalled();
        } finally {
            dispatchSpy.mockRestore();
        }
    });

    it('does not dispatch event for non-Axios errors', async () => {
        const error = new Error('Unexpected error');

        mockIsAxiosError.mockReturnValue(false);

        const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

        try {
            await expect(
                getResponseErrorHandler()(error),
            ).rejects.toBe(error);

            expect(dispatchSpy).not.toHaveBeenCalled();
        } finally {
            dispatchSpy.mockRestore();
        }
    });
});
