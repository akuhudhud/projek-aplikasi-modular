
/** @vitest-environment jsdom */

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

vi.mock('../../../src/features/notifications/adminPushService', () => ({
  disableAdminPush,
  enableAdminPush,
  getAdminPushStatus,
  isAdminPushSubscribed,
}));

import AdminPushToggle from '../../../src/features/notifications/AdminPushToggle';

describe('AdminPushToggle', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'granted',
      subscribed: false,
    });

    isAdminPushSubscribed.mockResolvedValue(false);

    enableAdminPush.mockResolvedValue({
      success: true,
      message: 'Subscription saved.',
    });

    disableAdminPush.mockResolvedValue({
      success: true,
      message: 'Subscription deleted.',
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('memaparkan status browser tidak disokong', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: false,
      permission: 'unsupported',
      subscribed: false,
    });

    render(<AdminPushToggle />);

    expect(
      await screen.findByText(
        'Browser atau peranti ini tidak menyokong Web Push.',
      ),
    ).toBeTruthy();

    expect(
      screen.queryByRole('button', { name: 'Aktifkan Notifikasi' }),
    ).toBeNull();
  });

  it('memaparkan status tidak aktif apabila tiada subscription', async () => {
    render(<AdminPushToggle />);

    expect(await screen.findByText('TIDAK AKTIF')).toBeTruthy();

    expect(
      screen.getByRole('button', { name: 'Aktifkan Notifikasi' }),
    ).toBeTruthy();
  });

  it('memaparkan status aktif apabila subscription wujud', async () => {
    isAdminPushSubscribed.mockResolvedValue(true);

    render(<AdminPushToggle />);

    expect(await screen.findByText('AKTIF')).toBeTruthy();

    expect(
      screen.getByRole('button', { name: 'Nyahaktifkan Notifikasi' }),
    ).toBeTruthy();
  });

  it('mengaktifkan Push apabila butang ditekan', async () => {
    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Aktifkan Notifikasi',
      }),
    );

    await waitFor(() => {
      expect(enableAdminPush).toHaveBeenCalledOnce();
    });
  });

  it('menyegarkan status selepas Push berjaya diaktifkan', async () => {
    isAdminPushSubscribed
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Aktifkan Notifikasi',
      }),
    );

    expect(await screen.findByText('AKTIF')).toBeTruthy();

    expect(enableAdminPush).toHaveBeenCalledOnce();
    expect(isAdminPushSubscribed).toHaveBeenCalledTimes(2);
  });

  it('memaparkan ralat apabila pengaktifan gagal', async () => {
    enableAdminPush.mockRejectedValue(
      new Error('Kebenaran notifikasi telah disekat.'),
    );

    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Aktifkan Notifikasi',
      }),
    );

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(
      'Kebenaran notifikasi telah disekat.',
    );
  });

  it('menyahaktifkan Push apabila subscription aktif', async () => {
    isAdminPushSubscribed.mockResolvedValue(true);

    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Nyahaktifkan Notifikasi',
      }),
    );

    await waitFor(() => {
      expect(disableAdminPush).toHaveBeenCalledOnce();
    });
  });

  it('memaparkan ralat apabila penyahaktifan gagal', async () => {
    isAdminPushSubscribed.mockResolvedValue(true);

    disableAdminPush.mockRejectedValue(
      new Error('Backend gagal memadam Push Subscription.'),
    );

    render(<AdminPushToggle />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Nyahaktifkan Notifikasi',
      }),
    );

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(
      'Backend gagal memadam Push Subscription.',
    );
  });

  it('menyahaktifkan butang apabila permission disekat', async () => {
    getAdminPushStatus.mockReturnValue({
      supported: true,
      permission: 'denied',
      subscribed: false,
    });

    render(<AdminPushToggle />);

    const button = await screen.findByRole('button', {
      name: 'Aktifkan Notifikasi',
    });

    expect((button as HTMLButtonElement).disabled).toBe(true);

    expect(
      screen.getByText(
        'Kebenaran notifikasi telah disekat. Tukar tetapan kebenaran melalui tetapan browser untuk mengaktifkannya semula.',
      ),
    ).toBeTruthy();
  });
});
