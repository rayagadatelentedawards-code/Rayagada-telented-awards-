import React, { Component, Suspense, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import {
  Camera,
  Eye,
  Maximize2,
  Minimize2,
  RotateCcw,
  ArrowLeft,
  CheckCircle2,
  Armchair,
  Sparkles,
} from 'lucide-react';
import AuditoriumScene3D from './AuditoriumScene3D.jsx';
import {
  CAMERA_PRESETS,
  SEAT_COLORS,
  computeAuditoriumSeats3D,
} from '../lib/auditorium3DLayout.js';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="card" style={{ textAlign: 'center', padding: 32 }}>
          <h3 style={{ marginTop: 0 }}>3D View Unavailable on This Device</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            Your browser or WebView disabled WebGL hardware acceleration. Please open the page in Chrome or enable hardware acceleration.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

const LEGEND_ITEMS = [
  { key: 'available', color: SEAT_COLORS.available, label: 'Available' },
  { key: 'booked', color: SEAT_COLORS.booked, label: 'Booked' },
  { key: 'selected', color: SEAT_COLORS.selected, label: 'Selected' },
  { key: 'reserved', color: SEAT_COLORS.reserved, label: 'Temporarily Reserved' },
  { key: 'unavailable', color: SEAT_COLORS.unavailable, label: 'Unavailable' },
];

function getStatusDisplay(seat, selectedSet) {
  if (!seat) return { label: 'Available', color: SEAT_COLORS.available };
  if (seat.effective_status === 'unavailable') return { label: 'Unavailable', color: SEAT_COLORS.unavailable };
  if (seat.effective_status === 'booked') return { label: 'Booked', color: SEAT_COLORS.booked };
  if (selectedSet.has(seat.seat_code)) return { label: 'Selected by You', color: SEAT_COLORS.selected };
  if (seat.effective_status === 'reserved') return { label: 'Temporarily Reserved', color: SEAT_COLORS.reserved };
  return { label: 'Available', color: SEAT_COLORS.available };
}

function AuditoriumBooking3D({
  seats = [],
  sections = [],
  selectedCodes = [],
  stageConfig = {},
  onToggleSeat,
  uiMode = 'windows',
  holdExpiresAt = null,
}) {
  const isAndroid = uiMode === 'android';
  const containerRef = useRef(null);

  const [presetKey, setPresetKey] = useState('overview');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [inspectedSeat, setInspectedSeat] = useState(null);
  const [hoveredSeat, setHoveredSeat] = useState(null);
  const [viewSeat, setViewSeat] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const seats3D = useMemo(() => computeAuditoriumSeats3D(seats), [seats]);
  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const activeInspect = useMemo(() => {
    if (!inspectedSeat) return null;
    return seats3D.find((s) => s.seat_code === inspectedSeat.seat_code) || inspectedSeat;
  }, [inspectedSeat, seats3D]);

  const sectionSummaryList = useMemo(() => {
    if (!sections.length) return [];
    const stats = new Map();
    for (const s of seats) {
      let cur = stats.get(s.section_code);
      if (!cur) {
        cur = { total: 0, open: 0 };
        stats.set(s.section_code, cur);
      }
      cur.total += 1;
      if (s.effective_status === 'available' || s.effective_status === 'held_by_me') cur.open += 1;
    }
    return sections.map((sec) => {
      const c = stats.get(sec.code) || { total: 0, open: 0 };
      const targetPreset = sec.code.startsWith('BALCONY')
        ? 'balcony'
        : sec.code === 'TOP_ARENA' || sec.code === 'ARTISTS_SPECIAL'
          ? 'top_arena'
          : sec.code === 'MID_ARENA'
            ? 'mid_arena'
            : sec.code.startsWith('SIDE_MEDIA')
              ? 'side_media'
              : 'front_vip';
      return { ...sec, total: c.total, open: c.open, targetPreset };
    });
  }, [sections, seats]);

  const handleSelectPreset = (key) => {
    setViewSeat(null);
    setPresetKey(key);
    setPresetTrigger((n) => n + 1);
  };

  const handleSeatInteraction = (seat) => {
    setInspectedSeat(seat);
    onToggleSeat?.(seat);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  const statusMeta = getStatusDisplay(activeInspect, selectedSet);

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        ...(isFullscreen && !document.fullscreenElement
          ? {
              position: 'fixed',
              inset: 0,
              zIndex: 95,
              background: '#120720',
              padding: 14,
              overflowY: 'auto',
            }
          : {}),
      }}
    >
      {/* Legend + Quick Hold Status */}
      <div
        className="card-soft"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          padding: '10px 14px',
        }}
      >
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', fontSize: '0.82rem' }}>
          {LEGEND_ITEMS.map((item) => (
            <span key={item.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 4,
                  background: item.color,
                  display: 'inline-block',
                  boxShadow: `0 0 8px ${item.color}66`,
                }}
              />
              <span>{item.label}</span>
            </span>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {holdExpiresAt && selectedCodes.length > 0 && (
            <span className="badge badge-amber" style={{ fontSize: '0.72rem' }}>
              5-Min Seat Lock Active ({selectedCodes.length} held)
            </span>
          )}
          <span>{isAndroid ? 'Touch drag to rotate · Pinch zoom · Tap seat' : 'Drag to orbit · Scroll to zoom · Click any seat'}</span>
        </div>
      </div>

      {/* Camera Navigation Bar */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.76rem', color: 'var(--gold-bright)', fontWeight: 700, marginRight: 4 }}>
            <Camera size={14} /> Camera:
          </span>
          {Object.entries(CAMERA_PRESETS).map(([key, p]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleSelectPreset(key)}
              className={`btn btn-sm ${!viewSeat && presetKey === key ? 'btn-gold' : 'btn-outline'}`}
              style={{ padding: '5px 10px', fontSize: '0.74rem' }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
            onClick={() => handleSelectPreset('overview')}
          >
            <RotateCcw size={13} /> Reset Camera
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ padding: '5px 10px', fontSize: '0.74rem' }}
            onClick={toggleFullscreen}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            {isFullscreen ? 'Exit Full' : 'Full Screen'}
          </button>
        </div>
      </div>

      {/* Interactive 3D Viewport */}
      <div
        style={{
          position: 'relative',
          height: isFullscreen ? '64vh' : isAndroid ? 430 : 590,
          borderRadius: 18,
          overflow: 'hidden',
          border: '1px solid rgba(247, 210, 119, 0.35)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
          background: '#140b22',
        }}
      >
        <WebGLErrorBoundary>
          <Suspense
            fallback={
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                Loading 3D Biju Patnaik Auditorium...
              </div>
            }
          >
            <Canvas
              frameloop="demand"
              dpr={isAndroid ? [1, 1.25] : [1, 1.5]}
              gl={{
                antialias: !isAndroid,
                powerPreference: 'high-performance',
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.06,
              }}
              camera={{
                position: CAMERA_PRESETS.overview.position,
                fov: isAndroid ? 58 : 50,
                near: 0.25,
                far: 85,
              }}
              style={{ touchAction: 'none' }}
            >
              <AuditoriumScene3D
                seats3D={seats3D}
                selectedCodes={selectedCodes}
                hoveredCode={hoveredSeat?.seat_code || null}
                onHoverSeat={setHoveredSeat}
                onSelectSeat={handleSeatInteraction}
                stageConfig={stageConfig}
                presetKey={presetKey}
                presetTrigger={presetTrigger}
                viewSeat={viewSeat}
                isAndroid={isAndroid}
              />
            </Canvas>
          </Suspense>
        </WebGLErrorBoundary>

        {/* Top-Left Live Stage Header Badge */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            pointerEvents: 'none',
            background: 'rgba(18, 7, 34, 0.92)',
            border: '1px solid rgba(247, 210, 119, 0.35)',
            borderRadius: 12,
            padding: '7px 12px',
            maxWidth: isAndroid ? '78%' : 390,
          }}
        >
          <div style={{ fontSize: '0.68rem', color: 'var(--gold-bright)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
            <Sparkles size={12} /> BIJU PATNAIK AUDITORIUM · 3D RECONSTRUCTION
          </div>
          <div style={{ fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {stageConfig?.event_title || 'RAYAGADA TALENTED AWARDS'}
          </div>
        </div>

        {/* Hover Quick Tooltip (Desktop) */}
        {hoveredSeat && !viewSeat && (
          <div
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              pointerEvents: 'none',
              background: 'rgba(18, 7, 34, 0.9)',
              border: '1px solid rgba(247, 210, 119, 0.45)',
              borderRadius: 12,
              padding: '8px 12px',
              fontSize: '0.78rem',
              minWidth: 185,
            }}
          >
            <div style={{ fontWeight: 700, color: 'var(--gold-bright)' }}>{hoveredSeat.section_label}</div>
            <div>
              Row <strong>{hoveredSeat.row_label}</strong> · Seat <strong>{hoveredSeat.seat_number}</strong> · ₹{hoveredSeat.price}
            </div>
            <div style={{ fontSize: '0.72rem', color: getStatusDisplay(hoveredSeat, selectedSet).color, fontWeight: 700 }}>
              {getStatusDisplay(hoveredSeat, selectedSet).label}
            </div>
          </div>
        )}

        {/* VIEW FROM YOUR SEAT Overlay HUD */}
        {viewSeat && (
          <div
            style={{
              position: 'absolute',
              left: 12,
              right: 12,
              bottom: 12,
              background: 'rgba(16, 6, 30, 0.94)',
              border: '1px solid rgba(247, 210, 119, 0.55)',
              borderRadius: 14,
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 800, color: 'var(--gold-bright)', letterSpacing: '0.05em' }}>
                <Eye size={14} /> VIEW FROM YOUR SEAT · {viewSeat.section_label.toUpperCase()} ({viewSeat.row_label}-{viewSeat.seat_number})
              </div>
              <div style={{ fontSize: '0.82rem', color: '#e9ddf4', marginTop: 2 }}>
                {viewSeat.sightlineNote}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Drag left or right inside the viewport to look around from seated eye height.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(viewSeat.effective_status === 'available' || viewSeat.effective_status === 'held_by_me') && (
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={() => onToggleSeat?.(viewSeat)}
                >
                  <CheckCircle2 size={14} />
                  {selectedSet.has(viewSeat.seat_code) ? 'Selected (Click to Deselect)' : `Select Seat (₹${viewSeat.price})`}
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setViewSeat(null)}
              >
                <ArrowLeft size={14} /> Return to Selection
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Selected / Inspected Seat Details + VIEW FROM YOUR SEAT Trigger */}
      {activeInspect && !viewSeat && (
        <div
          className="card"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            borderColor: 'rgba(247, 210, 119, 0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: `${statusMeta.color}22`,
                border: `1px solid ${statusMeta.color}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Armchair size={20} color={statusMeta.color} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                {activeInspect.section_label} · Row {activeInspect.row_label} · Seat #{activeInspect.seat_number}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <span>
                  Price: <strong style={{ color: 'var(--gold-bright)' }}>₹{activeInspect.price}</strong>
                </span>
                <span>
                  Availability: <strong style={{ color: statusMeta.color }}>{statusMeta.label}</strong>
                </span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={() => setViewSeat(activeInspect)}
            >
              <Eye size={15} /> View From Your Seat
            </button>
            {(activeInspect.effective_status === 'available' || activeInspect.effective_status === 'held_by_me') && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onToggleSeat?.(activeInspect)}
              >
                {selectedSet.has(activeInspect.seat_code) ? 'Remove Seat' : 'Select Seat'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Section Jump Summary */}
      {sectionSummaryList.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
          {sectionSummaryList.map((sec) => (
            <button
              key={sec.code}
              type="button"
              onClick={() => handleSelectPreset(sec.targetPreset)}
              className="card-soft"
              style={{
                textAlign: 'left',
                padding: '9px 11px',
                cursor: 'pointer',
                border: '1px solid rgba(255,255,255,0.08)',
                color: 'inherit',
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold-bright)' }}>{sec.label}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                ₹{sec.price} · {sec.open}/{sec.total} open
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default React.memo(AuditoriumBooking3D);
