import React, { useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Search,
  Image as ImageIcon,
  Ticket,
  Phone,
  MapPin,
  Calendar,
  X,
} from 'lucide-react';
import { apiRequest, formatDateOnly, formatDateTime } from '../api.js';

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
  return sections;
}

export default function SeatBookingPage({ meta }) {
  const seasons = (meta?.seasons || []).filter((s) => s.status !== 'completed');
  const activeSeason = seasons.find((s) => s.is_current) || seasons[0] || meta?.currentSeason || null;

  const [seatData, setSeatData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [notice, setNotice] = useState(null);

  const [form, setForm] = useState({
    booker_name: '',
    whatsapp: '',
    email: '',
    payment_method: 'UPI',
    payer_reference: '',
  });
  const [bookingBusy, setBookingBusy] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const [showPosterModal, setShowPosterModal] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState(null);

  const loadSeats = async () => {
    if (!activeSeason) return;
    setLoading(true);
    try {
      const data = await apiRequest(`/api/seasons/${activeSeason.id}/seats`);
      setSeatData(data);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSeats();
  }, [activeSeason?.id]);

  const bySection = useMemo(
    () => groupSeatsBySectionAndRow(seatData?.seats || []),
    [seatData?.seats]
  );

  const seatMap = useMemo(() => {
    const m = new Map();
    for (const s of seatData?.seats || []) {
      m.set(s.seat_code, s);
    }
    return m;
  }, [seatData?.seats]);

  const selectedSeats = useMemo(
    () => selectedCodes.map((c) => seatMap.get(c)).filter(Boolean),
    [selectedCodes, seatMap]
  );

  const totalAmount = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + Number(s.price), 0),
    [selectedSeats]
  );

  const handleSeatTap = (seat) => {
    setNotice(null);
    if (seat.status !== 'available') {
      setNotice({
        type: 'error',
        text: `Not Available: ${seat.section_label} · Row ${seat.row_label} Seat ${seat.seat_number} is already BOOKED. Please select a green Available seat.`,
      });
      return;
    }

    setSelectedCodes((prev) => {
      if (prev.includes(seat.seat_code)) {
        return prev.filter((c) => c !== seat.seat_code);
      }
      if (prev.length >= 10) {
        setNotice({ type: 'error', text: 'Maximum 10 seats can be booked at once.' });
        return prev;
      }
      return [...prev, seat.seat_code];
    });
  };

  const handleBookSeats = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (!selectedSeats.length) {
      return setNotice({ type: 'error', text: 'Please select at least one green Available seat on the map.' });
    }
    try {
      setBookingBusy(true);
      const res = await apiRequest(`/api/seasons/${activeSeason.id}/seats/book`, {
        method: 'POST',
        body: {
          seat_codes: selectedSeats.map((s) => s.seat_code),
          ...form,
        },
      });
      setConfirmedBooking(res.booking);
      setNotice({ type: 'success', text: res.message });
      setSelectedCodes([]);
      setForm({ booker_name: '', whatsapp: '', email: '', payment_method: 'UPI', payer_reference: '' });
      await loadSeats();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
      await loadSeats();
    } finally {
      setBookingBusy(false);
    }
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!lookupQuery.trim() || !activeSeason) return;
    try {
      const res = await apiRequest(
        `/api/seasons/${activeSeason.id}/seats/lookup?q=${encodeURIComponent(lookupQuery.trim())}`
      );
      setLookupResults(res.bookings || []);
    } catch {
      setLookupResults([]);
    }
  };

  const renderSectionBlock = (code, badgeText) => {
    const sec = bySection[code];
    if (!sec) return null;
    const rows = Object.entries(sec.rows);
    const availCount = rows.reduce(
      (acc, [, list]) => acc + list.filter((x) => x.status === 'available').length,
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
            {availCount > 0 ? `${availCount} Available` : badgeText || 'Booked'}
          </span>
        </div>

        {rows.map(([rowLabel, list]) => {
          const rowAvail = list.filter((s) => s.status === 'available').length;
          return (
            <div className="seat-row" key={rowLabel}>
              <span className="seat-row-label">{rowLabel}</span>
              <div className="seat-row-seats">
                {list.map((seat) => {
                  const isSelected = selectedCodes.includes(seat.seat_code);
                  const stateClass = isSelected ? 'selected' : seat.status;
                  return (
                    <button
                      key={seat.seat_code}
                      type="button"
                      className={`seat-btn ${stateClass}`}
                      title={`${sec.label} · Row ${rowLabel} Seat ${seat.seat_number} (${
                        seat.status === 'available' ? `Available · ₹${seat.price}` : 'Booked / Not Available'
                      })`}
                      onClick={() => handleSeatTap(seat)}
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
                {rowAvail > 0 ? `Avail (${rowAvail})` : 'Booked'}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section className="section">
      <div className="container">
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <Armchair size={13} /> BookMyShow-Style Seat Selection · Biju Patnaik Auditorium
            </span>
            <h1 className="section-title">Auditorium Seat Booking</h1>
            <p className="section-sub">
              Select green <strong>Available</strong> seats on the official auditorium map, enter your name and WhatsApp number, and pay the Admin-configured seat amount for instant booking confirmation.
            </p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => setShowPosterModal(true)}>
            <ImageIcon size={15} /> View Original Layout Poster
          </button>
        </div>

        {/* Event & Availability Summary */}
        {seatData && (
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="stat-tile">
              <div className="stat-value">{seatData.summary.total}</div>
              <div className="stat-label">Total Auditorium Seats</div>
            </div>
            <div className="stat-tile" style={{ borderColor: 'rgba(16, 185, 129, 0.45)' }}>
              <div className="stat-value" style={{ color: 'var(--success-text)' }}>{seatData.summary.available}</div>
              <div className="stat-label">Available Seats (Open)</div>
            </div>
            <div className="stat-tile" style={{ borderColor: 'rgba(190, 18, 60, 0.4)' }}>
              <div className="stat-value" style={{ color: 'var(--danger-text)' }}>{seatData.summary.booked}</div>
              <div className="stat-label">Booked / Not Available</div>
            </div>
            <div className="stat-tile" style={{ borderColor: 'var(--border)' }}>
              <div className="stat-value">{selectedSeats.length}</div>
              <div className="stat-label">Your Selected · ₹{totalAmount}</div>
            </div>
          </div>
        )}

        {notice && (
          <div className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}>
            {notice.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Confirmed Ticket Card */}
        {confirmedBooking && (
          <div className="card" style={{ borderColor: 'var(--emerald)', marginBottom: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <CheckCircle2 size={32} color="#6ee7b7" />
                <div>
                  <span className="badge badge-green">Seat Booking Confirmed</span>
                  <h2 style={{ margin: '4px 0 0', color: 'var(--success-text)' }}>
                    Ticket Code: {confirmedBooking.booking_code}
                  </h2>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="stat-label">Amount Paid</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--gold-bright)' }}>
                  ₹{confirmedBooking.total_amount}
                </div>
              </div>
            </div>

            <div className="grid-2" style={{ gap: 14 }}>
              <div className="card-soft">
                <div><strong>Attendee Name:</strong> {confirmedBooking.booker_name}</div>
                <div><strong>WhatsApp Number:</strong> {confirmedBooking.whatsapp}</div>
                <div><strong>Payment:</strong> {confirmedBooking.payment_method} · <code>{confirmedBooking.payment_txn_id}</code></div>
              </div>
              <div className="card-soft">
                <div>
                  <Calendar size={14} style={{ display: 'inline', marginRight: 5 }} color="var(--gold)" />
                  <strong>Event:</strong> {formatDateOnly(activeSeason?.event_date)}
                </div>
                <div>
                  <MapPin size={14} style={{ display: 'inline', marginRight: 5 }} color="var(--gold)" />
                  <strong>Venue:</strong> {activeSeason?.venue}
                </div>
                <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(confirmedBooking.seats || []).map((s) => (
                    <span key={s.seat_code} className="badge badge-gold">
                      {s.section_label} · {s.row_label}-{s.seat_number}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="card-soft" style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', fontSize: '0.88rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span className="seat-legend-box" style={{ background: 'rgba(16, 185, 129, 0.22)', border: '1px solid #10b981' }} />
              <strong style={{ color: 'var(--success-text)' }}>Available</strong> (Click to select)
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span className="seat-legend-box" style={{ background: 'linear-gradient(135deg, #F6DBC0, #F8F4E9)', border: '1px solid #F8F4E9' }} />
              <strong style={{ color: 'var(--gold-bright)' }}>Selected</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <span className="seat-legend-box" style={{ background: 'rgba(147, 80, 115, 0.28)', border: '1px solid #fda4af' }} />
              <strong style={{ color: 'var(--danger-text)' }}>Booked / Not Available</strong>
            </span>
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Scroll horizontally inside wide rows on mobile screens.
          </div>
        </div>

        {/* Main Auditorium + Checkout Split */}
        {loading && !seatData ? (
          <div className="card">Loading auditorium seat map...</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 24 }}>
            {/* AUDITORIUM SEAT MAP */}
            <div className="auditorium-shell">
              <div className="auditorium-stage">
                STAGE · RAYAGADA TALENTED AWARDS
              </div>

              {/* BALCONY YOUTH LEFT & RIGHT */}
              <div className="grid-2" style={{ gap: 14 }}>
                {renderSectionBlock('BALCONY_YOUTH_L', 'Booked')}
                {renderSectionBlock('BALCONY_YOUTH_R', 'Booked')}
              </div>

              {/* ARTISTS (₹1 SPECIAL) */}
              {renderSectionBlock('ARTISTS_SPECIAL', 'Booked')}

              {/* TOP ARENA */}
              {renderSectionBlock('TOP_ARENA', 'Booked')}

              {/* MID ARENA */}
              {renderSectionBlock('MID_ARENA', 'Booked')}

              {/* SIDE FRONT ROW MEDIA (LEFT & RIGHT) */}
              <div className="grid-2" style={{ gap: 14 }}>
                {renderSectionBlock('SIDE_MEDIA_L', 'Booked')}
                {renderSectionBlock('SIDE_MEDIA_R', 'Booked')}
              </div>

              {/* FRONT ROW PHOTOGRAPHY / SENIORS / FAMILY / CELEBRITY / VIP / SPECIAL GUESTS */}
              <div className="grid-2" style={{ gap: 14 }}>
                {renderSectionBlock('FRONT_PHOTOGRAPHY', 'Booked')}
                {renderSectionBlock('FRONT_SENIORS', 'Booked')}
                {renderSectionBlock('FAMILY_GUESTS', 'Booked')}
                {renderSectionBlock('CELEBRITY_GUESTS', 'Booked')}
                {renderSectionBlock('VIP_GUESTS', 'Booked')}
                {renderSectionBlock('SPECIAL_GUESTS', 'Booked')}
              </div>
            </div>

            {/* BOOKMYSHOW CHECKOUT & TICKET LOOKUP */}
            <div className="grid-2" style={{ alignItems: 'start' }}>
              <form onSubmit={handleBookSeats} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                    <Ticket size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
                    Complete Your Seat Booking
                  </h2>
                  <span className="badge badge-gold">Total: ₹{totalAmount}</span>
                </div>

                {selectedSeats.length === 0 ? (
                  <div className="alert alert-info">
                    <Armchair size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      Tap any <strong>green Available</strong> seat above (such as Balcony Youth Rows A–B or Top Arena Rows A–C) to add it to your booking.
                    </span>
                  </div>
                ) : (
                  <div className="card-soft" style={{ marginBottom: 16 }}>
                    <div className="stat-label" style={{ marginBottom: 8 }}>
                      Selected Seats ({selectedSeats.length})
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {selectedSeats.map((s) => (
                        <span
                          key={s.seat_code}
                          className="badge badge-gold"
                          style={{ cursor: 'pointer' }}
                          onClick={() => handleSeatTap(s)}
                          title="Click to remove seat"
                        >
                          {s.section_label} · {s.row_label}-{s.seat_number} (₹{s.price}) ✕
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Full Name *</label>
                    <input
                      className="input"
                      required
                      placeholder="Enter your name"
                      value={form.booker_name}
                      onChange={(e) => setForm({ ...form, booker_name: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">WhatsApp Number *</label>
                    <input
                      type="tel"
                      className="input"
                      required
                      placeholder="+91 98765 43210"
                      value={form.whatsapp}
                      onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Email (Optional)</label>
                    <input
                      type="email"
                      className="input"
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Payment Mode</label>
                    <select
                      className="select"
                      value={form.payment_method}
                      onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                    >
                      <option value="UPI">UPI (mmetrgda@upi)</option>
                      <option value="Card">Debit / Credit Card</option>
                      <option value="NetBanking">NetBanking</option>
                    </select>
                  </div>
                  <div className="form-field full">
                    <label className="form-label">UPI / Payment Reference (Optional in Demo Mode)</label>
                    <input
                      className="input"
                      placeholder="UTR / Reference number"
                      value={form.payer_reference}
                      onChange={(e) => setForm({ ...form, payer_reference: e.target.value })}
                    />
                  </div>
                  <div className="form-field full">
                    <button
                      type="submit"
                      className="btn btn-gold"
                      disabled={bookingBusy || selectedSeats.length === 0}
                    >
                      <CreditCard size={17} />
                      {bookingBusy
                        ? 'Confirming Booking...'
                        : `Pay ₹${totalAmount} & Confirm Seat Booking`}
                    </button>
                  </div>
                </div>
              </form>

              {/* Check My Booking */}
              <div className="card">
                <h2 style={{ marginBottom: 8, fontSize: '1.25rem' }}>
                  <Phone size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
                  Check My Seat Booking
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 14 }}>
                  Already booked? Enter your WhatsApp number or Booking Code (`SEAT-S3-...`) to retrieve your confirmed seat pass.
                </p>

                <form onSubmit={handleLookup} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <Search size={15} color="var(--text-dim)" style={{ position: 'absolute', left: 12, top: 13 }} />
                    <input
                      className="input"
                      style={{ paddingLeft: 34 }}
                      placeholder="WhatsApp number or SEAT-S3-..."
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-outline">Find</button>
                </form>

                {lookupResults !== null && (
                  lookupResults.length === 0 ? (
                    <p style={{ color: 'var(--text-dim)', margin: 0 }}>No confirmed bookings found for &ldquo;{lookupQuery}&rdquo;.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {lookupResults.map((b) => (
                        <div key={b.id} className="card-soft" style={{ borderColor: 'rgba(16,185,129,0.4)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <strong style={{ color: 'var(--success-text)' }}>{b.booking_code}</strong>
                            <span className="badge badge-gold">₹{b.total_amount}</span>
                          </div>
                          <div style={{ fontSize: '0.86rem' }}>
                            <strong>{b.booker_name}</strong> · {b.whatsapp}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginBottom: 6 }}>
                            Booked: {formatDateTime(b.created_at)}
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                            {b.seats.map((s) => (
                              <span key={s.seat_code} className="badge badge-muted" style={{ fontSize: '0.7rem' }}>
                                {s.section_label} {s.row_label}-{s.seat_number}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {/* Reference Poster Modal */}
        {showPosterModal && (
          <div className="modal-backdrop" onClick={() => setShowPosterModal(false)}>
            <div className="modal-card" style={{ maxWidth: 880 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="badge badge-gold">Official Auditorium Seats Arrangement</span>
                <button
                  onClick={() => setShowPosterModal(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>
              <img
                src="/assets/auditorium-plan.jpg"
                alt="Auditorium Seats Arrangement"
                style={{ width: '100%', borderRadius: 10 }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
