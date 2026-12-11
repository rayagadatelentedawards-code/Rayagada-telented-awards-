import React, { useEffect, useRef, useState } from 'react';
import { Clock, Lock, Sparkles, Calendar, Hourglass, Star } from 'lucide-react';
import { formatDateTime, parseIstTimestamp } from '../api.js';

function splitDuration(ms) {
  const safe = Math.max(0, ms);
  const totalSeconds = Math.floor(safe / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export default function RegistrationTimer({ season, onWindowChange, compact = false, variant = 'default' }) {
  const [now, setNow] = useState(() => Date.now());

  const startMs = season ? parseIstTimestamp(season.reg_start) : 0;
  const endMs = season ? parseIstTimestamp(season.reg_end) : 0;
  const isCompleted = !season || season.status === 'completed';

  let phase = 'closed';
  let remainingMs = 0;
  if (!isCompleted && !Number.isNaN(startMs) && !Number.isNaN(endMs)) {
    if (now < startMs) {
      phase = 'upcoming';
      remainingMs = startMs - now;
    } else if (now <= endMs) {
      phase = 'open';
      remainingMs = endMs - now;
    } else {
      phase = 'closed';
      remainingMs = 0;
    }
  }

  const prevPhaseRef = useRef(phase);
  useEffect(() => {
    if (prevPhaseRef.current !== phase) {
      prevPhaseRef.current = phase;
      onWindowChange?.();
    }
  }, [phase, onWindowChange]);

  useEffect(() => {
    if (phase === 'closed') return undefined;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  if (!season) return null;

  const parts =
    phase === 'closed'
      ? { days: '00', hours: '00', minutes: '00', seconds: '00' }
      : splitDuration(remainingMs);

  const totalWindow = Math.max(1, endMs - startMs);
  const elapsedPct =
    phase === 'open'
      ? Math.min(100, Math.max(4, ((endMs - now) / totalWindow) * 100))
      : phase === 'upcoming'
        ? 100
        : 0;

  const tiles = [
    { label: 'Days', value: parts.days, icon: Calendar },
    { label: 'Hours', value: parts.hours, icon: Clock },
    { label: 'Minutes', value: parts.minutes, icon: Hourglass },
    { label: 'Seconds', value: parts.seconds, icon: Star },
  ];

  if (variant === 'windows') {
    return (
      <div className="win-countdown-deck">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          {phase === 'open' ? (
            <span className="badge badge-green">
              <span className="timer-live-dot" />
              Season {season.season_number} Registration Open · Closes In
            </span>
          ) : phase === 'upcoming' ? (
            <span className="badge badge-gold">
              <Sparkles size={12} />
              Season {season.season_number} Opens In
            </span>
          ) : (
            <span className="badge badge-crimson">
              <Lock size={12} />
              Time Is Off — Registration Closed
            </span>
          )}

          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Clock size={13} color="var(--gold-bright)" />
            {phase === 'upcoming'
              ? `Opens: ${formatDateTime(season.reg_start)}`
              : `Closes: ${formatDateTime(season.reg_end)}`}
          </span>
        </div>

        <div className="win-countdown-4grid">
          {tiles.map((t) => {
            const Icon = t.icon;
            return (
              <div key={t.label} className="win-countdown-tile">
                <span style={{ color: 'var(--gold-bright)', opacity: 0.9, marginBottom: 2 }}>
                  <Icon size={17} />
                </span>
                <div
                  key={`${t.label}-${t.value}`}
                  className="font-display"
                  style={{ fontSize: '1.85rem', fontWeight: 800, color: '#fff', lineHeight: 1.1 }}
                >
                  {t.value}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  {t.label}
                </div>
              </div>
            );
          })}
        </div>

        {phase === 'closed' ? (
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Time is off — Online registration for Season {season.season_number} has closed.
          </div>
        ) : (
          <div className="timer-progress-track" title="Remaining registration time">
            <div className="timer-progress-bar" style={{ width: `${elapsedPct}%` }} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`timer-card ${phase === 'closed' ? 'closed' : ''}`} style={compact ? { padding: 14, gap: 10 } : undefined}>
      <div>
        <div style={{ marginBottom: 10 }}>
          {phase === 'open' ? (
            <span className="badge badge-green">
              <span className="timer-live-dot" />
              Season {season.season_number} Registration Open · Closes In
            </span>
          ) : phase === 'upcoming' ? (
            <span className="badge badge-gold">
              <Sparkles size={12} />
              Season {season.season_number} Registration Opens In
            </span>
          ) : (
            <span className="badge badge-crimson">
              <Lock size={12} />
              Time Is Off — Registration Closed
            </span>
          )}
        </div>

        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Clock size={14} color="var(--gold-bright)" />
          {phase === 'upcoming'
            ? `Opens: ${formatDateTime(season.reg_start)}`
            : `Closes: ${formatDateTime(season.reg_end)}`}
        </div>
      </div>

      <div className="timer-grid">
        {tiles.map((t) => (
          <div key={t.label} className="timer-tile">
            <div key={`${t.label}-${t.value}`} className="timer-num">
              {t.value}
            </div>
            <div className="timer-unit">{t.label}</div>
          </div>
        ))}
      </div>

      {phase === 'closed' ? (
        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Time is off — Online registration for Season {season.season_number} has stopped and closed.
        </div>
      ) : (
        <div className="timer-progress-track" title="Remaining registration time">
          <div className="timer-progress-bar" style={{ width: `${elapsedPct}%` }} />
        </div>
      )}
    </div>
  );
}
