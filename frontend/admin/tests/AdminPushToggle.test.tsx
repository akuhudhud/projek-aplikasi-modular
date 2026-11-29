
/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

const {
  disableAdminPush,
  enableAdminPush,
  getAdminPushStatus,
  isAdminPushSubscribed,
} = vi.hoisted(() => ({
  disableAdminPush: vi.fn(),
  enableAdminPush: vi.fn(),
  getAdminPushStatus: vi.fn(),
  isAdminPushSubscribed: vi.fn(),
}));

vi.mock('../src/features/notifications/adminPushService', () => ({
  disableAdminPush,
  enableAdminPush,
  getAdminPushStatus,
  isAdminPushSubscribed,
}));

import AdminPushToggle from '../src/features/notifications/AdminPushToggle';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AdminPushToggle', () => {
  it('memaparkan status tidak disokong apabila browser tiada Web Push', () => {
    getAdminPushStatus.mockReturnValue({
      supported: false,
      permission: 'unsupported',
      subscribed: false,
    });

    render(<AdminPushToggle />);

    expect(
      screen.getByText('Browser atau peranti ini tidak menyokong Web Push.'),
    ).toBeTruthy();

    expect(
      screen.queryByRole('button', { name: 'Aktifkan Notifikasi' }),
    ).toBeNull();

    expect(isAdminPushSubscribed).not.toHaveBeenCalled();
  });

  it('memaparkan status aktif apabila subscription tersedia', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'granted',
      subscribed: false,
    });

    isAdminPushSubscribed.mockResolvedValue(true);

    render(<AdminPushToggle />);

    expect(await screen.findByText('AKTIF')).toBeTruthy();

    expect(
      screen.getByRole('button', { name: 'Nyahaktifkan Notifikasi' }),
    ).toBeTruthy();
  });

  it('memaparkan status tidak aktif apabila tiada subscription', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'default',
      subscribed: false,
    });

    isAdminPushSubscribed.mockResolvedValue(false);

    render(<AdminPushToggle />);

    expect(await screen.findByText('TIDAK AKTIF')).toBeTruthy();

    expect(
      screen.getByText('Kebenaran: Belum diberi kebenaran'),
    ).toBeTruthy();
  });

  it('menyekat tindakan aktif apabila permission ditolak browser', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'denied',
      subscribed: false,
    });

    isAdminPushSubscribed.mockResolvedValue(false);

    render(<AdminPushToggle />);

    const button = await screen.findByRole('button', {
      name: 'Aktifkan Notifikasi',
    });

    await waitFor(() => {
      expect(button.disabled).toBe(true);
    });

    expect(
      screen.getByText(
        'Kebenaran notifikasi telah disekat. Tukar tetapan kebenaran melalui tetapan browser untuk mengaktifkannya semula.',
      ),
    ).toBeTruthy();
  });

  it('memanggil fungsi pengaktifan apabila butang ditekan', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'default',
      subscribed: false,
    });

    isAdminPushSubscribed
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    enableAdminPush.mockResolvedValue({
      success: true,
      message: 'Subscription saved.',
    });

    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Aktifkan Notifikasi',
      }),
    );

    await waitFor(() => {
      expect(enableAdminPush).toHaveBeenCalledOnce();
    });

    expect(await screen.findByText('AKTIF')).toBeTruthy();
  });

  it('memanggil fungsi nyahaktif apabila butang ditekan', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'granted',
      subscribed: false,
    });

    isAdminPushSubscribed
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);

    disableAdminPush.mockResolvedValue({
      success: true,
      message: 'Subscription deleted.',
    });

    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Nyahaktifkan Notifikasi',
      }),
    );

    await waitFor(() => {
      expect(disableAdminPush).toHaveBeenCalledOnce();
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: 'Aktifkan Notifikasi',
        }),
      ).toBeTruthy();
    });

    expect(screen.getByText('TIDAK AKTIF')).toBeTruthy();
  });

  it('memaparkan ralat apabila pengaktifan gagal', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'default',
      subscribed: false,
    });

    isAdminPushSubscribed.mockResolvedValue(false);

    enableAdminPush.mockRejectedValue(
      new Error('VAPID Public Key tidak tersedia.'),
    );

    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Aktifkan Notifikasi',
      }),
    );

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(
      'VAPID Public Key tidak tersedia.',
    );
  });

  it('memaparkan ralat apabila semakan subscription gagal', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'granted',
      subscribed: false,
    });

    isAdminPushSubscribed.mockRejectedValue(
      new Error('Subscription check failed.'),
    );

    render(<AdminPushToggle />);

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(
      'Tidak berjaya menyemak status notifikasi.',
    );
  });
});
