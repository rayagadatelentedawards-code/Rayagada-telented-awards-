import { useEffect, useState } from 'react';

/**
 * Automatically detects visitor viewport + device traits to select the matching UI:
 * - 'android': Mobile layout (<= 767px or compact touch phone viewport)
 * - 'tablet': Medium adaptive tablet layout (768px - 1023px)
 * - 'windows': Desktop/laptop layout (>= 1024px)
 */
export function detectDeviceInterface() {
  if (typeof window === 'undefined') {
    return { uiMode: 'windows', width: 1280, isAndroid: false, isTablet: false, isWindows: true };
  }
  const width = window.innerWidth;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobileUa = /Android.*Mobile|iPhone|iPod|Windows Phone/i.test(ua);
  let uiMode = 'windows';
  if (width <= 767 || (isMobileUa && width < 900)) {
    uiMode = 'android';
  } else if (width < 1024) {
    uiMode = 'tablet';
  }
  return {
    uiMode,
    width,
    isAndroid: uiMode === 'android',
    isTablet: uiMode === 'tablet',
    isWindows: uiMode === 'windows',
  };
}

export function useDeviceInterface() {
  const [info, setInfo] = useState(() => detectDeviceInterface());

  useEffect(() => {
    const sync = () => {
      const next = detectDeviceInterface();
      setInfo(next);
      document.body.dataset.ui = next.uiMode;
    };
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
    };
  }, []);

  return info;
}

/**
 * Lightweight IntersectionObserver hook to trigger `.in-view` scroll reveals
 * once elements enter the viewport. Respects `prefers-reduced-motion`.
 */
export function useScrollReveal(depsKey = '') {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const elements = Array.from(document.querySelectorAll('.scroll-reveal'));
    if (!elements.length) return undefined;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('in-view'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [depsKey]);
}
