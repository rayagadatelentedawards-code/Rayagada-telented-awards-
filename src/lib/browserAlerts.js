/**
 * Dispatch a native OS/browser alert using ServiceWorkerRegistration.showNotification
 * when available (required by Android Chrome & PWAs), falling back to window.Notification.
 */
export async function showBrowserNotification({ title, body, tag = 'rta-alert', url = '/#/seasons' }) {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const options = {
    body: String(body || ''),
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: String(tag || 'rta-alert'),
    data: { url },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct window.Notification on environments without SW registration
  }

  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
