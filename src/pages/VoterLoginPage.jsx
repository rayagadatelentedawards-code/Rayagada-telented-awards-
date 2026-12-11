import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Phone,
  LogOut,
  Vote,
  History,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  ArrowRight,
  Edit3,
  Save,
} from 'lucide-react';
import { apiRequest, setVoterToken, formatDateTime } from '../api.js';

export default function VoterLoginPage({ meta, voter, voterHistory, onRefreshVoter, onNavigate }) {
  const [form, setForm] = useState({ full_name: '', phone: '', otp: '' });
  const [step, setStep] = useState('input'); // input | otp
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [authStatus, setAuthStatus] = useState(null);

  useEffect(() => {
    apiRequest('/api/auth/supabase-status')
      .then(setAuthStatus)
      .catch(() => {});
  }, []);

  const currentSeason = meta?.currentSeason || null;
  const totalCategories = meta?.categories?.length || 42;
  const currentSeasonVotes = (voterHistory || []).filter(
    (h) => currentSeason && h.season_id === currentSeason.id
  ).length;

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      setBusy(true);
      const data = await apiRequest('/api/voter/request-otp', {
        method: 'POST',
        body: { full_name: form.full_name, phone: form.phone },
      });
      setDemoOtpHint(data.demo_otp || '');
      setNotice(data.message || `SMS OTP sent to ${data.phone}.`);
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      setBusy(true);
      const data = await apiRequest('/api/voter/verify-otp', {
        method: 'POST',
        body: {
          full_name: form.full_name,
          phone: form.phone,
          otp: form.otp,
        },
      });
      setVoterToken(data.token);
      await onRefreshVoter();
      setNotice(data.message || 'Phone verified! Your voter profile is now signed in.');
      setForm({ full_name: '', phone: '', otp: '' });
      setStep('input');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await apiRequest('/api/voter/logout', { method: 'POST', auth: 'voter' }).catch(() => {});
    setVoterToken('');
    await onRefreshVoter();
    setNotice('Signed out of your voter profile.');
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setProfileMsg('');
    setBusy(true);
    try {
      const res = await apiRequest('/api/voter/profile', {
        method: 'PATCH',
        auth: 'voter',
        body: { full_name: editName.trim() },
      });
      setEditingProfile(false);
      setProfileMsg(res.message || 'Voter profile updated successfully!');
      await onRefreshVoter();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 820 }}>
        <div className="section-header" style={{ marginBottom: 22 }}>
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <ShieldCheck size={13} /> Supabase Mobile OTP · Voter Verification
            </span>
            <h1 className="section-title">Voter Login &amp; Profile</h1>
            <p className="section-sub">
              Verify your mobile phone number through Supabase Postgres OTP verification to prevent duplicate votes, unlock public voting, and track your 1-vote-per-category history.
            </p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => onNavigate('vote')}>
            <Vote size={15} /> Go to Voting Ballot
          </button>
        </div>

        {notice && (
          <div className="alert alert-success" style={{ marginBottom: 16 }}>
            <CheckCircle2 size={18} />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 16 }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {!voter ? (
          <div className="grid-2" style={{ alignItems: 'start', gap: 22 }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="badge badge-gold">
                  <Phone size={12} /> Mobile OTP Sign In
                </span>
                {authStatus?.supabase_enabled && (
                  <span className="badge badge-green" style={{ fontSize: '0.7rem' }}>
                    Supabase DB OTP Active
                  </span>
                )}
              </div>

              <h2 style={{ margin: '0 0 6px', fontSize: '1.3rem' }}>Verify Mobile Number</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 16 }}>
                New voters register automatically on first OTP verification. Returning voters can sign back in with the same mobile number.
              </p>

              {demoOtpHint && (
                <div className="alert alert-info" style={{ marginBottom: 14 }}>
                  <ShieldCheck size={16} />
                  <span>
                    Supabase Verification OTP: <strong style={{ fontSize: '1.05rem', letterSpacing: '0.1em' }}>{demoOtpHint}</strong>
                  </span>
                </div>
              )}

              {step === 'input' ? (
                <form onSubmit={handleRequestOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-field">
                    <label className="form-label">Full Name *</label>
                    <input
                      className="input"
                      required
                      placeholder="Enter your full name"
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Mobile Number (India +91 / E.164) *</label>
                    <input
                      type="tel"
                      className="input"
                      required
                      placeholder="10-digit mobile or +91 98765 43210"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    />
                    <span className="help-text">Automatically formatted to +91 for 10-digit Indian mobile numbers.</span>
                  </div>
                  <button type="submit" className="btn btn-gold" disabled={busy}>
                    <Phone size={16} />
                    {busy ? 'Generating OTP...' : 'Get Verification OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-field">
                    <label className="form-label">Enter 6-Digit Mobile OTP *</label>
                    <input
                      className="input"
                      required
                      inputMode="numeric"
                      placeholder="6-digit OTP code"
                      value={form.otp}
                      onChange={(e) => setForm({ ...form, otp: e.target.value })}
                    />
                    <span className="help-text">Generated for {form.phone} in Supabase</span>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-gold" style={{ flex: 1 }} disabled={busy}>
                      <CheckCircle2 size={16} />
                      {busy ? 'Verifying...' : 'Verify & Sign In'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setStep('input');
                        setError('');
                      }}
                    >
                      Back
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span className="badge badge-purple" style={{ alignSelf: 'flex-start' }}>
                <UserCheck size={12} /> Fair Voting Protection
              </span>
              <h3 style={{ margin: 0 }}>Why Mobile Verification?</h3>
              <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.7 }}>
                <li>One verified voter account per mobile phone number prevents fake or duplicate votes.</li>
                <li>Strictly enforces a <strong>1 vote per talent category</strong> rule in each season.</li>
                <li>Maintains your personal verified voter profile and complete voting audit history in Supabase.</li>
                <li>No password required — fast OTP verification whenever you sign in.</li>
              </ul>
              <button
                className="btn btn-outline"
                style={{ marginTop: 6, alignSelf: 'flex-start' }}
                onClick={() => onNavigate('vote')}
              >
                Browse Nominees &amp; Voting Ballot <ArrowRight size={15} />
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
                <div>
                  <span className="badge badge-green">
                    <ShieldCheck size={13} /> Verified Supabase Voter Profile
                  </span>
                  <h2 style={{ margin: '10px 0 4px' }}>{voter.full_name}</h2>
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                    Verified Mobile: <strong>{voter.phone}</strong> · Joined {formatDateTime(voter.created_at)}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                  <div className="card-flat" style={{ padding: '10px 16px', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {currentSeason ? `Season ${currentSeason.season_number} Votes` : 'Votes Cast'}
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--gold-bright)' }}>
                      {currentSeasonVotes} / {totalCategories}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setEditName(voter.full_name || '');
                      setEditingProfile((v) => !v);
                      setProfileMsg('');
                      setError('');
                    }}
                  >
                    <Edit3 size={14} /> {editingProfile ? 'Cancel Edit' : 'Edit Profile'}
                  </button>
                  <button className="btn btn-gold" onClick={() => onNavigate('vote')}>
                    <Vote size={15} /> Open Voting Ballot
                  </button>
                  <button className="btn btn-outline" onClick={handleLogout}>
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              </div>

              {profileMsg && (
                <div className="alert alert-success" style={{ marginTop: 12 }}>
                  <CheckCircle2 size={16} /> <span>{profileMsg}</span>
                </div>
              )}
              {error && voter && (
                <div className="alert alert-error" style={{ marginTop: 12 }}>
                  <AlertCircle size={16} /> <span>{error}</span>
                </div>
              )}

              {editingProfile && (
                <form
                  onSubmit={handleSaveProfile}
                  className="card-soft"
                  style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}
                >
                  <div className="form-field" style={{ flex: '1 1 240px' }}>
                    <label className="form-label">Update Full Name *</label>
                    <input
                      className="input"
                      required
                      minLength={2}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Enter your full name"
                    />
                  </div>
                  <button type="submit" className="btn btn-gold btn-sm" disabled={busy}>
                    <Save size={14} /> {busy ? 'Saving...' : 'Save Name'}
                  </button>
                </form>
              )}
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={18} color="var(--gold)" /> Your Voting History ({voterHistory?.length || 0})
              </h3>
              {!voterHistory?.length ? (
                <div style={{ color: 'var(--text-muted)', padding: '16px 0' }}>
                  You haven&apos;t cast any votes yet. Head to the Voting Ballot to support your favorite nominees across {totalCategories} categories.
                </div>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Season</th>
                        <th>Category</th>
                        <th>Voted Candidate</th>
                        <th>Reg. Code</th>
                        <th>Date &amp; Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {voterHistory.map((h) => (
                        <tr key={h.id}>
                          <td>Season {h.season_number}</td>
                          <td>{h.category_name}</td>
                          <td>
                            <strong>{h.candidate_name}</strong>
                          </td>
                          <td>
                            <span className="badge badge-gold">{h.registration_code}</span>
                          </td>
                          <td style={{ color: 'var(--text-muted)' }}>{formatDateTime(h.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
