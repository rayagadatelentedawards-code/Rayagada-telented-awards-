import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { apiRequest, formatDateTime, formatDateOnly } from '../api.js';

export default function RegisterPage({ meta, onRefreshMeta, onNavigate }) {
  const seasons = (meta?.seasons || []).filter((s) => s.status !== 'completed');
  const defaultSeason =
    seasons.find((s) => s.is_current) || seasons[0] || meta?.currentSeason || null;

  const [seasonId, setSeasonId] = useState(defaultSeason?.id || '');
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

  // Payment step state
  const [pendingParticipant, setPendingParticipant] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [payerRef, setPayerRef] = useState('');
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState(null);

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

  const handleCompletePayment = async (e) => {
    e.preventDefault();
    if (!pendingParticipant) return;
    setError('');
    try {
      setPaying(true);
      const data = await apiRequest(`/api/registrations/${pendingParticipant.id}/pay`, {
        method: 'POST',
        body: { payment_method: paymentMethod, payer_reference: payerRef },
      });
      setReceipt(data.participant);
      setPendingParticipant(null);
      await onRefreshMeta();
    } catch (err) {
      setError(err.message);
    } finally {
      setPaying(false);
    }
  };

  const resetForm = () => {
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
    setReceipt(null);
    setPendingParticipant(null);
    setError('');
  };

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 920 }}>
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <Sparkles size={12} /> No Login Required · Online Portal Only
            </span>
            <h1 className="section-title">Participant Talent Registration</h1>
            <p className="section-sub">
              Social media creators, actors, singers, directors, folk artists, technicians, and junior talents can register directly online within the official season time period.
            </p>
          </div>
        </div>

        {/* Season Banner */}
        {selectedSeason && (
          <div className="card-soft" style={{ marginBottom: 22, borderColor: 'var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                  Active Registration Season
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
                  {selectedSeason.is_registration_open ? 'Registration Open' : 'Registration Closed'}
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

        {/* Receipt State */}
        {receipt ? (
          <div className="card" style={{ borderColor: 'var(--emerald)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <CheckCircle2 size={32} color="#6ee7b7" />
              <div>
                <h2 style={{ margin: 0, color: 'var(--success-text)' }}>Registration Completed!</h2>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Your nominee entry is confirmed and eligible for public voting.
                </div>
              </div>
            </div>

            <div className="card-soft" style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                {receipt.passport_photo_path && (
                  <img
                    src={receipt.passport_photo_path}
                    alt={receipt.full_name}
                    className="avatar"
                    style={{ width: 84, height: 96 }}
                  />
                )}
                <div style={{ flex: 1 }}>
                  <div className="badge badge-gold" style={{ marginBottom: 6 }}>
                    Reg Code: {receipt.registration_code}
                  </div>
                  <h3 style={{ margin: '0 0 4px' }}>{receipt.full_name}</h3>
                  <div style={{ fontSize: '0.9rem', color: 'var(--gold-bright)' }}>{receipt.category_name}</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 6 }}>
                    <div>Season: {receipt.season_title}</div>
                    <div>
                      Fee Paid: <strong>₹{receipt.payment_amount}</strong> ({receipt.payment_method}) · Txn:{' '}
                      <code>{receipt.payment_txn_id}</code>
                    </div>
                    <div>WhatsApp: {receipt.whatsapp} · Email: {receipt.email}</div>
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
        ) : pendingParticipant ? (
          /* Payment Checkout Step */
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <span className="badge badge-gold">Step 2 of 2 · Fixed Registration Fee</span>
                <h2 style={{ margin: '8px 0 0' }}>Complete Payment to Finalize Registration</h2>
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
                Registration completes only after paying the fixed ₹{pendingParticipant.payment_amount} fee.
              </div>
            </div>

            <form onSubmit={handleCompletePayment} className="form-grid">
              <div className="form-field full">
                <label className="form-label">Select Payment Mode</label>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {['UPI', 'Card', 'NetBanking'].map((m) => (
                    <button
                      type="button"
                      key={m}
                      className={`tab-btn ${paymentMethod === m ? 'active' : ''}`}
                      onClick={() => setPaymentMethod(m)}
                    >
                      <CreditCard size={15} /> {m}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod === 'UPI' && (
                <div className="form-field full">
                  <div className="card-soft">
                    <div style={{ fontWeight: 700, color: 'var(--gold-bright)', marginBottom: 4 }}>
                      Official Trust UPI / Test Checkout
                    </div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                      Payable to <strong>Maa Majhighariani Entertainment Trust</strong> (UPI ID:{' '}
                      <code>mmetrgda@upi</code> · Phone: <code>+91 95565 78513</code>) — Amount:{' '}
                      <strong>₹{pendingParticipant.payment_amount}</strong>
                    </div>
                  </div>
                </div>
              )}

              <div className="form-field full">
                <label className="form-label">UPI Reference / Transaction Note (Optional in Test Mode)</label>
                <input
                  className="input"
                  placeholder="e.g. UTR 412988120912 or leave blank for simulated payment ID"
                  value={payerRef}
                  onChange={(e) => setPayerRef(e.target.value)}
                />
              </div>

              <div className="form-field full" style={{ display: 'flex', flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-gold" disabled={paying}>
                  <CreditCard size={17} />
                  {paying ? 'Verifying Payment...' : `Pay ₹${pendingParticipant.payment_amount} & Complete Registration`}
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
            <h2>Online Registration Currently Closed</h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: 520, margin: '0 auto 18px' }}>
              Participant registration is strictly open online during the time period configured by the site administrator.
              {selectedSeason && (
                <>
                  <br />
                  Scheduled window: <strong>{formatDateTime(selectedSeason.reg_start)}</strong> to{' '}
                  <strong>{formatDateTime(selectedSeason.reg_end)}</strong>.
                </>
              )}
            </p>
            <button className="btn btn-outline" onClick={() => onNavigate('seasons')}>
              View Season Details
            </button>
          </div>
        ) : (
          /* Registration Form */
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
                    : `Continue to Payment (₹${selectedSeason.registration_fee})`}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
