import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Lock,
  QrCode,
  Clock,
  RefreshCw,
  XCircle,
  Box,
  LayoutGrid,
} from 'lucide-react';
import { apiRequest, formatDateOnly, formatDateTime } from '../api.js';
import AuditoriumBooking2D from '../components/AuditoriumBooking2D.jsx';

const AuditoriumBooking3D = lazy(() => import('../components/AuditoriumBooking3D.jsx'));

const PENDING_SEAT_KEY = 'rta_pending_seat_booking';
const HOLDER_ID_KEY = 'rta_seat_holder_id';
const VIEW_MODE_KEY = 'rta_seat_view_mode';
const EMPTY_LIST = [];

function getSeatHolderId() {
  try {
    let id = localStorage.getItem(HOLDER_ID_KEY);
    if (!id) {
      id = `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(HOLDER_ID_KEY, id);
    }
    return id;
  } catch {
    return `h-session-${Math.random().toString(36).slice(2, 8)}`;
  }
}

export default function SeatBookingPage({ meta, uiMode = 'windows' }) {
  const holderId = useMemo(() => getSeatHolderId(), []);
  const seasons = (meta?.seasons || []).filter((s) => s.status !== 'completed');
  const activeSeason = seasons.find((s) => s.is_current) || seasons[0] || meta?.currentSeason || null;
  const isBookingOpen = Boolean(activeSeason && activeSeason.status !== 'completed' && activeSeason.is_registration_open);

  const [liveQr, setLiveQr] = useState(null);
  const paymentQr = liveQr || meta?.payment_qr || {};
  const seatQrUrl = paymentQr.seat_booking_qr_url || '';

  useEffect(() => {
    apiRequest('/api/payment-qr')
      .then((q) => {
        if (q) setLiveQr(q);
      })
      .catch(() => {});
  }, []);

  const [seatData, setSeatData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const selectedCodesRef = useRef(selectedCodes);
  selectedCodesRef.current = selectedCodes;
  const lastSeatSigRef = useRef('');
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);
  const [notice, setNotice] = useState(null);
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY);
      return saved === '2d' ? '2d' : '3d';
    } catch {
      return '3d';
    }
  });

  const handleSwitchViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {
      // ignore storage failure
    }
  };

  const [form, setForm] = useState({
    booker_name: '',
    whatsapp: '',
    email: '',
    payment_method: 'UPI QR',
    payer_reference: '',
  });
  const [checkoutStep, setCheckoutStep] = useState('details'); // 'details' | 'qr_pay'
  const [bookingBusy, setBookingBusy] = useState(false);
  const [trackedBooking, setTrackedBooking] = useState(null); // booking row with approval_state
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [showPosterModal, setShowPosterModal] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState(null);

  const loadSeats = useCallback(async (silent = false) => {
    if (!activeSeason || !isBookingOpen) return;
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest(
        `/api/seasons/${activeSeason.id}/seats?holder_id=${encodeURIComponent(holderId)}`
      );
      const sig =
        (data?.seats || []).map((s) => `${s.seat_code}:${s.effective_status || s.status}`).join('|') +
        '::' +
        JSON.stringify(data?.stage_config || {});
      if (sig !== lastSeatSigRef.current) {
        lastSeatSigRef.current = sig;
        setSeatData(data);
      }
    } catch (err) {
      if (!silent) setNotice({ type: 'error', text: err.message });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeSeason?.id, isBookingOpen, holderId]);

  useEffect(() => {
    loadSeats();
    if (!activeSeason || !isBookingOpen) return undefined;
    const syncTimer = setInterval(() => {
      loadSeats(true);
    }, 15000);
    return () => clearInterval(syncTimer);
  }, [activeSeason?.id, isBookingOpen]);

  const checkPendingBooking = async (sid, code, silent = false) => {
    if (!sid || !code) return;
    if (!silent) setCheckingStatus(true);
    try {
      const res = await apiRequest(
        `/api/seasons/${sid}/seats/lookup?q=${encodeURIComponent(code)}`
      );
      const found = (res.bookings || []).find(
        (b) => b.booking_code?.toUpperCase() === code.toUpperCase()
      );
      if (found) {
        setTrackedBooking(found);
        if (found.approval_state === 'confirmed' || found.approval_state === 'cancelled') {
          localStorage.removeItem(PENDING_SEAT_KEY);
          if (found.approval_state === 'cancelled') loadSeats();
        }
      }
    } catch {
      // ignore
    } finally {
      if (!silent) setCheckingStatus(false);
    }
  };

  // Restore saved pending booking on reload
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PENDING_SEAT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.season_id && parsed?.booking_code) {
          checkPendingBooking(parsed.season_id, parsed.booking_code, true);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Auto-poll every 4s while booking is awaiting admin approval
  useEffect(() => {
    if (trackedBooking?.approval_state !== 'pending_approval') return undefined;
    const sid = trackedBooking.season_id || activeSeason?.id;
    const code = trackedBooking.booking_code;
    if (!sid || !code) return undefined;
    const timer = setInterval(() => {
      checkPendingBooking(sid, code, true);
    }, 4000);
    return () => clearInterval(timer);
  }, [trackedBooking?.approval_state, trackedBooking?.booking_code, trackedBooking?.season_id, activeSeason?.id]);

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

  const syncLockServer = useCallback(async (nextCodes) => {
    if (!activeSeason) return;
    try {
      const res = await apiRequest(`/api/seasons/${activeSeason.id}/seats/lock`, {
        method: 'POST',
        body: { seat_codes: nextCodes, holder_id: holderId },
      });
      setHoldExpiresAt(nextCodes.length > 0 ? res.expires_at : null);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
      await loadSeats(true);
    }
  }, [activeSeason?.id, holderId, loadSeats]);

  const handleSeatTap = useCallback((seat) => {
    setNotice(null);
    const st = seat.effective_status || seat.status;
    if (st === 'unavailable') {
      setNotice({
        type: 'error',
        text: `Unavailable: ${seat.section_label} · Row ${seat.row_label} Seat ${seat.seat_number} is currently blocked by the organizer.`,
      });
      return;
    }
    if (st === 'booked') {
      setNotice({
        type: 'error',
        text: `Not Available: ${seat.section_label} · Row ${seat.row_label} Seat ${seat.seat_number} is already BOOKED.`,
      });
      return;
    }
    if (st === 'reserved') {
      setNotice({
        type: 'error',
        text: `Temporarily Reserved: ${seat.section_label} · Row ${seat.row_label} Seat ${seat.seat_number} is held in another customer's checkout.`,
      });
      return;
    }

    const cur = selectedCodesRef.current;
    let nextCodes = [];
    if (cur.includes(seat.seat_code)) {
      nextCodes = cur.filter((c) => c !== seat.seat_code);
    } else {
      if (cur.length >= 10) {
        setNotice({ type: 'error', text: 'Maximum 10 seats can be booked at once.' });
        return;
      }
      nextCodes = [...cur, seat.seat_code];
    }
    setSelectedCodes(nextCodes);
    void syncLockServer(nextCodes);
  }, [syncLockServer]);

  const handleProceedToQr = (e) => {
    e.preventDefault();
    setNotice(null);
    if (!selectedSeats.length) {
      return setNotice({ type: 'error', text: 'Please select at least one green Available seat in the 3D auditorium.' });
    }
    if (!form.booker_name.trim() || !form.whatsapp.trim()) {
      return setNotice({ type: 'error', text: 'Full Name and WhatsApp Number are required.' });
    }
    setCheckoutStep('qr_pay');
  };

  const handleSubmitQrBooking = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (!selectedSeats.length) {
      return setNotice({ type: 'error', text: 'Please select at least one green Available seat.' });
    }
    try {
      setBookingBusy(true);
      const res = await apiRequest(`/api/seasons/${activeSeason.id}/seats/book`, {
        method: 'POST',
        body: {
          seat_codes: selectedSeats.map((s) => s.seat_code),
          holder_id: holderId,
          ...form,
        },
      });
      setTrackedBooking(res.booking);
      localStorage.setItem(
        PENDING_SEAT_KEY,
        JSON.stringify({ season_id: activeSeason.id, booking_code: res.booking.booking_code })
      );
      setNotice({ type: 'success', text: res.message });
      setSelectedCodes([]);
      setHoldExpiresAt(null);
      setCheckoutStep('details');
      setForm({ booker_name: '', whatsapp: '', email: '', payment_method: 'UPI QR', payer_reference: '' });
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

  return (
    <section className="section">
      <div className="container">
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <Armchair size={13} /> 3D &amp; 2D Biju Patnaik Auditorium · View From Seat &amp; Live Locking
            </span>
            <h1 className="section-title">Auditorium Seat Booking (3D &amp; 2D)</h1>
            <p className="section-sub">
              Choose your own view — explore the <strong>3D Auditorium Hall</strong> (with <strong>View From Your Seat</strong>) or switch anytime to the fast <strong>2D Seat Map</strong>. Both share live availability, 5-minute seat locks, and official QR payment.
            </p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => setShowPosterModal(true)}>
            <ImageIcon size={15} /> Reference Arrangement Poster
          </button>
        </div>

        {notice && (
          <div className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}>
            {notice.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Tracked Booking Status (Waiting / Confirmed / Rejected) */}
        {trackedBooking && (
          trackedBooking.approval_state === 'confirmed' ? (
            <div className="card" style={{ borderColor: 'var(--emerald)', marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <CheckCircle2 size={32} color="#6ee7b7" />
                  <div>
                    <span className="badge badge-green">Admin Payment Approved</span>
                    <h2 style={{ margin: '4px 0 0', color: 'var(--success-text)' }}>
                      Seat Booking Confirmed! · {trackedBooking.booking_code}
                    </h2>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="stat-label">Amount Approved</div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--gold-bright)' }}>
                    ₹{trackedBooking.total_amount}
                  </div>
                </div>
              </div>

              <div className="grid-2" style={{ gap: 14, marginBottom: 14 }}>
                <div className="card-soft">
                  <div><strong>Attendee Name:</strong> {trackedBooking.booker_name}</div>
                  <div><strong>WhatsApp Number:</strong> {trackedBooking.whatsapp}</div>
                  <div><strong>Payment:</strong> {trackedBooking.payment_method} · <code>{trackedBooking.payment_txn_display || trackedBooking.payment_txn_id}</code></div>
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
                    {(trackedBooking.seats || []).map((s) => (
                      <span key={s.seat_code} className="badge badge-gold">
                        {s.section_label} · {s.row_label}-{s.seat_number}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  localStorage.removeItem(PENDING_SEAT_KEY);
                  setTrackedBooking(null);
                }}
              >
                Dismiss Pass
              </button>
            </div>
          ) : trackedBooking.approval_state === 'cancelled' ? (
            <div className="card" style={{ borderColor: '#f43f5e', marginBottom: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                <XCircle size={32} color="#fda4af" />
                <div>
                  <span className="badge badge-crimson">Booking Rejected / Cancelled</span>
                  <h2 style={{ margin: '4px 0 0', color: 'var(--danger-text)' }}>
                    Seat Booking Not Approved ({trackedBooking.booking_code})
                  </h2>
                  <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    Admin could not verify payment or released the seats. Please contact Maa Majhighariani Entertainment Trust (+91 95565 78513).
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  localStorage.removeItem(PENDING_SEAT_KEY);
                  setTrackedBooking(null);
                }}
              >
                Close Notice
              </button>
            </div>
          ) : (
            <div className="card" style={{ borderColor: 'rgba(245, 158, 11, 0.55)', marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Clock size={32} color="#fcd34d" />
                  <div>
                    <span className="badge badge-amber">Waiting For Admin Approval</span>
                    <h2 style={{ margin: '4px 0 0', color: 'var(--gold-bright)' }}>
                      Wait a Second — Confirming Your Seat Booking
                    </h2>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                      Your seats are temporarily held while the Administrator checks your QR payment. Once approved, your confirmed ticket will appear automatically here!
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="stat-label">Submitted Amount</div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--gold-bright)' }}>
                    ₹{trackedBooking.total_amount}
                  </div>
                </div>
              </div>

              <div className="card-soft" style={{ marginBottom: 14 }}>
                <div><strong>Ticket Ref:</strong> <code>{trackedBooking.booking_code}</code></div>
                <div><strong>Name:</strong> {trackedBooking.booker_name} · <strong>WhatsApp:</strong> {trackedBooking.whatsapp}</div>
                <div><strong>Submitted UTR / Ref:</strong> <code>{trackedBooking.payment_txn_display || trackedBooking.payment_txn_id}</code></div>
                <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(trackedBooking.seats || []).map((s) => (
                    <span key={s.seat_code} className="badge badge-gold">
                      {s.section_label} · {s.row_label}-{s.seat_number}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  disabled={checkingStatus}
                  onClick={() =>
                    checkPendingBooking(trackedBooking.season_id || activeSeason?.id, trackedBooking.booking_code, false)
                  }
                >
                  <RefreshCw size={14} />
                  {checkingStatus ? 'Checking...' : 'Check Confirmation Status Now'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    localStorage.removeItem(PENDING_SEAT_KEY);
                    setTrackedBooking(null);
                  }}
                >
                  Hide Status Card
                </button>
              </div>
            </div>
          )
        )}

        {!isBookingOpen ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <Lock size={40} color="var(--gold)" style={{ margin: '0 auto 14px' }} />
            <h2>
              {activeSeason?.status !== 'completed' && activeSeason?.registration_window_state === 'upcoming'
                ? `Season ${activeSeason.season_number} Seat Booking Opens Soon`
                : 'Auditorium Seat Booking Closed — Time Is Off'}
            </h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: 540, margin: '0 auto 18px' }}>
              {activeSeason?.status !== 'completed' && activeSeason?.registration_window_state === 'upcoming' ? (
                <>
                  Auditorium seat booking for <strong>{activeSeason.title}</strong> opens at{' '}
                  <strong>{formatDateTime(activeSeason.reg_start)}</strong> (IST).
                </>
              ) : activeSeason?.status !== 'completed' ? (
                <>
                  Seat booking for <strong>{activeSeason.title}</strong> closed at{' '}
                  <strong>{formatDateTime(activeSeason.reg_end)}</strong>.
                </>
              ) : (
                <>
                  All previous editions are completed and there are no open seat bookings right now. Seat selection &amp; QR booking will unlock automatically when the organization launches a new upcoming season.
                </>
              )}
            </p>
            <button className="btn btn-outline" onClick={() => setShowPosterModal(true)}>
              <ImageIcon size={15} /> Preview Auditorium Layout Plan
            </button>
          </div>
        ) : (
          <>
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
                  <div className="stat-value" style={{ color: 'var(--danger-text)' }}>
                    {seatData.summary.booked + (seatData.summary.reserved || 0)}
                  </div>
                  <div className="stat-label">Booked / Temporarily Held</div>
                </div>
                <div className="stat-tile" style={{ borderColor: 'var(--border)' }}>
                  <div className="stat-value">{selectedSeats.length}</div>
                  <div className="stat-label">Your Selected · ₹{totalAmount}</div>
                </div>
              </div>
            )}

            {loading && !seatData ? (
              <div className="card">Loading Biju Patnaik Auditorium seats...</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 20 }}>
                {/* USER CHOICE: 3D AUDITORIUM HALL OR 2D SEAT MAP */}
                <div
                  className="card-soft"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '12px 16px',
                    borderColor: 'rgba(247, 210, 119, 0.3)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold-bright)' }}>
                      Choose Your Seat Selection View
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      Switch freely between 3D walkthrough and 2D quick seat grid — your selected seats stay synced.
                    </div>
                  </div>
                  <div style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${viewMode === '3d' ? 'btn-gold' : 'btn-outline'}`}
                      onClick={() => handleSwitchViewMode('3d')}
                    >
                      <Box size={15} /> 3D Auditorium Hall
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${viewMode === '2d' ? 'btn-gold' : 'btn-outline'}`}
                      onClick={() => handleSwitchViewMode('2d')}
                    >
                      <LayoutGrid size={15} /> 2D Quick Seat Map
                    </button>
                  </div>
                </div>

                {viewMode === '3d' ? (
                  <Suspense fallback={<div className="card">Loading 3D Biju Patnaik Auditorium...</div>}>
                    <AuditoriumBooking3D
                      seats={seatData?.seats || EMPTY_LIST}
                      sections={seatData?.sections || EMPTY_LIST}
                      selectedCodes={selectedCodes}
                      stageConfig={seatData?.stage_config || meta?.stage_config}
                      onToggleSeat={handleSeatTap}
                      uiMode={uiMode}
                      holdExpiresAt={holdExpiresAt}
                    />
                  </Suspense>
                ) : (
                  <AuditoriumBooking2D
                    seats={seatData?.seats || EMPTY_LIST}
                    selectedCodes={selectedCodes}
                    stageConfig={seatData?.stage_config || meta?.stage_config}
                    onToggleSeat={handleSeatTap}
                    holdExpiresAt={holdExpiresAt}
                  />
                )}

                {/* CHECKOUT (STEP 1 DETAILS -> STEP 2 QR PAYMENT) & LOOKUP */}
                <div className="grid-2" style={{ alignItems: 'start' }}>
                  {checkoutStep === 'details' ? (
                    <form onSubmit={handleProceedToQr} className="card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                          <Ticket size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
                          Step 1 · Seat Details
                        </h2>
                        <span className="badge badge-gold">Total: ₹{totalAmount}</span>
                      </div>

                      {selectedSeats.length === 0 ? (
                        <div className="alert alert-info">
                          <Armchair size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                          <span>
                            Tap any <strong>green Available</strong> seat above to add it to your booking.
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
                        <div className="form-field full">
                          <label className="form-label">Email (Optional)</label>
                          <input
                            type="email"
                            className="input"
                            placeholder="you@example.com"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                          />
                        </div>
                        <div className="form-field full">
                          <button
                            type="submit"
                            className="btn btn-gold"
                            disabled={selectedSeats.length === 0}
                          >
                            <QrCode size={17} />
                            Proceed to Official QR Payment (₹{totalAmount})
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleSubmitQrBooking} className="card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <div>
                          <span className="badge badge-gold">Step 2 of 2 · QR Payment</span>
                          <h2 style={{ margin: '6px 0 0', fontSize: '1.2rem' }}>Scan Official Seat Booking QR</h2>
                        </div>
                        <span className="badge badge-gold" style={{ fontSize: '1rem' }}>₹{totalAmount}</span>
                      </div>

                      <div className="card-soft" style={{ marginBottom: 14, textAlign: 'center' }}>
                        {seatQrUrl ? (
                          <div>
                            <div
                              style={{
                                display: 'inline-block',
                                background: '#ffffff',
                                padding: 10,
                                borderRadius: 12,
                              }}
                            >
                              <img
                                src={seatQrUrl}
                                alt="Official Seat Booking QR Code"
                                style={{ width: 200, height: 200, objectFit: 'contain', display: 'block' }}
                              />
                            </div>
                            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 8 }}>
                              Pay exactly <strong>₹{totalAmount}</strong> for {selectedSeats.length} seat(s)
                              {paymentQr.upi_id ? ` · UPI: ${paymentQr.upi_id}` : ''}
                            </div>
                          </div>
                        ) : (
                          <div style={{ padding: '12px 6px', color: 'var(--text-muted)' }}>
                            <QrCode size={26} color="var(--gold)" style={{ margin: '0 auto 6px' }} />
                            <div style={{ fontWeight: 700, color: 'var(--gold-bright)' }}>
                              Seat Booking QR Pending Admin Upload
                            </div>
                            <div style={{ fontSize: '0.84rem', marginTop: 4 }}>
                              Admin has not uploaded the Seat Booking QR image yet. Contact +91 95565 78513 or pay UPI <code>{paymentQr.upi_id || 'mmetrgda@upi'}</code>.
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="form-field" style={{ marginBottom: 14 }}>
                        <label className="form-label">UPI Transaction ID / UTR Number *</label>
                        <input
                          className="input"
                          required
                          minLength={4}
                          placeholder="Enter 12-digit UTR / Transaction ID after paying"
                          value={form.payer_reference}
                          onChange={(e) => setForm({ ...form, payer_reference: e.target.value })}
                        />
                        <span className="help-text">
                          Booking confirms once Admin verifies your UTR payment.
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        <button type="submit" className="btn btn-gold" style={{ flex: 1 }} disabled={bookingBusy}>
                          <CreditCard size={16} />
                          {bookingBusy ? 'Submitting Payment...' : `I Have Paid ₹${totalAmount} · Submit for Admin Approval`}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => setCheckoutStep('details')}
                        >
                          Back
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Check My Booking */}
                  <div className="card">
                    <h2 style={{ marginBottom: 8, fontSize: '1.25rem' }}>
                      <Phone size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
                      Check My Seat Booking
                    </h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 14 }}>
                      Enter your WhatsApp number or Booking Code (<code>SEAT-...</code>) to check Admin payment approval or retrieve your confirmed pass.
                    </p>

                    <form onSubmit={handleLookup} style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                      <div style={{ flex: 1, position: 'relative' }}>
                        <Search size={15} color="var(--text-dim)" style={{ position: 'absolute', left: 12, top: 13 }} />
                        <input
                          className="input"
                          style={{ paddingLeft: 34 }}
                          placeholder="WhatsApp number or SEAT-..."
                          value={lookupQuery}
                          onChange={(e) => setLookupQuery(e.target.value)}
                        />
                      </div>
                      <button type="submit" className="btn btn-outline">Find</button>
                    </form>

                    {lookupResults !== null && (
                      lookupResults.length === 0 ? (
                        <p style={{ color: 'var(--text-dim)', margin: 0 }}>No bookings found for &ldquo;{lookupQuery}&rdquo;.</p>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {lookupResults.map((b) => (
                            <div key={b.id} className="card-soft">
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, flexWrap: 'wrap', gap: 6 }}>
                                <strong>{b.booking_code}</strong>
                                <span
                                  className={`badge ${
                                    b.approval_state === 'confirmed'
                                      ? 'badge-green'
                                      : b.approval_state === 'cancelled'
                                        ? 'badge-crimson'
                                        : 'badge-amber'
                                  }`}
                                >
                                  {b.approval_state === 'confirmed'
                                    ? 'Confirmed (Paid)'
                                    : b.approval_state === 'cancelled'
                                      ? 'Cancelled / Rejected'
                                      : 'Waiting Admin Approval'}
                                </span>
                              </div>
                              <div style={{ fontSize: '0.86rem' }}>
                                <strong>{b.booker_name}</strong> · {b.whatsapp} · ₹{b.total_amount}
                              </div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginBottom: 6 }}>
                                Submitted: {formatDateTime(b.created_at)}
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
          </>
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
