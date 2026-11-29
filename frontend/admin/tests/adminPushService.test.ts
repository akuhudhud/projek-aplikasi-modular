
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post, deleteRequest } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  deleteRequest: vi.fn(),
}));

vi.mock('../src/services/adminApiClient', () => ({
  adminApi: {
    get,
    post,
    delete: deleteRequest,
  },
}));

import {
  enableAdminPush,
  disableAdminPush,
  isAdminPushSubscribed,
} from '../src/features/notifications/adminPushService';

function createSubscription(
  endpoint = 'https://push.example.com/subscription/123',
  unsubscribeResult = true,
) {
  return {
    endpoint,
    toJSON: () => ({
      keys: {
        p256dh: 'abcdefghijklmnopqrstuvwxyz123456',
        auth: 'abcdefghijklmnopqrstuvwxyz',
      },
    }),
    unsubscribe: vi.fn().mockResolvedValue(unsubscribeResult),
  } as unknown as PushSubscription & {
    unsubscribe: ReturnType<typeof vi.fn>;
  };
}

function createRegistration(subscription: PushSubscription | null) {
  return {
    pushManager: {
      getSubscription: vi.fn().mockResolvedValue(subscription),
      subscribe: vi.fn().mockResolvedValue(subscription),
    },
  } as unknown as ServiceWorkerRegistration & {
    pushManager: {
      getSubscription: ReturnType<typeof vi.fn>;
      subscribe: ReturnType<typeof vi.fn>;
    };
  };
}

let registration: ReturnType<typeof createRegistration>;
let subscription: ReturnType<typeof createSubscription>;
let serviceWorker: {
  register: ReturnType<typeof vi.fn>;
  ready: Promise<ServiceWorkerRegistration>;
  getRegistration: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  vi.clearAllMocks();

  subscription = createSubscription();
  registration = createRegistration(null);

  serviceWorker = {
    register: vi.fn().mockResolvedValue(undefined),
    ready: Promise.resolve(registration),
    getRegistration: vi.fn().mockResolvedValue(registration),
  };

  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: serviceWorker,
  });

  Object.defineProperty(window, 'PushManager', {
    configurable: true,
    value: {},
  });

  Object.defineProperty(window, 'isSecureContext', {
    configurable: true,
    value: true,
  });

  vi.stubGlobal('Notification', {
    permission: 'granted',
    requestPermission: vi.fn().mockResolvedValue('granted'),
  });

  get.mockResolvedValue({
    data: {
      success: true,
      data: {
        public_key: 'BElongVapidPublicKeyForTesting123456789',
      },
    },
  });

  post.mockResolvedValue({
    data: {
      success: true,
      message: 'Subscription saved.',
      data: { id: 'subscription-id' },
    },
  });

  deleteRequest.mockResolvedValue({
    data: {
      success: true,
      message: 'Subscription deleted.',
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Admin Push Service', () => {
  it('menyimpan subscription baharu apabila pengaktifan berjaya', async () => {
    registration.pushManager.subscribe.mockResolvedValue(subscription);

    const result = await enableAdminPush();

    expect(serviceWorker.register).toHaveBeenCalledWith('/sw.js', {
      scope: '/',
    });

    expect(registration.pushManager.subscribe).toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith(
      '/admin/push-subscriptions',
      expect.objectContaining({
        endpoint: subscription.endpoint,
        content_encoding: 'aes128gcm',
      }),
    );

    expect(result.success).toBe(true);
  });

  it('membatalkan subscription baharu jika backend gagal menyimpan', async () => {
    registration.pushManager.subscribe.mockResolvedValue(subscription);

    post.mockResolvedValue({
      data: {
        success: false,
        message: 'Backend rejected subscription.',
      },
    });

    await expect(enableAdminPush()).rejects.toThrow(
      'Backend rejected subscription.',
    );

    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('tidak membatalkan subscription sedia ada apabila backend gagal', async () => {
    registration.pushManager.getSubscription.mockResolvedValue(subscription);

    post.mockResolvedValue({
      data: {
        success: false,
        message: 'Save failed.',
      },
    });

    await expect(enableAdminPush()).rejects.toThrow('Save failed.');

    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it('memadam rekod backend sebelum unsubscribe browser', async () => {
    registration.pushManager.getSubscription.mockResolvedValue(subscription);

    await disableAdminPush();

    expect(deleteRequest).toHaveBeenCalledWith(
      '/admin/push-subscriptions',
      {
        data: {
          endpoint: subscription.endpoint,
        },
      },
    );

    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('tidak unsubscribe browser jika backend menolak pemadaman', async () => {
    registration.pushManager.getSubscription.mockResolvedValue(subscription);

    deleteRequest.mockResolvedValue({
      data: {
        success: false,
        message: 'Delete failed.',
      },
    });

    await expect(disableAdminPush()).rejects.toThrow('Delete failed.');

    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it('memulihkan rekod backend jika browser gagal unsubscribe', async () => {
    const failedSubscription = createSubscription(
      undefined,
      false,
    );

    registration.pushManager.getSubscription.mockResolvedValue(
      failedSubscription,
    );

    await expect(disableAdminPush()).rejects.toThrow(
      'Browser gagal menyahaktifkan Push. Rekod backend telah dipulihkan.',
    );

    expect(post).toHaveBeenCalledWith(
      '/admin/push-subscriptions',
      expect.objectContaining({
        endpoint: failedSubscription.endpoint,
      }),
    );
  });

  it('memulangkan false apabila tiada subscription', async () => {
    registration.pushManager.getSubscription.mockResolvedValue(null);

    await expect(isAdminPushSubscribed()).resolves.toBe(false);
  });

  it('memulangkan true apabila browser mempunyai subscription', async () => {
    registration.pushManager.getSubscription.mockResolvedValue(subscription);

    await expect(isAdminPushSubscribed()).resolves.toBe(true);
  });
});
