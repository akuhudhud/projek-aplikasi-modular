
/** @vitest-environment jsdom */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const { get, post, deleteRequest } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  deleteRequest: vi.fn(),
}));

vi.mock('../../../src/services/adminApiClient', () => ({
  adminApi: {
    get,
    post,
    delete: deleteRequest,
  },
}));

import {
  disableAdminPush,
  enableAdminPush,
  getAdminPushStatus,
  isAdminPushSubscribed,
} from '../../../src/features/notifications/adminPushService';

function createSubscription() {
  return {
    endpoint: 'https://push.example.test/subscription-001',
    toJSON: () => ({
      keys: {
        p256dh: 'public-key-value',
        auth: 'auth-key-value',
      },
    }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  } as unknown as PushSubscription & {
    unsubscribe: ReturnType<typeof vi.fn>;
  };
}

function createRegistration(subscription: PushSubscription | null) {
  return {
    pushManager: {
      getSubscription: vi.fn().mockResolvedValue(subscription),
      subscribe: vi.fn().mockResolvedValue(createSubscription()),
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

function configureBrowser(
  currentSubscription: PushSubscription | null = null,
) {
  subscription = createSubscription();
  registration = createRegistration(currentSubscription);

  Object.defineProperty(window, 'PushManager', {
    configurable: true,
    value: class PushManager {},
  });

  Object.defineProperty(window, 'Notification', {
    configurable: true,
    value: {
      permission: 'granted',
      requestPermission: vi.fn().mockResolvedValue('granted'),
    },
  });

  Object.defineProperty(window, 'isSecureContext', {
    configurable: true,
    value: true,
  });

  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register: vi.fn().mockResolvedValue(registration),
      ready: Promise.resolve(registration),
      getRegistration: vi.fn().mockResolvedValue(registration),
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();

  configureBrowser();

  get.mockResolvedValue({
    data: {
      success: true,
      data: {
        public_key: 'valid-vapid-public-key',
      },
    },
  });

  post.mockResolvedValue({
    data: {
      success: true,
      message: 'Subscription saved.',
      data: {
        id: 'subscription-001',
      },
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
  vi.restoreAllMocks();
});

describe('getAdminPushStatus', () => {
  it('memulangkan status unsupported apabila browser tiada Notification API', () => {
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: undefined,
    });

    expect(getAdminPushStatus()).toEqual({
      supported: false,
      permission: 'unsupported',
      subscribed: false,
    });
  });

  it('memulangkan status supported dan permission browser', () => {
    expect(getAdminPushStatus()).toEqual({
      supported: true,
      permission: 'granted',
      subscribed: false,
    });
  });
});

describe('isAdminPushSubscribed', () => {
  it('memulangkan true apabila browser mempunyai subscription', async () => {
    configureBrowser(subscription);

    await expect(isAdminPushSubscribed()).resolves.toBe(true);
  });

  it('memulangkan false apabila tiada subscription', async () => {
    configureBrowser(null);

    await expect(isAdminPushSubscribed()).resolves.toBe(false);
  });

  it('memulangkan false apabila Push tidak disokong', async () => {
    Object.defineProperty(window, 'PushManager', {
      configurable: true,
      value: undefined,
    });

    await expect(isAdminPushSubscribed()).resolves.toBe(false);
  });
});

describe('enableAdminPush', () => {
  it('menolak pengaktifan apabila browser tidak secure', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: false,
    });

    await expect(enableAdminPush()).rejects.toThrow(
      'Web Push memerlukan HTTPS atau localhost.',
    );

    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('menolak pengaktifan apabila permission disekat', async () => {
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        permission: 'denied',
        requestPermission: vi.fn(),
      },
    });

    await expect(enableAdminPush()).rejects.toThrow(
      'Kebenaran notifikasi telah disekat.',
    );

    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('meminta permission apabila status masih default', async () => {
    const requestPermission = vi.fn().mockResolvedValue('granted');

    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: {
        permission: 'default',
        requestPermission,
      },
    });

    await enableAdminPush();

    expect(requestPermission).toHaveBeenCalledOnce();
    expect(post).toHaveBeenCalledOnce();
  });

  it('menyimpan subscription sedia ada ke backend', async () => {
    configureBrowser(subscription);

    const result = await enableAdminPush();

    expect(result.success).toBe(true);

    expect(registration.pushManager.getSubscription)
      .toHaveBeenCalledOnce();

    expect(registration.pushManager.subscribe)
      .not.toHaveBeenCalled();

    expect(post).toHaveBeenCalledWith(
      '/admin/push-subscriptions',
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: 'public-key-value',
          auth: 'auth-key-value',
        },
        content_encoding: 'aes128gcm',
      },
    );
  });

  it('membatalkan subscription baharu jika backend gagal menyimpan', async () => {
    const newSubscription = createSubscription();

    registration.pushManager.subscribe.mockResolvedValue(
      newSubscription,
    );

    post.mockRejectedValue(new Error('Backend unavailable'));

    await expect(enableAdminPush()).rejects.toThrow(
      'Backend unavailable',
    );

    expect(newSubscription.unsubscribe).toHaveBeenCalledOnce();
  });

  it('tidak membatalkan subscription sedia ada jika backend gagal', async () => {
    configureBrowser(subscription);

    post.mockRejectedValue(new Error('Backend unavailable'));

    await expect(enableAdminPush()).rejects.toThrow(
      'Backend unavailable',
    );

    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });
});

describe('disableAdminPush', () => {
  it('memulangkan null apabila browser tidak menyokong Push', async () => {
    Object.defineProperty(window, 'PushManager', {
      configurable: true,
      value: undefined,
    });

    await expect(disableAdminPush()).resolves.toBeNull();

    expect(deleteRequest).not.toHaveBeenCalled();
  });

  it('memulangkan null apabila tiada Service Worker registration', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistration: vi.fn().mockResolvedValue(undefined),
      },
    });

    await expect(disableAdminPush()).resolves.toBeNull();
  });

  it('memulangkan null apabila tiada subscription browser', async () => {
    configureBrowser(null);

    await expect(disableAdminPush()).resolves.toBeNull();

    expect(deleteRequest).not.toHaveBeenCalled();
  });

  it('memadam rekod backend sebelum unsubscribe browser', async () => {
    configureBrowser(subscription);

    await disableAdminPush();

    expect(deleteRequest).toHaveBeenCalledWith(
      '/admin/push-subscriptions',
      {
        data: {
          endpoint: subscription.endpoint,
        },
      },
    );

    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
  });

  it('tidak unsubscribe browser apabila backend gagal memadam', async () => {
    configureBrowser(subscription);

    deleteRequest.mockRejectedValue(
      new Error('Backend unavailable'),
    );

    await expect(disableAdminPush()).rejects.toThrow(
      'Backend unavailable',
    );

    expect(subscription.unsubscribe).not.toHaveBeenCalled();
  });

  it('memulihkan rekod backend apabila browser gagal unsubscribe', async () => {
    configureBrowser(subscription);

    subscription.unsubscribe.mockResolvedValue(false);

    await expect(disableAdminPush()).rejects.toThrow(
      'Browser gagal menyahaktifkan Push. Rekod backend telah dipulihkan.',
    );

    expect(post).toHaveBeenCalledWith(
      '/admin/push-subscriptions',
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: 'public-key-value',
          auth: 'auth-key-value',
        },
        content_encoding: 'aes128gcm',
      },
    );
  });
});
