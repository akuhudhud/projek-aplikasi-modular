/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

const {
  getAdminNotifications,
  markAdminNotificationAsRead,
  markAllAdminNotificationsAsRead,
} = vi.hoisted(() => ({
  getAdminNotifications: vi.fn(),
  markAdminNotificationAsRead: vi.fn(),
  markAllAdminNotificationsAsRead: vi.fn(),
}));

vi.mock('../src/features/notifications/adminNotificationService', () => ({
  getAdminNotifications,
  markAdminNotificationAsRead,
  markAllAdminNotificationsAsRead,
}));

vi.mock('../src/features/notifications/AdminPushToggle', () => ({
  default: () => <div>Push Toggle Mock</div>,
}));

import AdminNotificationBell from '../src/features/notifications/AdminNotificationBell';

function createNotification(actionPath: string, readAt: string | null = null) {
  return {
    id: 'notification-001',
    type: 'App\\Notifications\\AdminOperationalNotification',
    notifiable_type: 'App\\Models\\Account',
    notifiable_id: 'account-001',
    data: {
      event: 'test.notification',
      category: 'RUNNER_APPLICATION',
      title: 'Permohonan Runner baharu',
      message: 'Permohonan baharu diterima.',
      severity: 'INFO' as const,
      action_path: actionPath,
    },
    read_at: readAt,
    created_at: '2026-11-29T10:00:00.000Z',
    updated_at: '2026-11-29T10:00:00.000Z',
  };
}

function openNotificationPanel() {
  fireEvent.click(
    screen.getByRole('button', {
      name: /Notifikasi/,
    }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();

  getAdminNotifications.mockResolvedValue({
    unread_count: 1,
    notifications: [
      createNotification('/runner-applications'),
    ],
    pagination: {
      current_page: 1,
      last_page: 1,
      per_page: 20,
      total: 1,
    },
  });

  markAdminNotificationAsRead.mockResolvedValue({
    unread_count: 0,
  });

  markAllAdminNotificationsAsRead.mockResolvedValue({
    unread_count: 0,
  });
});

afterEach(() => {
  cleanup();
});

describe('AdminNotificationBell navigation', () => {
  it('menandakan notifikasi dibaca dan membuka halaman Runner', async () => {
    const navigationHandler = vi.fn();

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    render(<AdminNotificationBell />);

    openNotificationPanel();

    const notification = await screen.findByRole('button', {
      name: /Permohonan Runner baharu/,
    });

    fireEvent.click(notification);

    await waitFor(() => {
      expect(markAdminNotificationAsRead).toHaveBeenCalledWith(
        'notification-001',
      );
    });

    await waitFor(() => {
      expect(navigationHandler).toHaveBeenCalledOnce();
    });

    const navigationEvent = navigationHandler.mock.calls[0][0] as CustomEvent;

    expect(navigationEvent.detail).toBe('runner-applications');

    window.removeEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );
  });

  it('membuka halaman Pengesahan Identiti', async () => {
    const navigationHandler = vi.fn();

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    getAdminNotifications.mockResolvedValue({
      unread_count: 1,
      notifications: [
        createNotification('/identity-verifications'),
      ],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 20,
        total: 1,
      },
    });

    render(<AdminNotificationBell />);

    openNotificationPanel();

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Permohonan Runner baharu/,
      }),
    );

    await waitFor(() => {
      expect(navigationHandler).toHaveBeenCalledOnce();
    });

    const navigationEvent = navigationHandler.mock.calls[0][0] as CustomEvent;

    expect(navigationEvent.detail).toBe('identity-verifications');

    window.removeEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );
  });

  it('menolak laluan luar dan tidak melakukan navigasi', async () => {
    const navigationHandler = vi.fn();

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    getAdminNotifications.mockResolvedValue({
      unread_count: 1,
      notifications: [
        createNotification('https://example.com/phishing'),
      ],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 20,
        total: 1,
      },
    });

    render(<AdminNotificationBell />);

    openNotificationPanel();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Permohonan Runner baharu',
      }),
    );

    await waitFor(() => {
      expect(markAdminNotificationAsRead).toHaveBeenCalledWith(
        'notification-001',
      );
    });

    expect(navigationHandler).not.toHaveBeenCalled();

    window.removeEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );
  });

  it('tidak mengarahkan Marketplace Request ke halaman lain', async () => {
    const navigationHandler = vi.fn();

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    getAdminNotifications.mockResolvedValue({
      unread_count: 1,
      notifications: [
        createNotification('/marketplace-requests'),
      ],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 20,
        total: 1,
      },
    });

    render(<AdminNotificationBell />);

    openNotificationPanel();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Permohonan Runner baharu',
      }),
    );

    await waitFor(() => {
      expect(markAdminNotificationAsRead).toHaveBeenCalledWith(
        'notification-001',
      );
    });

    expect(navigationHandler).not.toHaveBeenCalled();

    expect(
      screen.getByRole('dialog', {
        name: 'Pusat notifikasi Admin',
      }),
    ).toBeTruthy();

    window.removeEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );
  });

  it('tidak menghantar permintaan baca semula untuk notifikasi yang telah dibaca', async () => {
    const navigationHandler = vi.fn();

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    getAdminNotifications.mockResolvedValue({
      unread_count: 0,
      notifications: [
        createNotification(
          '/runner-applications',
          '2026-11-29T09:00:00.000Z',
        ),
      ],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 20,
        total: 1,
      },
    });

    render(<AdminNotificationBell />);

    openNotificationPanel();

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Permohonan Runner baharu/,
      }),
    );

    await waitFor(() => {
      expect(navigationHandler).toHaveBeenCalledOnce();
    });

    expect(markAdminNotificationAsRead).not.toHaveBeenCalled();

    window.removeEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );
  });

  it('tidak membuka halaman jika API gagal menandakan notifikasi dibaca', async () => {
    const navigationHandler = vi.fn();

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    markAdminNotificationAsRead.mockRejectedValue(
      new Error('API unavailable'),
    );

    render(<AdminNotificationBell />);

    openNotificationPanel();

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Permohonan Runner baharu/,
      }),
    );

    expect(await screen.findByRole('alert')).toBeTruthy();

    expect(navigationHandler).not.toHaveBeenCalled();

    window.removeEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );
  });
});
