
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import PwaInstallPrompt from '../../src/app/PwaInstallPrompt';

function setUserAgent(userAgent: string) {
    Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        value: userAgent,
    });
}

function createInstallEvent() {
    let promptCalled = false;

    const event = new Event('beforeinstallprompt', {
        cancelable: true,
    }) as Event & {
        prompt: () => Promise<void>;
        userChoice: Promise<{
            outcome: 'accepted' | 'dismissed';
            platform: string;
        }>;
    };

    event.prompt = vi.fn(async () => {
        promptCalled = true;
    });

    event.userChoice = Promise.resolve({
        outcome: 'accepted',
        platform: 'web',
    });

    return {
        event,
        getPromptCalled: () => promptCalled,
    };
}

describe('PwaInstallPrompt behavior', () => {
    let matchMediaMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        setUserAgent('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36');

        matchMediaMock = vi.fn().mockImplementation((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }));

        Object.defineProperty(window, 'matchMedia', {
            configurable: true,
            value: matchMediaMock,
        });

        Object.defineProperty(navigator, 'maxTouchPoints', {
            configurable: true,
            value: 0,
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('memaparkan panel pemasangan SUPER RUNNER', async () => {
        render(<PwaInstallPrompt />);

        expect(
            screen.getByLabelText('Pemasangan Super Runner'),
        ).toBeInTheDocument();

        expect(
            screen.getByText('SUPER RUNNER'),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Pasang aplikasi pada Android'),
        ).toBeInTheDocument();
    });

    it('memaparkan panduan Android apabila butang panduan ditekan', async () => {
        render(<PwaInstallPrompt />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'PANDUAN PEMASANGAN',
            }),
        );

        expect(
            screen.getByText('Cara memasang SUPER RUNNER'),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/menu tiga titik pada Chrome/),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/Install app atau Pasang aplikasi/),
        ).toBeInTheDocument();
    });

    it('memaparkan panduan iOS untuk iPhone', async () => {
        setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1');

        render(<PwaInstallPrompt />);

        await waitFor(() => {
            expect(
                screen.getByText('Pasang aplikasi pada iPhone / iOS'),
            ).toBeInTheDocument();
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'PANDUAN PEMASANGAN',
            }),
        );

        expect(
            screen.getByText(/Buka SUPER RUNNER menggunakan Safari/),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/Add to Home Screen/),
        ).toBeInTheDocument();
    });

    it('memaparkan panduan HarmonyOS untuk peranti Huawei', async () => {
        setUserAgent('Mozilla/5.0 (Linux; Android 12; HarmonyOS HuaweiBrowser)');

        render(<PwaInstallPrompt />);

        await waitFor(() => {
            expect(
                screen.getByText('Pasang aplikasi pada Huawei HarmonyOS'),
            ).toBeInTheDocument();
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'PANDUAN PEMASANGAN',
            }),
        );

        expect(
            screen.getByText(/pelayar Huawei/),
        ).toBeInTheDocument();
    });

    it('memaparkan panduan umum untuk platform lain', async () => {
        setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');

        render(<PwaInstallPrompt />);

        await waitFor(() => {
            expect(
                screen.getByText('Pasang aplikasi pada peranti anda'),
            ).toBeInTheDocument();
        });

        fireEvent.click(
            screen.getByRole('button', {
                name: 'PANDUAN PEMASANGAN',
            }),
        );

        expect(
            screen.getByText(/Install App atau Add to Home Screen/),
        ).toBeInTheDocument();
    });

    it('memaparkan butang PASANG APLIKASI apabila browser menyediakan install prompt', async () => {
        render(<PwaInstallPrompt />);

        const install = createInstallEvent();

        act(() => {
            window.dispatchEvent(install.event);
        });

        expect(
            await screen.findByRole('button', {
                name: 'PASANG APLIKASI',
            }),
        ).toBeInTheDocument();
    });

    it('memanggil browser install prompt apabila butang pemasangan ditekan', async () => {
        render(<PwaInstallPrompt />);

        const install = createInstallEvent();

        act(() => {
            window.dispatchEvent(install.event);
        });

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'PASANG APLIKASI',
            }),
        );

        await waitFor(() => {
            expect(install.event.prompt).toHaveBeenCalledTimes(1);
        });

        expect(install.getPromptCalled()).toBe(true);
    });

    it('memaparkan panduan apabila pemasangan ditolak pengguna', async () => {
        render(<PwaInstallPrompt />);

        const install = createInstallEvent();

        install.event.userChoice = Promise.resolve({
            outcome: 'dismissed',
            platform: 'web',
        });

        act(() => {
            window.dispatchEvent(install.event);
        });

        fireEvent.click(
            await screen.findByRole('button', {
                name: 'PASANG APLIKASI',
            }),
        );

        expect(
            await screen.findByText('Cara memasang SUPER RUNNER'),
        ).toBeInTheDocument();
    });

    it('menyembunyikan panel selepas event appinstalled', async () => {
        render(<PwaInstallPrompt />);

        expect(
            screen.getByLabelText('Pemasangan Super Runner'),
        ).toBeInTheDocument();

        act(() => {
            window.dispatchEvent(new Event('appinstalled'));
        });

        await waitFor(() => {
            expect(
                screen.queryByLabelText('Pemasangan Super Runner'),
            ).not.toBeInTheDocument();
        });
    });

    it('menyembunyikan panel jika aplikasi sudah dalam standalone mode', async () => {
        matchMediaMock.mockImplementation((query: string) => ({
            matches: query === '(display-mode: standalone)',
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }));

        render(<PwaInstallPrompt />);

        await waitFor(() => {
            expect(
                screen.queryByLabelText('Pemasangan Super Runner'),
            ).not.toBeInTheDocument();
        });
    });

    it('menutup panduan apabila butang tutup ditekan', () => {
        render(<PwaInstallPrompt />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'PANDUAN PEMASANGAN',
            }),
        );

        expect(
            screen.getByText('Cara memasang SUPER RUNNER'),
        ).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'TUTUP PANDUAN',
            }),
        );

        expect(
            screen.queryByText('Cara memasang SUPER RUNNER'),
        ).not.toBeInTheDocument();
    });
});
