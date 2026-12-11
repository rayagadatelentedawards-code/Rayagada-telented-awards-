import React, { useEffect, useState } from 'react';
import { Bell, X, Megaphone } from 'lucide-react';
import { formatDateTime } from '../api.js';

const SEEN_KEY = 'rta_seen_ann_id';

export default function LiveNotificationToast({ announcements = [], uiMode = 'windows', onOpenEvents }) {
  const latest = announcements?.[0] || null;
  const [visibleToast, setVisibleToast] = useState(null);

  useEffect(() => {
    if (!latest?.id) return;
    try {
      const seenId = localStorage.getItem(SEEN_KEY);
      if (!seenId) {
        // First visit: record baseline so initial page load isn't noisy; show subtle toast only on newer announcements
        localStorage.setItem(SEEN_KEY, latest.id);
        return;
      }
      if (seenId !== latest.id) {
        localStorage.setItem(SEEN_KEY, latest.id);
        setVisibleToast(latest);

        // Fire native browser/Android notification if visitor granted permission
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(latest.title, {
              body: latest.message,
              icon: '/assets/mmet-logo.jpg',
            });
          } catch {
            // ignore unsupported Notification constructor inside WebView
          }
        }
      }
    } catch {
      // ignore storage restrictions
    }
  }, [latest?.id]);

  if (!visibleToast) return null;

  const isAndroid = uiMode === 'android';

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        right: isAndroid ? 12 : 22,
        left: isAndroid ? 12 : 'auto',
        bottom: isAndroid ? 78 : 22,
        width: isAndroid ? 'auto' : 370,
        zIndex: 90,
        background: 'rgba(26, 9, 44, 0.97)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(247, 210, 119, 0.56)',
        borderRadius: 18,
        padding: '14px 16px',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.72), 0 0 24px rgba(247, 210, 119, 0.22)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', fontWeight: 700, color: 'var(--gold-bright)' }}>
          <Megaphone size={14} /> New Official Alert · {visibleToast.tag || 'Update'}
        </span>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => setVisibleToast(null)}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2 }}
        >
          <X size={16} />
        </button>
      </div>
      <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 4 }}>{visibleToast.title}</div>
      <p style={{ margin: '0 0 10px', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
        {visibleToast.message}
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>{formatDateTime(visibleToast.created_at)}</span>
        {onOpenEvents && (
          <button
            type="button"
            className="btn btn-gold btn-sm"
            style={{ padding: '4px 12px', fontSize: '0.74rem' }}
            onClick={() => {
              setVisibleToast(null);
              onOpenEvents();
            }}
          >
            <Bell size={12} /> View Events
          </button>
        )}
      </div>
    </div>
  );
}
