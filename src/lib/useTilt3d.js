import { useEffect } from 'react';

const TILT_SELECTOR =
  '.card-interactive, .gallery-item, .stat-tile, .win-cat-card, .hero-3d-card, .season-plaque, .android-quick-tile';

/**
 * Lightweight 60fps global 3D pointer tilt & specular highlight engine.
 * Drives CSS variables (--rx, --ry, --mx, --my, --ty) directly on DOM nodes
 * with zero React re-renders. Respects reduced-motion automatically.
 */
export function useGlobal3dTilt() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const coarsePointer = window.matchMedia?.('(pointer: coarse)')?.matches;
    if (reduceMotion || coarsePointer) return undefined;

    let activeEl = null;
    let rafId = 0;

    const resetEl = (el) => {
      if (!el) return;
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--ty', '0px');
      el.style.setProperty('--glare', '0');
    };

    const handleMove = (e) => {
      const target = e.target?.closest?.(TILT_SELECTOR);
      if (target !== activeEl) {
        if (activeEl) resetEl(activeEl);
        activeEl = target || null;
      }
      if (!activeEl) return;

      const el = activeEl;
      const clientX = e.clientX;
      const clientY = e.clientY;
      if (rafId) cancelAnimationFrame(rafId);

      rafId = requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
        const maxDeg = el.classList.contains('hero-3d-card') ? 8.5 : 5.5;
        const ry = (px - 0.5) * (maxDeg * 2);
        const rx = (0.5 - py) * (maxDeg * 2);

        el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
        el.style.setProperty('--ty', '-4px');
        el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
        el.style.setProperty('--glare', '1');
      });
    };

    const handleLeave = () => {
      if (activeEl) {
        resetEl(activeEl);
        activeEl = null;
      }
    };

    document.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('pointerleave', handleLeave, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerleave', handleLeave);
    };
  }, []);
}
