import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Upload,
  CreditCard,
  CheckCircle2,
  Lock,
  Link as LinkIcon,
  AlertCircle,
  Sparkles,
  FileCheck,
  Clock,
  QrCode,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { apiRequest, formatDateTime, formatDateOnly } from '../api.js';

const PENDING_REG_KEY = 'rta_pending_reg_code';

export default function RegisterPage({ meta, onRefreshMeta, onNavigate }) {
  const seasons = (meta?.seasons || []).filter((s) => s.status !== 'completed');
  const defaultSeason =
    seasons.find((s) => s.is_current) || seasons[0] || meta?.currentSeason || null;

  const [seasonId, setSeasonId] = useState(defaultSeason?.id || '');
  useEffect(() => {
    if (defaultSeason?.id && (!seasonId || !seasons.some((s) => Number(s.id) === Number(seasonId)))) {
      setSeasonId(defaultSeason.id);
    }
  }, [defaultSeason?.id, seasons, seasonId]);
  const selectedSeason =
    (meta?.seasons || []).find((s) => Number(s.id) === Number(seasonId)) || defaultSeason;

  const categories = meta?.categories || [];
  const groupedCategories = useMemo(() => {
    const map = {};
    for (const c of categories) {
      if (!map[c.group_name]) map[c.group_name] = [];
      map[c.group_name].push(c);
    }
    return Object.entries(map);
  }, [categories]);

  const [liveQr, setLiveQr] = useState(null);
  const paymentQr = liveQr || meta?.payment_qr || {};
  const registrationQrUrl = paymentQr.registration_qr_url || '';

  useEffect(() => {
    apiRequest('/api/payment-qr')
      .then((q) => {
        if (q) setLiveQr(q);
      })
      .catch(() => {});
  }, []);

  const [form, setForm] = useState({
    full_name: '',
    category_id: '',
    email: '',
    whatsapp: '',
    full_address: '',
    work_link: '',
  });
  const [passportFile, setPassportFile] = useState(null);
  const [passportPreview, setPassportPreview] = useState('');
  const [workFile, setWorkFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // QR payment + Admin approval state
  const [pendingParticipant, setPendingParticipant] = useState(null);
  const [payerRef, setPayerRef] = useState('');
  const [paying, setPaying] = useState(false);
  const [statusRecord, setStatusRecord] = useState(null); // { confirmation_state, participant }
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [lookupCode, setLookupCode] = useState('');

  const fetchStatusByCode = async (code, silent = false) => {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return;
    if (!silent) setCheckingStatus(true);
    try {
      const res = await apiRequest(`/api/registrations/status?code=${encodeURIComponent(clean)}`);
      setStatusRecord(res);
      if (res.confirmation_state === 'confirmed' || res.confirmation_state === 'rejected') {
        localStorage.removeItem(PENDING_REG_KEY);
        if (res.confirmation_state === 'confirmed') {
          onRefreshMeta?.();
        }
      }
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setCheckingStatus(false);
    }
  };

  // Restore active pending code after reload
  useEffect(() => {
    const saved = localStorage.getItem(PENDING_REG_KEY);
    if (saved) {
      fetchStatusByCode(saved, true);
    }
  }, []);

  // Poll every 4s while waiting for Admin payment approval
  useEffect(() => {
    if (statusRecord?.confirmation_state !== 'pending_approval') return undefined;
    const code = statusRecord.participant?.registration_code;
    if (!code) return undefined;
    const timer = setInterval(() => {
      fetchStatusByCode(code, true);
    }, 4000);
    return () => clearInterval(timer);
  }, [statusRecord?.confirmation_state, statusRecord?.participant?.registration_code]);

  const handlePassportChange = (e) => {
    const file = e.target.files?.[0];
    setPassportFile(file || null);
    if (file) {
      setPassportPreview(URL.createObjectURL(file));
    } else {
      setPassportPreview('');
    }
  };

  const handleSubmitDetails = async (e) => {
    e.preventDefault();
    setError('');
    if (!selectedSeason) return setError('No active season selected.');
    if (!selectedSeason.is_registration_open) {
      return setError('Online registration is currently outside the Admin-configured time period.');
    }
    if (!passportFile) {
      return setError('Please upload a passport-size photo.');
    }
    if (!form.work_link.trim() && !workFile) {
      return setError('Please attach your work/performance link or upload a performance file.');
    }

    try {
      setSubmitting(true);
      const fd = new FormData();
      fd.append('season_id', selectedSeason.id);
      fd.append('category_id', form.category_id);
      fd.append('full_name', form.full_name);
      fd.append('email', form.email);
      fd.append('whatsapp', form.whatsapp);
      fd.append('full_address', form.full_address);
      fd.append('work_link', form.work_link);
      fd.append('passport_photo', passportFile);
      if (workFile) fd.append('work_file', workFile);

      const data = await apiRequest('/api/registrations', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setPendingParticipant(data.participant);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitQrPayment = async (e) => {
    e.preventDefault();
    if (!pendingParticipant) return;
    setError('');
    try {
      setPaying(true);
      const data = await apiRequest(`/api/registrations/${pendingParticipant.id}/pay`, {
        method: 'POST',
        body: { payment_method: 'UPI QR', payer_reference: payerRef },
      });
      localStorage.setItem(PENDING_REG_KEY, data.participant.registration_code);
      setStatusRecord({
        confirmation_state: data.confirmation_state || 'pending_approval',
        participant: data.participant,
      });
      setPendingParticipant(null);
      setPayerRef('');
    } catch (err) {
      setError(err.message);
    } finally {
      setPaying(false);
    }
  };

  const resetForm = () => {
    localStorage.removeItem(PENDING_REG_KEY);
    setForm({
      full_name: '',
      category_id: '',
      email: '',
      whatsapp: '',
      full_address: '',
      work_link: '',
    });
    setPassportFile(null);
    setPassportPreview('');
    setWorkFile(null);
    setStatusRecord(null);
    setPendingParticipant(null);
    setPayerRef('');
    setError('');
  };

  const handleLookupStatus = async (e) => {
    e.preventDefault();
    setError('');
    await fetchStatusByCode(lookupCode, false);
  };

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 920 }}>
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <Sparkles size={12} /> No Login Required · QR Payment &amp; Admin Verification
            </span>
            <h1 className="section-title">Participant Talent Registration</h1>
            <p className="section-sub">
              Social media creators, actors, singers, directors, folk artists, technicians, and junior talents can register online when a season opens, pay via Admin&apos;s official QR code, and receive instant confirmation upon Admin approval.
            </p>
          </div>
        </div>

        {/* Season Banner */}
        {selectedSeason && (
          <div className="card-soft" style={{ marginBottom: 22, borderColor: 'var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                  {selectedSeason.status === 'completed' ? 'Latest Edition' : 'Active Registration Season'}
                </div>
                <div style={{ fontWeight: 700, fontSize: '1.08rem', color: 'var(--gold-bright)' }}>
                  {selectedSeason.title} · Event: {formatDateOnly(selectedSeason.event_date)}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
                  Window: {formatDateTime(selectedSeason.reg_start)} to {formatDateTime(selectedSeason.reg_end)}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className={`badge ${selectedSeason.is_registration_open ? 'badge-green' : 'badge-crimson'}`}>
                  {selectedSeason.is_registration_open ? 'Registration Open' : 'Time Is Off · Closed'}
                </div>
                <div style={{ marginTop: 6, fontSize: '0.92rem' }}>
                  Fixed Entry Fee: <strong style={{ color: 'var(--gold-bright)' }}>₹{selectedSeason.registration_fee}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="alert alert-error">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Confirmation / Waiting for Admin Approval State */}
        {statusRecord ? (
          statusRecord.confirmation_state === 'confirmed' ? (
            <div className="card" style={{ borderColor: 'var(--emerald)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                <CheckCircle2 size={34} color="#6ee7b7" />
                <div>
                  <span className="badge badge-green">Admin Payment Approved</span>
                  <h2 style={{ margin: '4px 0 0', color: 'var(--success-text)' }}>
                    Registration Confirmed!
                  </h2>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    Your payment was accepted by the Administrator. You are now an official verified nominee.
                  </div>
                </div>
              </div>

              <div className="card-soft" style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                  {statusRecord.participant.passport_photo_path && (
                    <img
                      src={statusRecord.participant.passport_photo_path}
                      alt={statusRecord.participant.full_name}
                      className="avatar"
                      style={{ width: 84, height: 96 }}
                    />
                  )}
                  <div style={{ flex: 1 }}>
                    <div className="badge badge-gold" style={{ marginBottom: 6 }}>
                      Reg Code: {statusRecord.participant.registration_code}
                    </div>
                    <h3 style={{ margin: '0 0 4px' }}>{statusRecord.participant.full_name}</h3>
                    <div style={{ fontSize: '0.9rem', color: 'var(--gold-bright)' }}>
                      {statusRecord.participant.category_name}
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 6 }}>
                      <div>Season: {statusRecord.participant.season_title}</div>
                      <div>
                        Fee Approved: <strong>₹{statusRecord.participant.payment_amount}</strong> ({statusRecord.participant.payment_method}) · Ref:{' '}
                        <code>{statusRecord.participant.payment_txn_id}</code>
                      </div>
                      <div>WhatsApp: {statusRecord.participant.whatsapp} · Email: {statusRecord.participant.email}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <button className="btn btn-gold" onClick={() => onNavigate('vote')}>
                  View on Public Voting Page
                </button>
                <button className="btn btn-outline" onClick={resetForm}>
                  Register Another Participant
                </button>
              </div>
            </div>
          ) : statusRecord.confirmation_state === 'rejected' ? (
            <div className="card" style={{ borderColor: '#f43f5e' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <XCircle size={34} color="#fda4af" />
                <div>
                  <span className="badge badge-crimson">Payment Rejected</span>
                  <h2 style={{ margin: '4px 0 0', color: 'var(--danger-text)' }}>
                    Payment Not Approved
                  </h2>
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    The administrator could not verify payment reference <code>{statusRecord.participant.payment_txn_id || 'N/A'}</code> for code{' '}
                    <strong>{statusRecord.participant.registration_code}</strong>. Please contact Maa Majhighariani Entertainment Trust (+91 95565 78513).
                  </div>
                </div>
              </div>
              <button className="btn btn-outline" onClick={resetForm}>
                Start New Registration
              </button>
            </div>
          ) : (
            <div className="card" style={{ borderColor: 'rgba(245, 158, 11, 0.55)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <Clock size={34} color="#fcd34d" />
                <div>
                  <span className="badge badge-amber">Waiting For Admin Approval</span>
                  <h2 style={{ margin: '4px 0 0', color: 'var(--gold-bright)' }}>
                    Wait a Second — Confirming Your Registration
                  </h2>
                  <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                    Your payment details have been sent to the Administrator. Once your payment is accepted by Admin, your confirmed registration pass will appear on this screen automatically!
                  </div>
                </div>
              </div>

              <div className="card-soft" style={{ marginBottom: 18 }}>
                <div><strong>Applicant:</strong> {statusRecord.participant.full_name}</div>
                <div><strong>Category:</strong> {statusRecord.participant.category_name}</div>
                <div><strong>Registration Code:</strong> <code>{statusRecord.participant.registration_code}</code></div>
                <div><strong>Submitted Payment Ref / UTR:</strong> <code>{statusRecord.participant.payment_txn_id}</code></div>
                <div><strong>Entry Fee:</strong> ₹{statusRecord.participant.payment_amount}</div>
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={checkingStatus}
                  onClick={() => fetchStatusByCode(statusRecord.participant.registration_code, false)}
                >
                  <RefreshCw size={15} />
                  {checkingStatus ? 'Checking...' : 'Check Confirmation Status Now'}
                </button>
                <button type="button" className="btn btn-outline" onClick={resetForm}>
                  Clear / New Entry
                </button>
              </div>
            </div>
          )
        ) : pendingParticipant ? (
          /* Step 2: Official QR Code Payment Checkout */
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <span className="badge badge-gold">Step 2 of 2 · Official QR Code Payment</span>
                <h2 style={{ margin: '8px 0 0' }}>Scan Admin QR Code &amp; Submit Payment</h2>
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--gold-bright)' }}>
                ₹{pendingParticipant.payment_amount}
              </div>
            </div>

            <div className="alert alert-info">
              <FileCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                Application saved for <strong>{pendingParticipant.full_name}</strong> in{' '}
                <strong>{pendingParticipant.category_name}</strong> (Ref: <code>{pendingParticipant.registration_code}</code>).
                Pay exactly <strong>₹{pendingParticipant.payment_amount}</strong> using the official QR code below, then enter your UTR / Transaction ID to submit for Admin approval.
              </div>
            </div>

            <div className="card-soft" style={{ marginBottom: 18, textAlign: 'center' }}>
              {registrationQrUrl ? (
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--gold-bright)', marginBottom: 10 }}>
                    <QrCode size={16} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
                    Official Registration Payment QR Code
                  </div>
                  <div
                    style={{
                      display: 'inline-block',
                      background: '#ffffff',
                      padding: 12,
                      borderRadius: 14,
                      boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
                    }}
                  >
                    <img
                      src={registrationQrUrl}
                      alt="Official Registration Payment QR Code"
                      style={{ width: 220, height: 220, objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 10 }}>
                    Scan with PhonePe / Google Pay / Paytm / BHIM · Pay <strong>₹{pendingParticipant.payment_amount}</strong>
                    {paymentQr.upi_id && (
                      <>
                        {' '}
                        · UPI: <code>{paymentQr.upi_id}</code>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ padding: '14px 8px', color: 'var(--text-muted)' }}>
                  <QrCode size={28} color="var(--gold)" style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontWeight: 700, color: 'var(--gold-bright)' }}>
                    Official Registration QR Code Pending Admin Upload
                  </div>
                  <div style={{ fontSize: '0.86rem', marginTop: 4 }}>
                    Admin has not uploaded the Registration QR image yet. Contact Maa Majhighariani Entertainment Trust (+91 95565 78513) or UPI <code>{paymentQr.upi_id || 'mmetrgda@upi'}</code>.
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSubmitQrPayment} className="form-grid">
              <div className="form-field full">
                <label className="form-label">UPI Transaction ID / UTR Number *</label>
                <input
                  className="input"
                  required
                  minLength={4}
                  placeholder="Enter your 12-digit UTR / UPI transaction number after paying"
                  value={payerRef}
                  onChange={(e) => setPayerRef(e.target.value)}
                />
                <span className="help-text">
                  Admin will verify this Transaction ID against the trust account before confirming your registration.
                </span>
              </div>

              <div className="form-field full" style={{ display: 'flex', flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-gold" disabled={paying}>
                  <CreditCard size={17} />
                  {paying
                    ? 'Submitting Payment...'
                    : `I Have Paid ₹${pendingParticipant.payment_amount} · Submit for Admin Approval`}
                </button>
                <button type="button" className="btn btn-outline" onClick={resetForm}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        ) : !selectedSeason || !selectedSeason.is_registration_open ? (
          /* Locked Outside Time Period */
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <Lock size={40} color="var(--gold)" style={{ margin: '0 auto 14px' }} />
            <h2>
              {selectedSeason?.status !== 'completed' && selectedSeason?.registration_window_state === 'upcoming'
                ? `Season ${selectedSeason.season_number} Registration Opens Soon`
                : 'Online Registration Closed — Time Is Off'}
            </h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: 540, margin: '0 auto 18px' }}>
              {selectedSeason?.status !== 'completed' && selectedSeason?.registration_window_state === 'upcoming' ? (
                <>
                  Registration for <strong>{selectedSeason.title}</strong> starts at{' '}
                  <strong>{formatDateTime(selectedSeason.reg_start)}</strong> (IST) and closes at{' '}
                  <strong>{formatDateTime(selectedSeason.reg_end)}</strong>.
                </>
              ) : selectedSeason?.status !== 'completed' ? (
                <>
                  The online registration window for <strong>{selectedSeason.title}</strong> ended at{' '}
                  <strong>{formatDateTime(selectedSeason.reg_end)}</strong>.
                </>
              ) : (
                <>
                  All previous editions are completed and online registration is currently closed. Registration opens automatically when the organization launches a new upcoming season.
                </>
              )}
            </p>
            <button className="btn btn-outline" onClick={() => onNavigate('seasons')}>
              View Season Schedule
            </button>
          </div>
        ) : (
          /* Registration Form Step 1 */
          <form onSubmit={handleSubmitDetails} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0 }}>Step 1 of 2 · Participant Details</h2>
              <span className="badge badge-gold">Fee: ₹{selectedSeason.registration_fee}</span>
            </div>

            <div className="form-grid">
              {seasons.length > 1 && (
                <div className="form-field full">
                  <label className="form-label">Select Season</label>
                  <select
                    className="select"
                    value={seasonId}
                    onChange={(e) => setSeasonId(e.target.value)}
                  >
                    {seasons.map((s) => (
                      <option key={s.id} value={s.id}>
                        Season {s.season_number} — {s.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="form-field">
                <label className="form-label">Full Name *</label>
                <input
                  className="input"
                  required
                  placeholder="Enter participant full name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label">Talent Category (42 Categories) *</label>
                <select
                  className="select"
                  required
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                >
                  <option value="">-- Choose Talent Category --</option>
                  {groupedCategories.map(([group, items]) => (
                    <optgroup key={group} label={group}>
                      {items.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Email Address *</label>
                <input
                  type="email"
                  className="input"
                  required
                  placeholder="artist@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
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
                <label className="form-label">Full Postal Address *</label>
                <textarea
                  className="textarea"
                  required
                  placeholder="House/Street, Village/Town, District, PIN Code, State"
                  value={form.full_address}
                  onChange={(e) => setForm({ ...form, full_address: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label">
                  <LinkIcon size={13} style={{ display: 'inline', marginRight: 5 }} />
                  Work / Performance Link (YouTube, Reel, Drive)
                </label>
                <input
                  type="url"
                  className="input"
                  placeholder="https://youtube.com/... or https://instagram.com/..."
                  value={form.work_link}
                  onChange={(e) => setForm({ ...form, work_link: e.target.value })}
                />
                <span className="help-text">Provide a performance link, upload a work file, or both.</span>
              </div>

              <div className="form-field">
                <label className="form-label">
                  <Upload size={13} style={{ display: 'inline', marginRight: 5 }} />
                  Upload Performance / Work File (Video, Audio, Image, PDF)
                </label>
                <input
                  type="file"
                  className="input"
                  accept="video/*,audio/*,image/*,.pdf"
                  onChange={(e) => setWorkFile(e.target.files?.[0] || null)}
                />
                <span className="help-text">
                  {workFile ? `Selected: ${workFile.name}` : 'Max size 20 MB (optional if link provided)'}
                </span>
              </div>

              <div className="form-field full">
                <label className="form-label">Passport-Size Photograph * (JPG/PNG)</label>
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                  {passportPreview ? (
                    <img src={passportPreview} alt="Passport preview" className="avatar" />
                  ) : (
                    <div className="avatar-placeholder">Photo</div>
                  )}
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <input
                      type="file"
                      className="input"
                      required
                      accept="image/*"
                      onChange={handlePassportChange}
                    />
                    <span className="help-text">Clear passport-size portrait shown on the official nominee card.</span>
                  </div>
                </div>
              </div>

              <div className="form-field full" style={{ marginTop: 6 }}>
                <button type="submit" className="btn btn-gold" disabled={submitting}>
                  <UserPlus size={18} />
                  {submitting
                    ? 'Saving Application...'
                    : `Continue to QR Payment (₹${selectedSeason.registration_fee})`}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Quick Status Check Card */}
        {!statusRecord && !pendingParticipant && (
          <div className="card-soft" style={{ marginTop: 22 }}>
            <div style={{ fontWeight: 700, marginBottom: 6, fontSize: '0.96rem' }}>
              Already Submitted QR Payment? Check Approval Status
            </div>
            <form onSubmit={handleLookupStatus} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
                <Search size={15} color="var(--text-dim)" style={{ position: 'absolute', left: 12, top: 13 }} />
                <input
                  className="input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Enter Registration Code (e.g. RTA-S4-...)"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-outline" disabled={checkingStatus}>
                {checkingStatus ? 'Checking...' : 'Check Status'}
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
