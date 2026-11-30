const ADMIN_NOTIFICATION_PAGES = {
  '/runner-applications': 'runner-applications',
  '/identity-verifications': 'identity-verifications',
  '/marketplace-requests': 'marketplace-requests',
  '/marketplace-tasks': 'marketplace-tasks',
};

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'SUPER RUNNER',
      message: event.data
        ? event.data.text()
        : 'Notifikasi baharu',
    };
  }

  const title =
    typeof payload.title === 'string'
      ? payload.title
      : 'SUPER RUNNER';

  const options = {
    body:
      typeof payload.message === 'string'
        ? payload.message
        : 'Anda mempunyai notifikasi operasi baharu.',
    icon: '/icons/admin-icon-192.png',
    badge: '/icons/admin-badge-72.png',
    tag:
      typeof payload.event === 'string'
        ? payload.event
        : 'admin-operational',
    renotify: true,
    requireInteraction: payload.severity === 'CRITICAL',
    data: {
      page:
        typeof payload.action_path === 'string'
          ? ADMIN_NOTIFICATION_PAGES[payload.action_path] ?? null
          : null,
    },
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const page = event.notification.data?.page;

  if (
    typeof page !== 'string' ||
    !Object.values(ADMIN_NOTIFICATION_PAGES).includes(page)
  ) {
    return;
  }

  const targetUrl = new URL('/', self.location.origin);
  targetUrl.searchParams.set('admin_notification_page', page);

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windows) {
        if ('focus' in client && 'navigate' in client) {
          await client.navigate(targetUrl.href);
          await client.focus();
          return;
        }
      }

      await self.clients.openWindow(targetUrl.href);
    })()
  );
});
