import React, { useMemo, useState } from 'react';
import { SEAT_COLORS } from '../lib/auditorium3DLayout.js';

const LEGEND_ITEMS = [
  { key: 'available', color: SEAT_COLORS.available, label: 'Available' },
  { key: 'booked', color: SEAT_COLORS.booked, label: 'Booked' },
  { key: 'selected', color: SEAT_COLORS.selected, label: 'Selected' },
  { key: 'reserved', color: SEAT_COLORS.reserved, label: 'Temporarily Reserved' },
  { key: 'unavailable', color: SEAT_COLORS.unavailable, label: 'Unavailable' },
];

function groupSeatsBySectionAndRow(seats) {
  const sections = {};
  for (const s of seats) {
    if (!sections[s.section_code]) {
      sections[s.section_code] = {
        code: s.section_code,
        label: s.section_label,
        price: s.price,
        rows: {},
      };
    }
    if (!sections[s.section_code].rows[s.row_label]) {
      sections[s.section_code].rows[s.row_label] = [];
    }
    sections[s.section_code].rows[s.row_label].push(s);
  }
  for (const sec of Object.values(sections)) {
    for (const rowList of Object.values(sec.rows)) {
      rowList.sort((a, b) => Number(a.seat_number) - Number(b.seat_number));
    }
  }
  return sections;
}

const ZONE_FILTERS = [
  { key: 'all', label: 'All Sections' },
  { key: 'balcony', label: 'Balcony & Artists' },
  { key: 'arena', label: 'Top & Mid Arena' },
  { key: 'vip', label: 'Media, Front & VIP' },
];

function AuditoriumBooking2D({
  seats = [],
  selectedCodes = [],
  stageConfig = {},
  onToggleSeat,
  holdExpiresAt = null,
}) {
  const [zoneFilter, setZoneFilter] = useState('all');

  const bySection = useMemo(() => groupSeatsBySectionAndRow(seats), [seats]);
  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const renderSectionBlock = (code, emptyText = 'Booked') => {
    const sec = bySection[code];
    if (!sec) return null;
    const rows = Object.entries(sec.rows);
    const availCount = rows.reduce(
      (acc, [, list]) =>
        acc +
        list.filter((x) => {
          const st = x.effective_status || x.status;
          return st === 'available' || st === 'held_by_me';
        }).length,
      0
    );

    return (
      <div className="seat-zone" key={code}>
        <div className="seat-zone-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ color: 'var(--gold-bright)', fontSize: '0.92rem' }}>{sec.label}</strong>
            <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
              ₹{sec.price} / seat
            </span>
          </div>
          <span className={`badge ${availCount > 0 ? 'badge-green' : 'badge-crimson'}`} style={{ fontSize: '0.7rem' }}>
            {availCount > 0 ? `${availCount} Available` : emptyText}
          </span>
        </div>

        {rows.map(([rowLabel, list]) => {
          const rowAvail = list.filter((s) => {
            const st = s.effective_status || s.status;
            return st === 'available' || st === 'held_by_me';
          }).length;

          return (
            <div className="seat-row" key={rowLabel}>
              <span className="seat-row-label">{rowLabel}</span>
              <div className="seat-row-seats">
                {list.map((seat) => {
                  const eff = seat.effective_status || seat.status;
                  const isSelected = selectedSet.has(seat.seat_code);
                  const stateClass = isSelected
                    ? 'selected'
                    : eff === 'held_by_me'
                      ? 'available'
                      : eff === 'reserved'
                        ? 'reserved'
                        : eff === 'unavailable'
                          ? 'unavailable'
                          : eff === 'available'
                            ? 'available'
                            : 'booked';

                  const statusLabel = isSelected
                    ? `Selected · ₹${seat.price}`
                    : eff === 'available' || eff === 'held_by_me'
                      ? `Available · ₹${seat.price}`
                      : eff === 'reserved'
                        ? 'Temporarily Reserved'
                        : eff === 'unavailable'
                          ? 'Unavailable'
                          : 'Booked';

                  return (
                    <button
                      key={seat.seat_code}
                      type="button"
                      className={`seat-btn ${stateClass}`}
                      title={`${sec.label} · Row ${rowLabel} Seat ${seat.seat_number} (${statusLabel})`}
                      onClick={() => onToggleSeat?.(seat)}
                    >
                      {seat.seat_number}
                    </button>
                  );
                })}
              </div>
              <span
                className={`badge ${rowAvail > 0 ? 'badge-green' : 'badge-crimson'}`}
                style={{ fontSize: '0.64rem', padding: '2px 7px', marginLeft: 6 }}
              >
                {rowAvail > 0 ? `Avail (${rowAvail})` : 'Full'}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  const showBalcony = zoneFilter === 'all' || zoneFilter === 'balcony';
  const showArena = zoneFilter === 'all' || zoneFilter === 'arena';
  const showVip = zoneFilter === 'all' || zoneFilter === 'vip';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
          <span>Tap any green seat number to select · Scroll sideways for wide rows</span>
        </div>
      </div>

      {/* Quick Tier Filter Pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {ZONE_FILTERS.map((zf) => (
          <button
            key={zf.key}
            type="button"
            className={`btn btn-sm ${zoneFilter === zf.key ? 'btn-gold' : 'btn-outline'}`}
            style={{ padding: '5px 12px', fontSize: '0.76rem' }}
            onClick={() => setZoneFilter(zf.key)}
          >
            {zf.label}
          </button>
        ))}
      </div>

      {/* Responsive 2D Auditorium Seat Chart */}
      <div className="auditorium-shell">
        <div className="auditorium-stage">
          STAGE · {(stageConfig?.event_title || 'RAYAGADA TALENTED AWARDS').toUpperCase()}
        </div>

        {showBalcony && (
          <>
            <div className="grid-2" style={{ gap: 14 }}>
              {renderSectionBlock('BALCONY_YOUTH_L')}
              {renderSectionBlock('BALCONY_YOUTH_R')}
            </div>
            {renderSectionBlock('ARTISTS_SPECIAL')}
          </>
        )}

        {showArena && (
          <>
            {renderSectionBlock('TOP_ARENA')}
            {renderSectionBlock('MID_ARENA')}
          </>
        )}

        {showVip && (
          <>
            <div className="grid-2" style={{ gap: 14 }}>
              {renderSectionBlock('SIDE_MEDIA_L')}
              {renderSectionBlock('SIDE_MEDIA_R')}
            </div>
            <div className="grid-2" style={{ gap: 14 }}>
              {renderSectionBlock('FRONT_PHOTOGRAPHY')}
              {renderSectionBlock('FRONT_SENIORS')}
              {renderSectionBlock('FAMILY_GUESTS')}
              {renderSectionBlock('CELEBRITY_GUESTS')}
              {renderSectionBlock('VIP_GUESTS')}
              {renderSectionBlock('SPECIAL_GUESTS')}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default React.memo(AuditoriumBooking2D);
