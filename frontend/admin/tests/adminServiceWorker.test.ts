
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

function createWorkerHarness(): WorkerHarness {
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
      matchAll: vi.fn().mockResolvedValue([]),
      openWindow,
    },
    registration: {
      showNotification,
    },
  };

  runInNewContext(workerSource, {
    self,
    URL,
  });

  return {
    handlers,
    showNotification,
    openWindow,
    focus,
    navigate,
  };
}

describe('Admin Service Worker', () => {
  it('registers install, activate, push and notification click handlers', () => {
    const worker = createWorkerHarness();

    expect(worker.handlers.install).toBeTypeOf('function');
    expect(worker.handlers.activate).toBeTypeOf('function');
    expect(worker.handlers.push).toBeTypeOf('function');
    expect(worker.handlers.notificationclick).toBeTypeOf('function');
  });

  it('displays a valid push notification payload', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.push({
      data: {
        json: () => ({
          title: 'SUPER RUNNER',
          message: 'Permintaan baharu diterima.',
          event: 'request.created',
          severity: 'WARNING',
          action_path: '/admin/requests',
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
        body: 'Permintaan baharu diterima.',
        tag: 'request.created',
        requireInteraction: false,
        data: {
          actionPath: '/admin/requests',
          event: 'request.created',
        },
      }),
    );
  });

  it('uses a safe fallback when push payload is invalid JSON', async () => {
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
      }),
    );
  });

  it('falls back to application root for an external notification URL', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.notificationclick({
      notification: {
        data: {
          actionPath: 'https://malicious.example/phishing',
        },
        close: vi.fn(),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.openWindow).toHaveBeenCalledWith(
      'https://admin.superrunner.my/',
    );
  });

  it('opens a valid same-origin notification URL', async () => {
    const worker = createWorkerHarness();

    let pending: Promise<unknown> | undefined;

    worker.handlers.notificationclick({
      notification: {
        data: {
          actionPath: '/admin/requests/123',
        },
        close: vi.fn(),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.openWindow).toHaveBeenCalledWith(
      'https://admin.superrunner.my/admin/requests/123',
    );
  });

  it('focuses and navigates an existing application window', async () => {
    const worker = createWorkerHarness();

    const existingClient = {
      focus: worker.focus,
      navigate: worker.navigate,
    };

    // Replace the mock client list for this test.
    const selfClients = {
      matchAll: vi.fn().mockResolvedValue([existingClient]),
      openWindow: worker.openWindow,
    };

    // Rebuild worker with an existing client.
    const handlers: Record<string, (event: any) => void> = {};

    const self = {
      location: {
        origin: 'https://admin.superrunner.my',
      },
      addEventListener: vi.fn((name: string, callback: (event: any) => void) => {
        handlers[name] = callback;
      }),
      clients: selfClients,
      registration: {
        showNotification: vi.fn(),
      },
    };

    runInNewContext(workerSource, {
      self,
      URL,
    });

    let pending: Promise<unknown> | undefined;

    handlers.notificationclick({
      notification: {
        data: {
          actionPath: '/admin/dashboard',
        },
        close: vi.fn(),
      },
      waitUntil: (promise: Promise<unknown>) => {
        pending = promise;
      },
    });

    await pending;

    expect(worker.focus).toHaveBeenCalledOnce();
    expect(worker.navigate).toHaveBeenCalledWith(
      'https://admin.superrunner.my/admin/dashboard',
    );
    expect(worker.openWindow).not.toHaveBeenCalled();
  });
});
