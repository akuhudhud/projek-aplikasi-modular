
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

vi.mock('../../../src/features/notifications/adminNotificationService', () => ({
  getAdminNotifications,
  markAdminNotificationAsRead,
  markAllAdminNotificationsAsRead,
}));

vi.mock('../../../src/features/notifications/AdminPushToggle', () => ({
  default: () => <div>Push Toggle Mock</div>,
}));

import AdminNotificationBell from '../../../src/features/notifications/AdminNotificationBell';

function createNotification(
  actionPath: string,
  readAt: string | null = null,
) {
  return {
    id: 'notification-001',
    type: 'App\\Notifications\\AdminOperationalNotification',
    notifiable_type: 'App\\Models\\Account',
    notifiable_id: 'account-001',
    data: {
      event: 'test.notification',
      category: 'TEST',
      title: 'Notifikasi ujian',
      message: 'Notifikasi ujian diterima.',
      severity: 'INFO' as const,
      action_path: actionPath,
    },
    read_at: readAt,
    created_at: '2026-11-29T10:00:00.000Z',
    updated_at: '2026-11-29T10:00:00.000Z',
  };
}

function mockNotifications(actionPath: string, readAt: string | null = null) {
  getAdminNotifications.mockResolvedValue({
    unread_count: readAt === null ? 1 : 0,
    notifications: [createNotification(actionPath, readAt)],
    pagination: {
      current_page: 1,
      last_page: 1,
      per_page: 20,
      total: 1,
    },
  });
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

  mockNotifications('/runner-applications');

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
  const navigationCases = [
    ['/runner-applications', 'runner-applications'],
    ['/identity-verifications', 'identity-verifications'],
    ['/custom-deliveries', 'custom-deliveries'],
  ];

  it.each(navigationCases)(
    'membuka halaman %s dengan laluan dalaman yang dibenarkan',
    async (actionPath, expectedPage) => {
      const navigationHandler = vi.fn();

      mockNotifications(actionPath);

      window.addEventListener(
        'admin:notification-navigate',
        navigationHandler,
      );

      render(<AdminNotificationBell />);

      openNotificationPanel();

      fireEvent.click(
        await screen.findByRole('button', {
          name: /Notifikasi ujian/,
        }),
      );

      await waitFor(() => {
        expect(markAdminNotificationAsRead).toHaveBeenCalledWith(
          'notification-001',
        );
      });

      await waitFor(() => {
        expect(navigationHandler).toHaveBeenCalledOnce();
      });

      const navigationEvent =
        navigationHandler.mock.calls[0][0] as CustomEvent;

      expect(navigationEvent.detail).toBe(expectedPage);

      window.removeEventListener(
        'admin:notification-navigate',
        navigationHandler,
      );
    },
  );

  it.each([
    'https://example.com/phishing',
    '//example.com/phishing',
    '/marketplace-requests',
    '/marketplace-tasks',
    '/marketplace-requests?redirect=https://example.com',
    '/marketplace-tasks#external',
    '/unknown-page',
  ])(
    'menolak laluan tidak dibenarkan: %s',
    async (actionPath) => {
      const navigationHandler = vi.fn();

      mockNotifications(actionPath);

      window.addEventListener(
        'admin:notification-navigate',
        navigationHandler,
      );

      render(<AdminNotificationBell />);

      openNotificationPanel();

      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Notifikasi ujian',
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
    },
  );

  it('tidak menghantar permintaan baca semula untuk notifikasi yang telah dibaca', async () => {
    const navigationHandler = vi.fn();

    mockNotifications(
      '/runner-applications',
      '2026-11-29T09:00:00.000Z',
    );

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    render(<AdminNotificationBell />);

    openNotificationPanel();

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Notifikasi ujian/,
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

    markAdminNotificationAsRead.mockRejectedValue(
      new Error('API unavailable'),
    );

    window.addEventListener(
      'admin:notification-navigate',
      navigationHandler,
    );

    render(<AdminNotificationBell />);

    openNotificationPanel();

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Notifikasi ujian/,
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
