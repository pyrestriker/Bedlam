export function enableNotifications(): void {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'default') {
    void Notification.requestPermission();
  }
}

/**
 * Shows a system notification. The service worker owns it when it is ready,
 * so the alert also shows when the page sits behind other windows.
 */
export function notify(title: string, body: string, tag?: string): void {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body,
    tag,
    icon: '/icon.svg',
    badge: '/icon.svg',
    silent: true,
  };

  void (async () => {
    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          await registration.showNotification(title, options);
          return;
        }
      }
      new Notification(title, options);
    } catch {
      // Some browsers only allow notifications from a service worker.
    }
  })();
}

// Uses the local bridge in vite.config.ts, which sends the same KDE Connect
// ping as the Plasma widget. The call fails quietly when the bridge is absent.
export function notifyPhone(message: string): void {
  try {
    void fetch('/api/phone-notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // No bridge. The browser notification still shows.
  }
}

export function newId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
