export interface OutsideNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  requireInteraction?: boolean;
  vibrate?: number[];
  data?: {
    conversationId?: string;
    callId?: string;
    teamId?: string;
  };
}

export async function showOutsideNotification(
  payload: OutsideNotificationPayload,
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || 'chatme-alert',
    renotify: true,
    requireInteraction: Boolean(payload.requireInteraction),
    data: payload.data || {},
    ...(payload.vibrate ? { vibrate: payload.vibrate } : {}),
  };

  // On Android Chrome and installed iOS PWAs, ServiceWorkerRegistration.showNotification
  // is required because `new Notification(...)` throws TypeError.
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, options);
        return true;
      }
    } catch {
      // Fall back to Window Notification below
    }
  }

  try {
    const notif = new Notification(payload.title, options);
    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function requestOutsideNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}
