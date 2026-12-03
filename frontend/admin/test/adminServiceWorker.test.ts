
// @vitest-environment node

import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const workerSource = readFileSync(
  new URL('../public/sw.js', import.meta.url),
  'utf8',
);

type WorkerHarness = {
  handlers: Record<string, (event: any) => void>;
  showNotification: ReturnType<typeof vi.fn>;
  openWindow: ReturnType<typeof vi.fn>;
  focus: ReturnType<typeof vi.fn>;
  navigate: ReturnType<typeof vi.fn>;
};

function createWorkerHarness(existingClients: unknown[] = []): WorkerHarness {
  const handlers: Record<string, (event: any) => void> = {};

  const showNotification = vi.fn().mockResolvedValue(undefined);
  const openWindow = vi.fn().mockResolvedValue(undefined);
  const focus = vi.fn().mockResolvedValue(undefined);
  const navigate = vi.fn().mockResolvedValue(undefined);

  const self = {
    location: {
      origin: 'https://admin.superrunner.my',
    },
    addEventListener: vi.fn((name: string, callback: (event: any) => void) => {
      handlers[name] = callback;
    }),
    skipWaiting: vi.fn().mockResolvedValue(undefined),
    clients: {
      claim: vi.fn().mockResolvedValue(undefined),
      matchAll: vi.fn().mockResolvedValue(existingClients),
      openWindow,
    },
    registration: {
      showNotification,
    },
  };

  runInNewContext(workerSource, { self, URL });

  return {
    handlers,
    showNotification,
    openWindow,
    focus,
    navigate,
  };
}

describe('Admin Service Worker', () => {
  it('registers required event handlers', () => {
    const worker = createWorkerHarness();

    expect(worker.handlers.install).toBeTypeOf('function');
    expect(worker.handlers.activate).toBeTypeOf('function');
    expect(worker.handlers.push).toBeTypeOf('function');
    expect(worker.handlers.notificationclick).toBeTypeOf('function');
  });

  it('displays a Custom Delivery notification with an allowlisted page', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.push({
      data: {
        json: () => ({
          title: 'SUPER RUNNER',
          message: 'Custom Delivery baharu diterima.',
          event: 'custom_delivery.created',
          severity: 'WARNING',
          action_path: '/custom-deliveries',
        }),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.showNotification).toHaveBeenCalledWith(
      'SUPER RUNNER',
      expect.objectContaining({
        body: 'Custom Delivery baharu diterima.',
        tag: 'custom_delivery.created',
        requireInteraction: false,
        data: {
          page: 'custom-deliveries',
        },
      }),
    );
  });

  it('uses a safe fallback for invalid JSON', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.push({
      data: {
        json: () => {
          throw new Error('Invalid JSON');
        },
        text: () => 'Fallback notification',
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.showNotification).toHaveBeenCalledWith(
      'SUPER RUNNER',
      expect.objectContaining({
        body: 'Fallback notification',
        data: {
          page: null,
        },
      }),
    );
  });

  it('rejects the removed Marketplace notification destination', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.push({
      data: {
        json: () => ({
          title: 'Old notification',
          message: 'Old Marketplace event.',
          action_path: '/marketplace-requests',
        }),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.showNotification).toHaveBeenCalledWith(
      'Old notification',
      expect.objectContaining({
        data: {
          page: null,
        },
      }),
    );
  });

  it('does not navigate for an untrusted notification destination', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.notificationclick({
      notification: {
        data: {
          page: null,
        },
        close: vi.fn(),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.openWindow).not.toHaveBeenCalled();
  });

  it('opens the application root with a valid Custom Delivery page', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.notificationclick({
      notification: {
        data: {
          page: 'custom-deliveries',
        },
        close: vi.fn(),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.openWindow).toHaveBeenCalledWith(
      'https://admin.superrunner.my/?admin_notification_page=custom-deliveries',
    );
  });

  it('rejects a page outside the allowlist', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.notificationclick({
      notification: {
        data: {
          page: 'unknown-page',
        },
        close: vi.fn(),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.openWindow).not.toHaveBeenCalled();
  });

  it('navigates and focuses an existing application window', async () => {
    const focus = vi.fn().mockResolvedValue(undefined);
    const navigate = vi.fn().mockResolvedValue(undefined);

    const worker = createWorkerHarness([
      {
        focus,
        navigate,
      },
    ]);

    let pending: Promise<unknown> | undefined;

    worker.handlers.notificationclick({
      notification: {
        data: {
          page: 'identity-verifications',
        },
        close: vi.fn(),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(navigate).toHaveBeenCalledWith(
      'https://admin.superrunner.my/?admin_notification_page=identity-verifications',
    );
    expect(focus).toHaveBeenCalledOnce();
    expect(worker.openWindow).not.toHaveBeenCalled();
  });
});
