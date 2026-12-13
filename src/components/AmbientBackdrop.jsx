import { useEffect, useState } from 'react';

const PARTICLES = [
  { left: '8%', top: '18%', size: 8, dur: '9s', delay: '0s' },
  { left: '22%', top: '74%', size: 12, dur: '11s', delay: '1.2s' },
  { left: '38%', top: '34%', size: 7, dur: '8s', delay: '0.5s' },
  { left: '58%', top: '66%', size: 10, dur: '10s', delay: '2s' },
  { left: '74%', top: '24%', size: 9, dur: '9.5s', delay: '0.9s' },
  { left: '89%', top: '56%', size: 11, dur: '12s', delay: '1.6s' },
  { left: '46%', top: '86%', size: 7, dur: '8.5s', delay: '2.4s' },
  { left: '92%', top: '16%', size: 8, dur: '10.5s', delay: '0.3s' },
];

export default function AmbientBackdrop() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      if (typeof window === 'undefined') return false;
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return false;
      const isStandaloneApp =
        window.matchMedia?.('(display-mode: standalone)')?.matches ||
        window.navigator?.standalone === true;
      if (!isStandaloneApp) return false;
      if (sessionStorage.getItem('rta_intro_seen') === '1') return false;
      return true;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!showSplash) return undefined;
    try {
      sessionStorage.setItem('rta_intro_seen', '1');
    } catch {
      // ignore
    }
    const id = setTimeout(() => setShowSplash(false), 1400);
    return () => clearTimeout(id);
  }, [showSplash]);

  return (
    <>
      <div className="site-bg-backdrop" aria-hidden="true">
        <div className="site-bg-overlay" />
      </div>

      <div className="ambient-particles" aria-hidden="true">
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="ambient-dot"
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              '--dur': p.dur,
              '--delay': p.delay,
            }}
          />
        ))}
      </div>

      {showSplash && (
        <div className="intro-splash" aria-hidden="true">
          <img src="/assets/mmet-logo.jpg" alt="" className="intro-splash-logo" />
          <div style={{ textAlign: 'center' }}>
            <div className="font-display gold-gradient-text" style={{ fontSize: '1.2rem', fontWeight: 700, letterSpacing: '0.1em' }}>
              RAYAGADA TALENTED AWARDS
            </div>
            <div style={{ fontSize: '0.72rem', letterSpacing: '0.18em', color: 'rgba(250,245,236,0.75)', marginTop: 4 }}>
              MAA MAJHIGARIANI ENTERTAINMENT TRUST
            </div>
          </div>
        </div>
      )}
    </>
  );
}
