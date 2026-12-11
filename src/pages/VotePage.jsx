import React, { useEffect, useMemo, useState } from 'react';
import {
  Vote,
  Phone,
  ShieldCheck,
  UserCheck,
  History,
  ExternalLink,
  Search,
  Trophy,
  CheckCircle2,
  LogOut,
  AlertCircle,
  Lock,
  FileText,
} from 'lucide-react';
import { apiRequest, formatDateTime, setVoterToken } from '../api.js';

export default function VotePage({ meta, voter, voterHistory, onRefreshVoter, onRefreshMeta, onNavigate }) {
  const seasons = (meta?.seasons || []).filter((s) => s.status !== 'completed');
  const activeSeason = seasons.find((s) => s.is_current) || seasons[0] || meta?.currentSeason || null;

  const categories = meta?.categories || [];
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [search, setSearch] = useState('');
  const [nominees, setNominees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('ballot'); // 'ballot' | 'profile'
  const [toast, setToast] = useState(null);

  // Phone verification modal state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pendingNominee, setPendingNominee] = useState(null);
  const [phoneStep, setPhoneStep] = useState('input'); // 'input' | 'otp'
  const [voterForm, setVoterForm] = useState({ full_name: '', phone: '', otp: '' });
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [votingId, setVotingId] = useState(null);

  const loadNominees = async () => {
    if (!activeSeason) return;
    setLoading(true);
    try {
      const data = await apiRequest(`/api/seasons/${activeSeason.id}/nominees`);
      setNominees(data.nominees || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNominees();
  }, [activeSeason?.id]);

  // Map of categoryId -> vote record for activeSeason
  const votedByCategory = useMemo(() => {
    const map = new Map();
    if (!activeSeason) return map;
    for (const h of voterHistory || []) {
      if (Number(h.season_id) === Number(activeSeason.id)) {
        map.set(Number(h.category_id), h);
      }
    }
    return map;
  }, [voterHistory, activeSeason?.id]);

  const filteredNominees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nominees.filter((n) => {
      if (selectedCategoryId !== 'all' && Number(n.category_id) !== Number(selectedCategoryId)) {
        return false;
      }
      if (!q) return true;
      return (
        n.full_name.toLowerCase().includes(q) ||
        n.category_name.toLowerCase().includes(q) ||
        n.registration_code.toLowerCase().includes(q)
      );
    });
  }, [nominees, selectedCategoryId, search]);

  const groupedNominees = useMemo(() => {
    const map = {};
    for (const n of filteredNominees) {
      if (!map[n.category_id]) {
        map[n.category_id] = {
          category_id: n.category_id,
          category_name: n.category_name,
          group_name: n.group_name,
          items: [],
        };
      }
      map[n.category_id].items.push(n);
    }
    return Object.values(map);
  }, [filteredNominees]);

  const handleVoteClick = async (nominee) => {
    setToast(null);
    if (!activeSeason?.is_voting_open) {
      setToast({ type: 'error', text: 'Voting is currently closed outside the official voting window.' });
      return;
    }
    if (!voter) {
      setPendingNominee(nominee);
      setAuthError('');
      setPhoneStep('input');
      setDemoOtpHint('');
      setAuthModalOpen(true);
      return;
    }
    await submitVote(nominee);
  };

  const submitVote = async (nominee) => {
    try {
      setVotingId(nominee.id);
      const res = await apiRequest('/api/votes', {
        method: 'POST',
        auth: 'voter',
        body: { season_id: activeSeason.id, participant_id: nominee.id },
      });
      setToast({ type: 'success', text: res.message });
      await Promise.all([loadNominees(), onRefreshVoter(), onRefreshMeta()]);
    } catch (err) {
      setToast({ type: 'error', text: err.message });
    } finally {
      setVotingId(null);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      setAuthBusy(true);
      const data = await apiRequest('/api/voter/request-otp', {
        method: 'POST',
        body: { full_name: voterForm.full_name, phone: voterForm.phone },
      });
      setDemoOtpHint(data.demo_otp || '');
      setPhoneStep('otp');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      setAuthBusy(true);
      const data = await apiRequest('/api/voter/verify-otp', {
        method: 'POST',
        body: {
          full_name: voterForm.full_name,
          phone: voterForm.phone,
          otp: voterForm.otp,
        },
      });
      setVoterToken(data.token);
      await onRefreshVoter();
      setAuthModalOpen(false);
      setToast({ type: 'success', text: data.message });
      if (pendingNominee) {
        const target = pendingNominee;
        setPendingNominee(null);
        await submitVote(target);
      }
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVoterLogout = async () => {
    await apiRequest('/api/voter/logout', { method: 'POST', auth: 'voter' }).catch(() => {});
    setVoterToken('');
    await onRefreshVoter();
    setTab('ballot');
  };

  return (
    <section className="section">
      <div className="container">
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <ShieldCheck size={13} /> Phone-Verified Public Voting · 1 Vote Per Category
            </span>
            <h1 className="section-title">Vote &amp; Voter Profile</h1>
            <p className="section-sub">
              Verify your mobile number once to cast votes across categories. Each talent category awards its winner to the candidate with the highest public votes.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            {voter ? (
              <div className="card-soft" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
                <UserCheck size={18} color="#6ee7b7" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{voter.full_name}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--success-text)' }}>
                    {voter.phone} · Verified · {votedByCategory.size}/{categories.length} voted
                  </div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={handleVoterLogout} title="Sign out voter">
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <button
                className="btn btn-gold"
                onClick={() => {
                  setPendingNominee(null);
                  setPhoneStep('input');
                  setAuthError('');
                  setAuthModalOpen(true);
                }}
              >
                <Phone size={17} /> Register / Verify Voter Phone
              </button>
            )}
          </div>
        </div>

        {/* Voting window banner */}
        {activeSeason && (
          <div className="card-soft" style={{ marginBottom: 20, borderColor: 'var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <div>
                <strong style={{ color: 'var(--gold-bright)' }}>{activeSeason.title}</strong>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Voting Window: {formatDateTime(activeSeason.vote_start)} to {formatDateTime(activeSeason.vote_end)}
                </div>
              </div>
              <span className={`badge ${activeSeason.is_voting_open ? 'badge-green' : 'badge-crimson'}`}>
                {activeSeason.is_voting_open ? 'Voting Open Now' : `Voting ${activeSeason.voting_window_state}`}
              </span>
            </div>
          </div>
        )}

        {toast && (
          <div className={`alert ${toast.type === 'success' ? 'alert-success' : 'alert-error'}`}>
            {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Sub-tabs: Ballot vs Voter Profile & History */}
        <div className="tabs">
          <button className={`tab-btn ${tab === 'ballot' ? 'active' : ''}`} onClick={() => setTab('ballot')}>
            <Vote size={15} /> Nominee Ballot ({nominees.length})
          </button>
          <button className={`tab-btn ${tab === 'profile' ? 'active' : ''}`} onClick={() => setTab('profile')}>
            <History size={15} /> Voter Profile &amp; Voting History ({voterHistory?.length || 0})
          </button>
        </div>

        {tab === 'profile' ? (
          <div className="card">
            {!voter ? (
              <div style={{ textAlign: 'center', padding: 28 }}>
                <Phone size={36} color="var(--gold)" style={{ margin: '0 auto 12px' }} />
                <h3>Verify Your Phone Number</h3>
                <p style={{ color: 'var(--text-muted)', maxWidth: 480, margin: '0 auto 18px' }}>
                  Register or sign in with your phone number to view your verified voter profile, track your voting history, and enforce your one-vote-per-category ballot.
                </p>
                <button
                  className="btn btn-gold"
                  onClick={() => {
                    setPendingNominee(null);
                    setPhoneStep('input');
                    setAuthModalOpen(true);
                  }}
                >
                  <Phone size={16} /> Verify Phone Number
                </button>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
                  <div>
                    <span className="badge badge-green">Phone Verified Voter</span>
                    <h2 style={{ margin: '8px 0 4px' }}>{voter.full_name}</h2>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      Verified Mobile: <strong>{voter.phone}</strong> · Joined {formatDateTime(voter.created_at)}
                    </div>
                  </div>
                  <div className="card-soft" style={{ minWidth: 210 }}>
                    <div className="stat-label">Season {activeSeason?.season_number} Progress</div>
                    <div className="stat-value" style={{ fontSize: '1.35rem' }}>
                      {votedByCategory.size} / {categories.length} Categories
                    </div>
                  </div>
                </div>

                <h3 style={{ color: 'var(--gold-bright)', marginBottom: 12 }}>Your Voting History</h3>
                {!voterHistory?.length ? (
                  <p style={{ color: 'var(--text-muted)' }}>
                    You haven&apos;t cast any votes yet. Switch to the Nominee Ballot tab to support your favorite artists!
                  </p>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Season</th>
                          <th>Talent Category</th>
                          <th>Candidate Voted</th>
                          <th>Voted On</th>
                        </tr>
                      </thead>
                      <tbody>
                        {voterHistory.map((h) => (
                          <tr key={h.id}>
                            <td>Season {h.season_number}</td>
                            <td style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>{h.category_name}</td>
                            <td>
                              <strong>{h.candidate_name}</strong>{' '}
                              <span style={{ fontSize: '0.76rem', color: 'var(--text-dim)' }}>({h.registration_code})</span>
                            </td>
                            <td style={{ color: 'var(--text-muted)' }}>{formatDateTime(h.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div>
            {/* Filters */}
            <div className="card-soft" style={{ marginBottom: 22, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
                <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: 12, top: 13 }} />
                <input
                  className="input"
                  style={{ paddingLeft: 36 }}
                  placeholder="Search nominee name, category, or code..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                className="select"
                style={{ flex: 1, minWidth: 240 }}
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
              >
                <option value="all">All 42 Talent Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="card">Loading nominees...</div>
            ) : groupedNominees.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: 36 }}>
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                  {activeSeason?.status === 'completed' || !activeSeason?.is_voting_open
                    ? 'Voting is currently closed (Time Is Off). Nominees appear here once the organization creates an active season and approves paid registrations.'
                    : 'No approved nominees match your filter yet. Participants who pay via Admin QR and receive Admin approval appear here automatically.'}
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                {groupedNominees.map((group) => {
                  const userVoteInCat = votedByCategory.get(Number(group.category_id));
                  const topVotes = Math.max(...group.items.map((x) => x.vote_count), 0);

                  return (
                    <div key={group.category_id} className="card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                        <div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                            {group.group_name}
                          </span>
                          <h2 style={{ margin: 0, fontSize: '1.28rem', color: 'var(--gold-bright)' }}>
                            {group.category_name}
                          </h2>
                        </div>
                        {userVoteInCat ? (
                          <span className="badge badge-green">
                            <CheckCircle2 size={13} /> Voted: {userVoteInCat.candidate_name}
                          </span>
                        ) : (
                          <span className="badge badge-muted">1 Vote Available</span>
                        )}
                      </div>

                      <div className="grid-2">
                        {group.items.map((nominee) => {
                          const isVotedFor =
                            userVoteInCat && Number(userVoteInCat.participant_id) === Number(nominee.id);
                          const isLeader = topVotes > 0 && nominee.vote_count === topVotes;
                          const initials = nominee.full_name
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')
                            .toUpperCase();

                          return (
                            <div
                              key={nominee.id}
                              className="card-soft"
                              style={{
                                display: 'flex',
                                gap: 14,
                                alignItems: 'flex-start',
                                borderColor: isVotedFor ? 'var(--emerald)' : isLeader ? 'var(--gold)' : 'var(--border-soft)',
                              }}
                            >
                              {nominee.passport_photo_path ? (
                                <img
                                  src={nominee.passport_photo_path}
                                  alt={nominee.full_name}
                                  className="avatar"
                                />
                              ) : (
                                <div className="avatar-placeholder">{initials}</div>
                              )}

                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                  <h3 style={{ margin: '0 0 2px', fontSize: '1.03rem', color: 'var(--text)' }}>
                                    {nominee.full_name}
                                  </h3>
                                  <span className="badge badge-gold" style={{ fontSize: '0.72rem' }}>
                                    {nominee.vote_count} {nominee.vote_count === 1 ? 'Vote' : 'Votes'}
                                  </span>
                                </div>

                                <div style={{ fontSize: '0.76rem', color: 'var(--text-dim)', marginBottom: 8 }}>
                                  ID: {nominee.registration_code}
                                  {isLeader && (
                                    <span style={{ color: 'var(--gold-bright)', marginLeft: 8, fontWeight: 700 }}>
                                      <Trophy size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /> Leading
                                    </span>
                                  )}
                                </div>

                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                                  {nominee.work_link && (
                                    <a
                                      href={nominee.work_link}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="btn btn-outline btn-sm"
                                      style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                                    >
                                      <ExternalLink size={12} /> Watch / View Work
                                    </a>
                                  )}
                                  {nominee.work_file_path && (
                                    <a
                                      href={nominee.work_file_path}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="btn btn-outline btn-sm"
                                      style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                                    >
                                      <FileText size={12} /> Uploaded File
                                    </a>
                                  )}
                                </div>

                                {!activeSeason?.is_voting_open ? (
                                  <button className="btn btn-outline btn-sm" disabled>
                                    <Lock size={13} /> Voting Closed
                                  </button>
                                ) : isVotedFor ? (
                                  <button className="btn btn-sm" disabled style={{ background: 'var(--emerald-soft)', color: 'var(--success-text)', border: '1px solid rgba(4,120,87,0.4)' }}>
                                    <CheckCircle2 size={14} /> Your Vote Recorded
                                  </button>
                                ) : userVoteInCat ? (
                                  <button className="btn btn-outline btn-sm" disabled>
                                    Category Already Voted
                                  </button>
                                ) : (
                                  <button
                                    className="btn btn-gold btn-sm"
                                    disabled={votingId === nominee.id}
                                    onClick={() => handleVoteClick(nominee)}
                                  >
                                    <Vote size={14} />
                                    {votingId === nominee.id ? 'Recording Vote...' : 'Vote Candidate'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Phone OTP Verification Modal */}
        {authModalOpen && (
          <div className="modal-backdrop" onClick={() => setAuthModalOpen(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="badge badge-gold">Supabase Mobile OTP · Voter Verification</span>
                <button
                  onClick={() => setAuthModalOpen(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.1rem' }}
                >
                  ✕
                </button>
              </div>
              <h2 style={{ marginBottom: 6 }}>Verify Your Mobile Number</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 12 }}>
                Mobile OTP verification prevents duplicate votes and saves your voter profile in Supabase with voting history (1 vote per category).
              </p>
              {onNavigate && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ marginBottom: 14, alignSelf: 'flex-start' }}
                  onClick={() => {
                    setAuthModalOpen(false);
                    onNavigate('voter-login');
                  }}
                >
                  <Phone size={14} /> Open Dedicated Voter Login Page
                </button>
              )}

              {authError && (
                <div className="alert alert-error">
                  <AlertCircle size={16} />
                  <span>{authError}</span>
                </div>
              )}

              {demoOtpHint && (
                <div className="alert alert-info">
                  <ShieldCheck size={16} />
                  <span>
                    Demo Mode SMS OTP: <strong style={{ fontSize: '1.05rem', letterSpacing: '0.1em' }}>{demoOtpHint}</strong>
                  </span>
                </div>
              )}

              {phoneStep === 'input' ? (
                <form onSubmit={handleRequestOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-field">
                    <label className="form-label">Your Full Name *</label>
                    <input
                      className="input"
                      required
                      placeholder="Enter your name"
                      value={voterForm.full_name}
                      onChange={(e) => setVoterForm({ ...voterForm, full_name: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="form-label">Mobile Phone Number *</label>
                    <input
                      type="tel"
                      className="input"
                      required
                      placeholder="10-digit mobile or +91 98765 43210"
                      value={voterForm.phone}
                      onChange={(e) => setVoterForm({ ...voterForm, phone: e.target.value })}
                    />
                  </div>
                  <button type="submit" className="btn btn-gold" disabled={authBusy}>
                    {authBusy ? 'Generating OTP...' : 'Get Verification OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="form-field">
                    <label className="form-label">Enter 6-Digit OTP *</label>
                    <input
                      className="input"
                      required
                      placeholder="6-digit code"
                      value={voterForm.otp}
                      onChange={(e) => setVoterForm({ ...voterForm, otp: e.target.value })}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-gold" style={{ flex: 1 }} disabled={authBusy}>
                      {authBusy ? 'Verifying...' : 'Verify & Activate Profile'}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setPhoneStep('input')}>
                      Back
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
