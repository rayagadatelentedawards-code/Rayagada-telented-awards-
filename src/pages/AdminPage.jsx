import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  LogOut,
  Calendar,
  Users,
  Image as ImageIcon,
  Trophy,
  MessageSquare,
  Plus,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Armchair,
  Lock,
  Eye,
  EyeOff,
  QrCode,
  Upload,
  Megaphone,
  Star,
  LayoutTemplate,
  ListChecks,
  UserCheck,
  Edit3,
  XCircle,
  BellRing,
  Phone,
} from 'lucide-react';
import { apiRequest, formatDateTime, setAdminToken } from '../api.js';
import AdminNotificationsTab from '../components/AdminNotificationsTab.jsx';
import AdminAuditoriumStageTab from '../components/AdminAuditoriumStageTab.jsx';

function buildQuickContactUrl(type, phone, message) {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '#';
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  const enc = encodeURIComponent(message);
  return type === 'sms' ? `sms:+${normalized}?body=${enc}` : `https://wa.me/${normalized}?text=${enc}`;
}

export default function AdminPage({ meta, admin, onRefreshAdmin, onRefreshMeta, uiMode = 'windows' }) {
  const [email, setEmail] = useState('rayagadatelentedawards@gmail.com');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState('seasons'); // 'seasons' | 'participants' | 'gallery' | 'messages'
  const [overview, setOverview] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [notice, setNotice] = useState(null);

  // Season editor / creator
  const [editingSeasonId, setEditingSeasonId] = useState(null);
  const [confirmFinalizeId, setConfirmFinalizeId] = useState(null);
  const [seasonForm, setSeasonForm] = useState({
    season_number: '',
    title: '',
    subtitle: '',
    status: 'upcoming',
    event_date: '',
    venue: '',
    description: '',
    registration_fee: 399,
    reg_start: '',
    reg_end: '',
    vote_start: '',
    vote_end: '',
    is_current: true,
  });

  // Participant filter
  const [partSeasonFilter, setPartSeasonFilter] = useState('all');
  const [partSearch, setPartSearch] = useState('');

  // Gallery upload form
  const [galForm, setGalForm] = useState({ season_id: '', title: '', caption: '', tag: 'Ceremony' });
  const [galFile, setGalFile] = useState(null);
  const [saving, setSaving] = useState(false);

  // Auditorium seats admin state
  const [seatSeasonId, setSeatSeasonId] = useState(meta?.currentSeason?.id || '');
  const [adminSeats, setAdminSeats] = useState(null);
  const [sectionPrices, setSectionPrices] = useState({});
  const [uniformSeatPrice, setUniformSeatPrice] = useState('199');

  // Payment QR settings state
  const [paymentQr, setPaymentQr] = useState(
    meta?.payment_qr || { registration_qr_url: '', seat_booking_qr_url: '', upi_id: 'mmetrgda@upi' }
  );
  const [regQrFile, setRegQrFile] = useState(null);
  const [seatQrFile, setSeatQrFile] = useState(null);
  const [upiId, setUpiId] = useState(meta?.payment_qr?.upi_id || 'mmetrgda@upi');
  const [qrBusy, setQrBusy] = useState(false);

  // Categories, Announcements, Website Content & Gallery Edit states
  const [newCat, setNewCat] = useState({ name: '', group_name: 'Performing Arts' });
  const [annForm, setAnnForm] = useState({ title: '', message: '', tag: 'Announcement', broadcast: false });
  const [wcForm, setWcForm] = useState({
    hero_subtitle: meta?.website_content?.hero_subtitle || '',
    season_banner_note: meta?.website_content?.season_banner_note || '',
    contact_phone: meta?.contact?.phone || '',
    contact_email: meta?.contact?.email || '',
    contact_address: meta?.contact?.address || '',
  });
  const [editingGalId, setEditingGalId] = useState(null);
  const [galEditForm, setGalEditForm] = useState({ title: '', tag: '', caption: '' });

  useEffect(() => {
    if (meta?.payment_qr) {
      setPaymentQr(meta.payment_qr);
      setUpiId(meta.payment_qr.upi_id || 'mmetrgda@upi');
    }
  }, [meta?.payment_qr]);

  const loadAdminSeats = async (targetSeasonId) => {
    const sid = targetSeasonId || seatSeasonId || meta?.currentSeason?.id;
    if (!sid || !admin) return;
    try {
      const data = await apiRequest(`/api/admin/seasons/${sid}/seats`, { auth: 'admin' });
      setAdminSeats(data);
      const map = {};
      for (const sec of data.sections || []) map[sec.code] = sec.price;
      setSectionPrices(map);
    } catch {
      // ignore
    }
  };

  const loadAdminData = async () => {
    if (!admin) return;
    try {
      const [ov, gal] = await Promise.all([
        apiRequest('/api/admin/overview', { auth: 'admin' }),
        apiRequest('/api/admin/gallery', { auth: 'admin' }),
      ]);
      setOverview(ov);
      setGallery(gal.images || []);
      if (ov.website_content) {
        setWcForm((prev) => ({ ...prev, ...ov.website_content }));
      }
      const defaultSid = ov.seasons?.find((s) => s.is_current)?.id || ov.seasons?.[0]?.id;
      if (!editingSeasonId && ov.seasons?.length) {
        selectSeasonToEdit(ov.seasons.find((s) => s.is_current) || ov.seasons[0]);
      }
      if (!seatSeasonId && defaultSid) {
        setSeatSeasonId(defaultSid);
        loadAdminSeats(defaultSid);
      } else if (seatSeasonId) {
        loadAdminSeats(seatSeasonId);
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  useEffect(() => {
    if (admin) {
      loadAdminData();
    }
  }, [admin?.email]);

  const selectSeasonToEdit = (s) => {
    setEditingSeasonId(s.id);
    setSeasonForm({
      season_number: s.season_number,
      title: s.title,
      subtitle: s.subtitle || '',
      status: s.status,
      event_date: s.event_date,
      venue: s.venue,
      description: s.description || '',
      registration_fee: s.registration_fee,
      reg_start: s.reg_start?.slice(0, 16) || '',
      reg_end: s.reg_end?.slice(0, 16) || '',
      vote_start: s.vote_start?.slice(0, 16) || '',
      vote_end: s.vote_end?.slice(0, 16) || '',
      is_current: Boolean(s.is_current),
    });
  };

  const startNewSeason = () => {
    const maxNum = Math.max(0, ...(overview?.seasons || []).map((s) => s.season_number));
    setEditingSeasonId('new');
    setSeasonForm({
      season_number: maxNum + 1,
      title: `Rayagada Talented Awards — Season ${maxNum + 1}`,
      subtitle: 'Grand Annual Edition',
      status: 'upcoming',
      event_date: '2027-12-06',
      venue: 'Rayagada Grand Cultural Stage, Rayagada, Odisha',
      description: '',
      registration_fee: 499,
      reg_start: '2027-10-15T00:00',
      reg_end: '2027-11-30T23:59',
      vote_start: '2027-10-15T00:00',
      vote_end: '2027-11-30T23:59',
      is_current: true,
    });
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      setAuthBusy(true);
      const data = await apiRequest('/api/admin/login', {
        method: 'POST',
        body: { email, password },
      });
      setAdminToken(data.token);
      setPassword('');
      await onRefreshAdmin();
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await apiRequest('/api/admin/logout', { method: 'POST', auth: 'admin' }).catch(() => {});
    setAdminToken('');
    await onRefreshAdmin();
  };

  const handleSaveSeason = async (e) => {
    e.preventDefault();
    setNotice(null);
    try {
      setSaving(true);
      if (editingSeasonId === 'new') {
        const res = await apiRequest('/api/admin/seasons', {
          method: 'POST',
          auth: 'admin',
          body: seasonForm,
        });
        setNotice({ type: 'success', text: res.message });
        setEditingSeasonId(res.season.id);
      } else {
        const res = await apiRequest(`/api/admin/seasons/${editingSeasonId}`, {
          method: 'PUT',
          auth: 'admin',
          body: seasonForm,
        });
        setNotice({ type: 'success', text: res.message });
      }
      await Promise.all([loadAdminData(), onRefreshMeta()]);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleFinalizeWinners = async (seasonId) => {
    if (confirmFinalizeId !== seasonId) {
      setConfirmFinalizeId(seasonId);
      return;
    }
    setNotice(null);
    setConfirmFinalizeId(null);
    try {
      setSaving(true);
      const res = await apiRequest(`/api/admin/seasons/${seasonId}/finalize-winners`, {
        method: 'POST',
        auth: 'admin',
      });
      setNotice({ type: 'success', text: res.message });
      await Promise.all([loadAdminData(), onRefreshMeta()]);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleReactivateSeason = async (s) => {
    setNotice(null);
    setConfirmFinalizeId(null);
    try {
      setSaving(true);
      const res = await apiRequest(`/api/admin/seasons/${s.id}`, {
        method: 'PUT',
        auth: 'admin',
        body: {
          title: s.title,
          subtitle: s.subtitle,
          status: 'active',
          event_date: s.event_date,
          venue: s.venue,
          description: s.description || '',
          registration_fee: s.registration_fee,
          reg_start: s.reg_start,
          reg_end: s.reg_end,
          vote_start: s.vote_start,
          vote_end: s.vote_end,
          is_current: true,
        },
      });
      selectSeasonToEdit(res.season);
      setNotice({ type: 'success', text: `Season ${s.season_number} is now ACTIVE & open.` });
      await Promise.all([loadAdminData(), onRefreshMeta()]);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleParticipantStatus = async (id, approval_status) => {
    try {
      await apiRequest(`/api/admin/participants/${id}/status`, {
        method: 'PATCH',
        auth: 'admin',
        body: { approval_status },
      });
      await Promise.all([loadAdminData(), onRefreshMeta()]);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleReviewParticipantPayment = async (id, approve) => {
    setNotice(null);
    try {
      const endpoint = approve
        ? `/api/admin/participants/${id}/approve-payment`
        : `/api/admin/participants/${id}/reject-payment`;
      const res = await apiRequest(endpoint, { method: 'POST', auth: 'admin' });
      setNotice({ type: approve ? 'success' : 'error', text: res.message });
      await Promise.all([loadAdminData(), onRefreshMeta()]);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleUploadPaymentQr = async (qrType, file) => {
    setNotice(null);
    try {
      setQrBusy(true);
      const fd = new FormData();
      if (qrType) fd.append('qr_type', qrType);
      fd.append('upi_id', upiId);
      if (file) fd.append('qr_image', file);
      const res = await apiRequest('/api/admin/payment-qr', {
        method: 'POST',
        auth: 'admin',
        body: fd,
        isFormData: true,
      });
      setPaymentQr(res.payment_qr);
      if (qrType === 'registration') setRegQrFile(null);
      if (qrType === 'seat_booking') setSeatQrFile(null);
      setNotice({ type: 'success', text: res.message });
      await onRefreshMeta();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setQrBusy(false);
    }
  };

  const handleClearPaymentQr = async (qrType) => {
    setNotice(null);
    try {
      setQrBusy(true);
      const res = await apiRequest(`/api/admin/payment-qr/${qrType}`, {
        method: 'DELETE',
        auth: 'admin',
      });
      setPaymentQr(res.payment_qr);
      setNotice({ type: 'success', text: 'QR code image removed.' });
      await onRefreshMeta();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setQrBusy(false);
    }
  };

  const handleUploadGallery = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (!galFile) return setNotice({ type: 'error', text: 'Select an image file first.' });
    try {
      setSaving(true);
      const fd = new FormData();
      if (galForm.season_id) fd.append('season_id', galForm.season_id);
      fd.append('title', galForm.title);
      fd.append('caption', galForm.caption);
      fd.append('tag', galForm.tag);
      fd.append('gallery_image', galFile);
      const res = await apiRequest('/api/admin/gallery', {
        method: 'POST',
        auth: 'admin',
        body: fd,
        isFormData: true,
      });
      setNotice({ type: 'success', text: res.message });
      setGalForm({ season_id: '', title: '', caption: '', tag: 'Ceremony' });
      setGalFile(null);
      await loadAdminData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGallery = async (id) => {
    try {
      await apiRequest(`/api/admin/gallery/${id}`, { method: 'DELETE', auth: 'admin' });
      await loadAdminData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleGalleryPatch = async (id, payload, msgText) => {
    try {
      await apiRequest(`/api/admin/gallery/${id}`, {
        method: 'PATCH',
        auth: 'admin',
        body: payload,
      });
      setEditingGalId(null);
      setNotice({ type: 'success', text: msgText || 'Gallery photo updated.' });
      await Promise.all([loadAdminData(), onRefreshMeta()]);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  if (!admin) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 480 }}>
          <div className="card">
            <span className="badge badge-gold" style={{ marginBottom: 10 }}>
              <ShieldCheck size={13} /> Supabase Auth · Administrator Login
            </span>
            <h1 className="section-title" style={{ fontSize: '1.65rem', marginBottom: 6 }}>
              Administrator Access
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 18 }}>
              Participants do not need any login. Only the authorized administrator signs in using the fixed admin email ID and password.
            </p>

            {authError && (
              <div className="alert alert-error">
                <AlertCircle size={17} />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-field">
                <label className="form-label">Administrator Email ID *</label>
                <input
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rayagadatelentedawards@gmail.com"
                />
                <span className="help-text">Authorized admin email: rayagadatelentedawards@gmail.com</span>
              </div>

              <div className="form-field">
                <label className="form-label">Admin Password *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="input"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    style={{ paddingRight: 42 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      padding: 4,
                    }}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-gold" disabled={authBusy}>
                <Lock size={16} />
                {authBusy ? 'Signing In...' : 'Sign In to Admin Console'}
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  const filteredParticipants = (overview?.participants || []).filter((p) => {
    if (partSeasonFilter !== 'all' && String(p.season_id) !== String(partSeasonFilter)) return false;
    const q = partSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.category_name.toLowerCase().includes(q) ||
      p.registration_code.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q)
    );
  });

  const pendingGalleryCount = gallery.filter((g) => g.approval_status === 'pending').length;
  const adminNavItems = [
    { id: 'seasons', label: 'Seasons & Winners', icon: Calendar },
    { id: 'participants', label: `Nominees & Votes (${overview?.participants?.length || 0})`, icon: Users },
    { id: 'categories', label: `Categories (${overview?.categories?.length || meta?.categories?.length || 42})`, icon: ListChecks },
    { id: 'voters', label: `Voters (${overview?.voters_count || 0})`, icon: UserCheck },
    { id: 'seats', label: `Seats (${adminSeats?.bookings?.length || 0})`, icon: Armchair },
    { id: 'gallery', label: `Gallery${pendingGalleryCount ? ` · ${pendingGalleryCount} Pending` : ` (${gallery.length})`}`, icon: ImageIcon },
    { id: 'payment-qr', label: 'Payment QR Codes', icon: QrCode },
    { id: 'notifications', label: 'Free Email & SMS', icon: BellRing },
    { id: 'announcements', label: `Announcements (${overview?.announcements?.length || 0})`, icon: Megaphone },
    { id: 'ratings', label: `Ratings (${overview?.ratings?.length || 0})`, icon: Star },
    { id: 'website-content', label: 'Website Content', icon: LayoutTemplate },
    { id: 'messages', label: `Inquiries (${overview?.messages?.length || 0})`, icon: MessageSquare },
  ];
  const handlePickTab = (id) => {
    setTab(id);
    if (id === 'seats') loadAdminSeats(seatSeasonId);
  };

  return (
    <section className="section">
      <div className="container">
        <div className="section-header">
          <div>
            <span className="badge badge-green" style={{ marginBottom: 8 }}>
              <ShieldCheck size={13} /> Logged in: {admin.email}
            </span>
            <h1 className="section-title">MMET Admin Management Console</h1>
            <p className="section-sub">
              Manage annual seasons, set registration fees &amp; time periods, review participants, finalize category winners by highest votes, and update the event gallery.
            </p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={handleLogout}>
            <LogOut size={15} /> Sign Out Admin
          </button>
        </div>

        {/* Summary Stats */}
        {overview && (
          <div className="grid-4" style={{ marginBottom: 22 }}>
            <div className="stat-tile">
              <div className="stat-value">{overview.seasons.length}</div>
              <div className="stat-label">Total Seasons</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{overview.participants.length}</div>
              <div className="stat-label">Registered Entries</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{overview.voters_count}</div>
              <div className="stat-label">Phone-Verified Voters</div>
            </div>
            <div className="stat-tile">
              <div className="stat-value">{gallery.length}</div>
              <div className="stat-label">Gallery Photos</div>
            </div>
          </div>
        )}

        {notice && (
          <div className={`alert ${notice.type === 'success' ? 'alert-success' : 'alert-error'}`}>
            {notice.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* Admin Navigation Shell: Windows Sidebar vs Android/Tablet Tabs */}
        {uiMode !== 'windows' && (
          <div className="tabs" style={{ marginBottom: 16 }}>
            {adminNavItems.map((n) => {
              const Icon = n.icon;
              return (
                <button
                  key={n.id}
                  type="button"
                  className={`tab-btn ${tab === n.id ? 'active' : ''}`}
                  onClick={() => handlePickTab(n.id)}
                >
                  <Icon size={14} /> {n.label}
                </button>
              );
            })}
          </div>
        )}

        <div className={uiMode === 'windows' ? 'win-admin-shell' : ''}>
          {uiMode === 'windows' && (
            <aside className="win-admin-sidebar" aria-label="Windows Admin Menu">
              {adminNavItems.map((n) => {
                const Icon = n.icon;
                return (
                  <button
                    key={n.id}
                    type="button"
                    className={`win-admin-navbtn ${tab === n.id ? 'active' : ''}`}
                    onClick={() => handlePickTab(n.id)}
                  >
                    <Icon size={16} />
                    <span>{n.label}</span>
                  </button>
                );
              })}
            </aside>
          )}
          <div style={{ minWidth: 0 }}>

        {/* TAB 1: SEASONS & WINNERS */}
        {tab === 'seasons' && overview && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>All Seasons</h2>
                <button className="btn btn-gold btn-sm" onClick={startNewSeason}>
                  <Plus size={15} /> New Season
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {overview.seasons.map((s) => (
                  <div
                    key={s.id}
                    className="card-soft"
                    style={{
                      borderColor: editingSeasonId === s.id ? 'var(--gold)' : 'var(--border-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                      <strong>Season {s.season_number}: {s.title}</strong>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {s.is_current ? <span className="badge badge-gold">Current</span> : null}
                        <span className={`badge ${s.status === 'active' ? 'badge-green' : s.status === 'upcoming' ? 'badge-gold' : 'badge-muted'}`}>
                          {s.status}
                        </span>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 10 }}>
                      Event: {s.event_date} · Fee: <strong>₹{s.registration_fee}</strong> · Reg: {s.registration_window_state} · Vote: {s.voting_window_state}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button className="btn btn-outline btn-sm" onClick={() => selectSeasonToEdit(s)}>
                        Edit Details &amp; Windows
                      </button>
                      {s.status === 'completed' ? (
                        <button
                          className="btn btn-gold btn-sm"
                          disabled={saving}
                          onClick={() => handleReactivateSeason(s)}
                        >
                          Set Active &amp; Open
                        </button>
                      ) : confirmFinalizeId === s.id ? (
                        <>
                          <button
                            className="btn btn-crimson btn-sm"
                            disabled={saving}
                            onClick={() => handleFinalizeWinners(s.id)}
                          >
                            <Trophy size={13} /> Confirm Close &amp; Publish Winners
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            disabled={saving}
                            onClick={() => setConfirmFinalizeId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          className="btn btn-crimson btn-sm"
                          disabled={saving}
                          onClick={() => handleFinalizeWinners(s.id)}
                        >
                          <Trophy size={13} /> Finalize Winners by Highest Votes
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Season Editor Form */}
            <form onSubmit={handleSaveSeason} className="card">
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>
                {editingSeasonId === 'new' ? 'Create New Season' : `Edit Season ${seasonForm.season_number}`}
              </h2>
              <div className="form-grid">
                <div className="form-field">
                  <label className="form-label">Season Number *</label>
                  <input
                    type="number"
                    className="input"
                    required
                    disabled={editingSeasonId !== 'new'}
                    value={seasonForm.season_number}
                    onChange={(e) => setSeasonForm({ ...seasonForm, season_number: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Status</label>
                  <select
                    className="select"
                    value={seasonForm.status}
                    onChange={(e) => setSeasonForm({ ...seasonForm, status: e.target.value })}
                  >
                    <option value="upcoming">upcoming</option>
                    <option value="active">active</option>
                    <option value="completed">completed</option>
                  </select>
                </div>
                <div className="form-field full">
                  <label className="form-label">Show / Season Title *</label>
                  <input
                    className="input"
                    required
                    value={seasonForm.title}
                    onChange={(e) => setSeasonForm({ ...seasonForm, title: e.target.value })}
                  />
                </div>
                <div className="form-field full">
                  <label className="form-label">Subtitle</label>
                  <input
                    className="input"
                    value={seasonForm.subtitle}
                    onChange={(e) => setSeasonForm({ ...seasonForm, subtitle: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Event Date *</label>
                  <input
                    type="date"
                    className="input"
                    required
                    value={seasonForm.event_date}
                    onChange={(e) => setSeasonForm({ ...seasonForm, event_date: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Fixed Registration Fee (₹) *</label>
                  <input
                    type="number"
                    className="input"
                    required
                    min="0"
                    value={seasonForm.registration_fee}
                    onChange={(e) => setSeasonForm({ ...seasonForm, registration_fee: e.target.value })}
                  />
                </div>
                <div className="form-field full">
                  <label className="form-label">Venue *</label>
                  <input
                    className="input"
                    required
                    value={seasonForm.venue}
                    onChange={(e) => setSeasonForm({ ...seasonForm, venue: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Registration Start *</label>
                  <input
                    type="datetime-local"
                    className="input"
                    required
                    value={seasonForm.reg_start}
                    onChange={(e) => setSeasonForm({ ...seasonForm, reg_start: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Registration End *</label>
                  <input
                    type="datetime-local"
                    className="input"
                    required
                    value={seasonForm.reg_end}
                    onChange={(e) => setSeasonForm({ ...seasonForm, reg_end: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Voting Start *</label>
                  <input
                    type="datetime-local"
                    className="input"
                    required
                    value={seasonForm.vote_start}
                    onChange={(e) => setSeasonForm({ ...seasonForm, vote_start: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Voting End *</label>
                  <input
                    type="datetime-local"
                    className="input"
                    required
                    value={seasonForm.vote_end}
                    onChange={(e) => setSeasonForm({ ...seasonForm, vote_end: e.target.value })}
                  />
                </div>
                <div className="form-field full">
                  <label className="form-label">Event Description</label>
                  <textarea
                    className="textarea"
                    value={seasonForm.description}
                    onChange={(e) => setSeasonForm({ ...seasonForm, description: e.target.value })}
                  />
                </div>
                <div className="form-field full">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={seasonForm.is_current}
                      onChange={(e) => setSeasonForm({ ...seasonForm, is_current: e.target.checked })}
                    />
                    <span>Set as Current Featured Season on Website</span>
                  </label>
                </div>
                <div className="form-field full">
                  <button type="submit" className="btn btn-gold" disabled={saving}>
                    <Save size={16} />
                    {saving ? 'Saving...' : editingSeasonId === 'new' ? 'Create Season' : 'Save Season Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: PARTICIPANTS */}
        {tab === 'participants' && overview && (
          <div className="card">
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Search participant, category, email, or code..."
                value={partSearch}
                onChange={(e) => setPartSearch(e.target.value)}
              />
              <select
                className="select"
                style={{ width: 220 }}
                value={partSeasonFilter}
                onChange={(e) => setPartSeasonFilter(e.target.value)}
              >
                <option value="all">All Seasons</option>
                {overview.seasons.map((s) => (
                  <option key={s.id} value={s.id}>
                    Season {s.season_number}
                  </option>
                ))}
              </select>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Photo &amp; Code</th>
                    <th>Participant &amp; Contact</th>
                    <th>Season &amp; Category</th>
                    <th>Work / Performance</th>
                    <th>Fee &amp; Votes</th>
                    <th>Approval</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredParticipants.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {p.passport_photo_path ? (
                            <img src={p.passport_photo_path} alt={p.full_name} className="avatar" style={{ width: 48, height: 54 }} />
                          ) : (
                            <div className="avatar-placeholder" style={{ width: 48, height: 54, fontSize: '0.95rem' }}>
                              {p.full_name[0]}
                            </div>
                          )}
                          <code style={{ fontSize: '0.74rem' }}>{p.registration_code}</code>
                        </div>
                      </td>
                      <td>
                        <strong>{p.full_name}</strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{p.email}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>WA: {p.whatsapp}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-dim)', maxWidth: 220 }}>{p.full_address}</div>
                      </td>
                      <td>
                        <div>Season {p.season_number}</div>
                        <div style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>{p.category_name}</div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {p.work_link && (
                            <a href={p.work_link} target="_blank" rel="noreferrer" style={{ fontSize: '0.82rem' }}>
                              <ExternalLink size={12} style={{ display: 'inline' }} /> Work Link
                            </a>
                          )}
                          {p.work_file_path && (
                            <a href={p.work_file_path} target="_blank" rel="noreferrer" style={{ fontSize: '0.82rem' }}>
                              Uploaded File
                            </a>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            p.payment_status === 'paid' && p.approval_status === 'approved'
                              ? 'badge-green'
                              : p.payment_status === 'pending' && p.payment_txn_id
                                ? 'badge-amber'
                                : 'badge-crimson'
                          }`}
                        >
                          {p.payment_status === 'paid' && p.approval_status === 'approved'
                            ? `Confirmed · ₹${p.payment_amount}`
                            : p.payment_status === 'pending' && p.payment_txn_id
                              ? `Pending Approval · ₹${p.payment_amount}`
                              : `${p.payment_status} · ₹${p.payment_amount}`}
                        </span>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', marginTop: 4 }}>
                          {p.payment_txn_id || 'Unpaid'}
                        </div>
                        <div style={{ fontWeight: 700, color: 'var(--gold-bright)', marginTop: 4 }}>
                          {p.vote_count} Votes
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          {!(p.payment_status === 'paid' && p.approval_status === 'approved') && (
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="btn btn-gold btn-sm"
                                style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                                onClick={() => handleReviewParticipantPayment(p.id, true)}
                              >
                                <CheckCircle2 size={13} /> Approve Payment
                              </button>
                              <button
                                type="button"
                                className="btn btn-crimson btn-sm"
                                style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                                onClick={() => handleReviewParticipantPayment(p.id, false)}
                              >
                                Reject
                              </button>
                            </div>
                          )}
                          <select
                            className="select"
                            style={{ padding: '6px 8px', fontSize: '0.82rem', minWidth: 115 }}
                            value={p.approval_status}
                            onChange={(e) => handleParticipantStatus(p.id, e.target.value)}
                          >
                            <option value="approved">approved</option>
                            <option value="pending">pending</option>
                            <option value="rejected">rejected</option>
                          </select>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <a
                              href={buildQuickContactUrl(
                                'sms',
                                p.whatsapp,
                                `Rayagada Talented Awards: Hi ${p.full_name}, your registration (${p.registration_code}, ${p.category_name}) status is ${p.approval_status.toUpperCase()}.`
                              )}
                              className="btn btn-outline btn-sm"
                              style={{ padding: '4px 9px', fontSize: '0.7rem' }}
                            >
                              <Phone size={11} /> Free SMS
                            </a>
                            <a
                              href={buildQuickContactUrl(
                                'wa',
                                p.whatsapp,
                                `Rayagada Talented Awards: Hi ${p.full_name}, your registration (${p.registration_code}, ${p.category_name}) status is ${p.approval_status.toUpperCase()}.`
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-outline btn-sm"
                              style={{ padding: '4px 9px', fontSize: '0.7rem' }}
                            >
                              WhatsApp
                            </a>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: GALLERY MANAGER */}
        {tab === 'gallery' && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <form onSubmit={handleUploadGallery} className="card">
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>Upload Event Image to Gallery</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="form-field">
                  <label className="form-label">Season</label>
                  <select
                    className="select"
                    value={galForm.season_id}
                    onChange={(e) => setGalForm({ ...galForm, season_id: e.target.value })}
                  >
                    <option value="">General / All Seasons</option>
                    {(meta?.seasons || []).map((s) => (
                      <option key={s.id} value={s.id}>
                        Season {s.season_number}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">Photo Title *</label>
                  <input
                    className="input"
                    required
                    value={galForm.title}
                    onChange={(e) => setGalForm({ ...galForm, title: e.target.value })}
                    placeholder="e.g. Season 2 Best Singer Trophy Presentation"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Category Tag</label>
                  <input
                    className="input"
                    value={galForm.tag}
                    onChange={(e) => setGalForm({ ...galForm, tag: e.target.value })}
                    placeholder="Ceremony / Stage / Folk / Red Carpet"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Caption</label>
                  <textarea
                    className="textarea"
                    value={galForm.caption}
                    onChange={(e) => setGalForm({ ...galForm, caption: e.target.value })}
                    placeholder="Short description of the moment..."
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Image File *</label>
                  <input
                    type="file"
                    className="input"
                    required
                    accept="image/*"
                    onChange={(e) => setGalFile(e.target.files?.[0] || null)}
                  />
                </div>
                <button type="submit" className="btn btn-gold" disabled={saving}>
                  <Plus size={16} />
                  {saving ? 'Uploading...' : 'Add to Gallery'}
                </button>
              </div>
            </form>

            <div className="card">
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>Gallery Items &amp; Approvals ({gallery.length})</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {gallery.map((g) => {
                  const st = g.approval_status || 'approved';
                  const isEditing = editingGalId === g.id;
                  return (
                    <div key={g.id} className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                        <img
                          src={g.image_path}
                          alt={g.title}
                          style={{ width: 76, height: 56, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }}
                        />
                        <div style={{ flex: 1, minWidth: 160 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.92rem' }}>{g.title}</strong>
                            <span
                              className={`badge ${st === 'approved' ? 'badge-green' : st === 'rejected' ? 'badge-crimson' : 'badge-amber'}`}
                              style={{ padding: '2px 7px', fontSize: '0.62rem' }}
                            >
                              {st}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {g.season_number ? `Season ${g.season_number}` : 'General'} · {g.tag}
                            {g.uploaded_by ? ` · By ${g.uploaded_by}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {st !== 'approved' && (
                            <button
                              type="button"
                              className="btn btn-gold btn-sm"
                              onClick={() => handleGalleryPatch(g.id, { approval_status: 'approved' }, 'Photo approved for public gallery.')}
                              title="Approve photo"
                            >
                              <CheckCircle2 size={14} /> Approve
                            </button>
                          )}
                          {st !== 'rejected' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleGalleryPatch(g.id, { approval_status: 'rejected' }, 'Photo hidden/rejected.')}
                              title="Reject / Hide photo"
                            >
                              <XCircle size={14} color="#fda4af" />
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setEditingGalId(isEditing ? null : g.id);
                              setGalEditForm({ title: g.title || '', tag: g.tag || '', caption: g.caption || '' });
                            }}
                            title="Edit photo details"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleDeleteGallery(g.id)}
                            title="Delete photo"
                          >
                            <Trash2 size={14} color="#fda4af" />
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="form-grid" style={{ gap: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                          <div className="form-grid-2">
                            <input
                              className="input"
                              value={galEditForm.title}
                              onChange={(e) => setGalEditForm({ ...galEditForm, title: e.target.value })}
                              placeholder="Title"
                            />
                            <input
                              className="input"
                              value={galEditForm.tag}
                              onChange={(e) => setGalEditForm({ ...galEditForm, tag: e.target.value })}
                              placeholder="Tag"
                            />
                          </div>
                          <input
                            className="input"
                            value={galEditForm.caption}
                            onChange={(e) => setGalEditForm({ ...galEditForm, caption: e.target.value })}
                            placeholder="Caption"
                          />
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-gold btn-sm"
                              onClick={() => handleGalleryPatch(g.id, galEditForm, 'Photo details updated.')}
                            >
                              <Save size={13} /> Save Changes
                            </button>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingGalId(null)}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PAYMENT QR CODES */}
        {tab === 'payment-qr' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <h2 style={{ marginBottom: 6, fontSize: '1.2rem' }}>
                <QrCode size={18} style={{ display: 'inline', verticalAlign: '-3px', marginRight: 6 }} />
                Official Payment QR Code Setup
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 16 }}>
                Upload your official trust payment QR images directly from device storage. Participants and auditorium seat bookers will scan these QR codes to pay and wait for your Admin approval.
              </p>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 18 }}>
                <div className="form-field" style={{ flex: 1, minWidth: 220 }}>
                  <label className="form-label">Official UPI ID Display (Shown Below QR)</label>
                  <input
                    className="input"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. mmetrgda@upi"
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={qrBusy}
                  onClick={() => handleUploadPaymentQr('', null)}
                >
                  <Save size={15} /> Save UPI ID
                </button>
              </div>

              <div className="grid-2" style={{ gap: 18 }}>
                {/* Registration QR */}
                <div className="card-soft">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <strong style={{ color: 'var(--gold-bright)' }}>1. Registration Form QR Code</strong>
                    <span className={`badge ${paymentQr.registration_qr_url ? 'badge-green' : 'badge-amber'}`}>
                      {paymentQr.registration_qr_url ? 'Uploaded' : 'Not Set'}
                    </span>
                  </div>

                  {paymentQr.registration_qr_url && (
                    <div style={{ textAlign: 'center', marginBottom: 12 }}>
                      <div style={{ display: 'inline-block', background: '#fff', padding: 8, borderRadius: 10 }}>
                        <img
                          src={paymentQr.registration_qr_url}
                          alt="Registration Payment QR"
                          style={{ width: 170, height: 170, objectFit: 'contain', display: 'block' }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="form-field" style={{ marginBottom: 10 }}>
                    <label className="form-label">Choose Registration QR Image (from phone/PC)</label>
                    <input
                      type="file"
                      className="input"
                      accept="image/*"
                      onChange={(e) => setRegQrFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      disabled={!regQrFile || qrBusy}
                      onClick={() => handleUploadPaymentQr('registration', regQrFile)}
                    >
                      <Upload size={14} /> {qrBusy ? 'Uploading...' : 'Upload Registration QR'}
                    </button>
                    {paymentQr.registration_qr_url && (
                      <button
                        type="button"
                        className="btn btn-crimson btn-sm"
                        disabled={qrBusy}
                        onClick={() => handleClearPaymentQr('registration')}
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </div>
                </div>

                {/* Seat Booking QR */}
                <div className="card-soft">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <strong style={{ color: 'var(--gold-bright)' }}>2. Seat Booking Form QR Code</strong>
                    <span className={`badge ${paymentQr.seat_booking_qr_url ? 'badge-green' : 'badge-amber'}`}>
                      {paymentQr.seat_booking_qr_url ? 'Uploaded' : 'Not Set'}
                    </span>
                  </div>

                  {paymentQr.seat_booking_qr_url && (
                    <div style={{ textAlign: 'center', marginBottom: 12 }}>
                      <div style={{ display: 'inline-block', background: '#fff', padding: 8, borderRadius: 10 }}>
                        <img
                          src={paymentQr.seat_booking_qr_url}
                          alt="Seat Booking Payment QR"
                          style={{ width: 170, height: 170, objectFit: 'contain', display: 'block' }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="form-field" style={{ marginBottom: 10 }}>
                    <label className="form-label">Choose Seat Booking QR Image (from phone/PC)</label>
                    <input
                      type="file"
                      className="input"
                      accept="image/*"
                      onChange={(e) => setSeatQrFile(e.target.files?.[0] || null)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      disabled={!seatQrFile || qrBusy}
                      onClick={() => handleUploadPaymentQr('seat_booking', seatQrFile)}
                    >
                      <Upload size={14} /> {qrBusy ? 'Uploading...' : 'Upload Seat Booking QR'}
                    </button>
                    {paymentQr.seat_booking_qr_url && (
                      <button
                        type="button"
                        className="btn btn-crimson btn-sm"
                        disabled={qrBusy}
                        onClick={() => handleClearPaymentQr('seat_booking')}
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: CONTACT MESSAGES */}
        {tab === 'messages' && overview && (
          <div className="card">
            <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>Contact Us Submissions</h2>
            {!overview.messages.length ? (
              <p style={{ color: 'var(--text-muted)' }}>No contact inquiries submitted yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Sender</th>
                      <th>Subject &amp; Message</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.messages.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <strong>{m.name}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{m.email}</div>
                          {m.phone && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{m.phone}</div>}
                        </td>
                        <td>
                          {m.subject && <div style={{ color: 'var(--gold-bright)', fontWeight: 600 }}>{m.subject}</div>}
                          <div style={{ fontSize: '0.88rem' }}>{m.message}</div>
                        </td>
                        <td style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {formatDateTime(m.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: AUDITORIUM SEATS & 3D STAGE */}
        {tab === 'seats' && overview && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <AdminAuditoriumStageTab
              stageConfig={adminSeats?.stage_config || meta?.stage_config}
              onSaved={() => {
                loadAdminSeats(seatSeasonId);
                onRefreshMeta?.();
              }}
              onNotice={setNotice}
            />

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Auditorium Seat Pricing &amp; Availability</h2>
                  <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    Set fixed seat booking amounts per section (or uniformly across all sections) and toggle section availability.
                  </p>
                </div>
                <select
                  className="select"
                  style={{ width: 240 }}
                  value={seatSeasonId}
                  onChange={(e) => {
                    setSeatSeasonId(e.target.value);
                    loadAdminSeats(e.target.value);
                  }}
                >
                  {overview.seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      Season {s.season_number} — {s.status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="card-soft" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16 }}>
                <strong style={{ color: 'var(--gold-bright)' }}>Set Same Fixed Seat Amount for All Sections (₹):</strong>
                <input
                  type="number"
                  min="0"
                  className="input"
                  style={{ width: 130 }}
                  value={uniformSeatPrice}
                  onChange={(e) => setUniformSeatPrice(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={async () => {
                    try {
                      const res = await apiRequest('/api/admin/seats/section-price', {
                        method: 'PATCH',
                        auth: 'admin',
                        body: { season_id: seatSeasonId, price: Number(uniformSeatPrice), apply_all: true },
                      });
                      setNotice({ type: 'success', text: res.message });
                      await loadAdminSeats(seatSeasonId);
                    } catch (err) {
                      setNotice({ type: 'error', text: err.message });
                    }
                  }}
                >
                  Apply ₹{uniformSeatPrice} to All
                </button>
              </div>

              {adminSeats && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Auditorium Section</th>
                        <th>Available / Total</th>
                        <th>Seat Amount (₹)</th>
                        <th>Toggle Section Availability</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminSeats.sections.map((sec) => {
                        const secSeats = adminSeats.seats.filter((x) => x.section_code === sec.code);
                        const avail = secSeats.filter(
                          (x) => (x.effective_status || x.status) === 'available' || x.effective_status === 'held_by_me'
                        ).length;
                        const unavailCount = secSeats.filter((x) => x.effective_status === 'unavailable').length;
                        return (
                          <tr key={sec.code}>
                            <td>
                              <strong>{sec.label}</strong>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{sec.code}</div>
                            </td>
                            <td>
                              <span className={`badge ${avail > 0 ? 'badge-green' : unavailCount === secSeats.length ? 'badge-muted' : 'badge-crimson'}`}>
                                {avail} / {secSeats.length} Available{unavailCount > 0 ? ` (${unavailCount} Grey)` : ''}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                <input
                                  type="number"
                                  min="0"
                                  className="input"
                                  style={{ width: 92, padding: '6px 8px' }}
                                  value={sectionPrices[sec.code] ?? sec.price}
                                  onChange={(e) =>
                                    setSectionPrices({ ...sectionPrices, [sec.code]: e.target.value })
                                  }
                                />
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={async () => {
                                    try {
                                      const res = await apiRequest('/api/admin/seats/section-price', {
                                        method: 'PATCH',
                                        auth: 'admin',
                                        body: {
                                          season_id: seatSeasonId,
                                          code: sec.code,
                                          price: Number(sectionPrices[sec.code] ?? sec.price),
                                        },
                                      });
                                      setNotice({ type: 'success', text: res.message });
                                      await loadAdminSeats(seatSeasonId);
                                    } catch (err) {
                                      setNotice({ type: 'error', text: err.message });
                                    }
                                  }}
                                >
                                  Save
                                </button>
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={async () => {
                                    await apiRequest('/api/admin/seats/toggle', {
                                      method: 'PATCH',
                                      auth: 'admin',
                                      body: { season_id: seatSeasonId, section_code: sec.code, status: 'available' },
                                    });
                                    await loadAdminSeats(seatSeasonId);
                                  }}
                                >
                                  Open All
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-crimson btn-sm"
                                  onClick={async () => {
                                    await apiRequest('/api/admin/seats/toggle', {
                                      method: 'PATCH',
                                      auth: 'admin',
                                      body: { season_id: seatSeasonId, section_code: sec.code, status: 'booked' },
                                    });
                                    await loadAdminSeats(seatSeasonId);
                                  }}
                                >
                                  Mark Booked
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  style={{ borderColor: '#64748b', color: '#cbd5e1' }}
                                  onClick={async () => {
                                    await apiRequest('/api/admin/seats/toggle', {
                                      method: 'PATCH',
                                      auth: 'admin',
                                      body: { season_id: seatSeasonId, section_code: sec.code, status: 'unavailable' },
                                    });
                                    await loadAdminSeats(seatSeasonId);
                                  }}
                                >
                                  Mark Unavailable (Grey)
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>
                Seat Bookings ({adminSeats?.bookings?.length || 0})
              </h2>
              {!adminSeats?.bookings?.length ? (
                <p style={{ color: 'var(--text-muted)' }}>No auditorium seat bookings recorded yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Booking Code</th>
                        <th>Name &amp; WhatsApp</th>
                        <th>Seats Booked</th>
                        <th>Paid</th>
                        <th>Status / Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminSeats.bookings.map((b) => (
                        <tr key={b.id}>
                          <td><code>{b.booking_code}</code></td>
                          <td>
                            <strong>{b.booker_name}</strong>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>WA: {b.whatsapp}</div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                              {b.seats.map((s) => (
                                <span key={s.seat_code} className="badge badge-gold" style={{ fontSize: '0.68rem' }}>
                                  {s.section_label} {s.row_label}-{s.seat_number}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td>
                            <strong>₹{b.total_amount}</strong>
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>{b.payment_txn_display || b.payment_txn_id}</div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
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
                                    ? 'Rejected / Cancelled'
                                    : 'Pending Approval'}
                              </span>
                              {b.approval_state === 'pending_approval' && (
                                <button
                                  type="button"
                                  className="btn btn-gold btn-sm"
                                  onClick={async () => {
                                    const res = await apiRequest(`/api/admin/seat-bookings/${b.id}/approve`, {
                                      method: 'POST',
                                      auth: 'admin',
                                    });
                                    setNotice({ type: 'success', text: res.message });
                                    await loadAdminSeats(seatSeasonId);
                                  }}
                                >
                                  <CheckCircle2 size={13} /> Approve Payment
                                </button>
                              )}
                              {b.payment_status === 'paid' && (
                                <button
                                  type="button"
                                  className="btn btn-crimson btn-sm"
                                  onClick={async () => {
                                    const res = await apiRequest(`/api/admin/seat-bookings/${b.id}/cancel`, {
                                      method: 'POST',
                                      auth: 'admin',
                                    });
                                    setNotice({ type: 'success', text: res.message });
                                    await loadAdminSeats(seatSeasonId);
                                  }}
                                >
                                  {b.approval_state === 'pending_approval' ? 'Reject & Free Seats' : 'Cancel & Free Seats'}
                                </button>
                              )}
                              <a
                                href={buildQuickContactUrl(
                                  'sms',
                                  b.whatsapp,
                                  `Rayagada Talented Awards Seats (${b.booking_code}): Hi ${b.booker_name}, your auditorium seat booking status is ${b.approval_state === 'confirmed' ? 'CONFIRMED' : b.approval_state.toUpperCase()}.`
                                )}
                                className="btn btn-outline btn-sm"
                                style={{ padding: '4px 9px', fontSize: '0.7rem' }}
                              >
                                <Phone size={11} /> Free SMS
                              </a>
                              <a
                                href={buildQuickContactUrl(
                                  'wa',
                                  b.whatsapp,
                                  `Rayagada Talented Awards Seats (${b.booking_code}): Hi ${b.booker_name}, your auditorium seat booking status is ${b.approval_state === 'confirmed' ? 'CONFIRMED' : b.approval_state.toUpperCase()}.`
                                )}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-outline btn-sm"
                                style={{ padding: '4px 9px', fontSize: '0.7rem' }}
                              >
                                WhatsApp
                              </a>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: CATEGORIES (42+) */}
        {tab === 'categories' && overview && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <form
              className="card"
              onSubmit={async (e) => {
                e.preventDefault();
                setNotice(null);
                try {
                  const res = await apiRequest('/api/admin/categories', { method: 'POST', auth: 'admin', body: newCat });
                  setNotice({ type: 'success', text: res.message || 'Category created.' });
                  setNewCat({ name: '', group_name: 'Performing Arts' });
                  await Promise.all([loadAdminData(), onRefreshMeta()]);
                } catch (err) {
                  setNotice({ type: 'error', text: err.message });
                }
              }}
            >
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>Add Talent Category</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-field">
                  <label className="form-label">Category Name *</label>
                  <input
                    className="input"
                    required
                    value={newCat.name}
                    onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                    placeholder="e.g., Best Classical Instrumental"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Discipline Group *</label>
                  <input
                    className="input"
                    required
                    value={newCat.group_name}
                    onChange={(e) => setNewCat({ ...newCat, group_name: e.target.value })}
                    placeholder="Performing Arts / Cinema / Music / Digital & Junior"
                  />
                </div>
                <button type="submit" className="btn btn-gold btn-sm" style={{ alignSelf: 'flex-start' }}>
                  <Plus size={15} /> Create Category
                </button>
              </div>
            </form>

            <div className="card">
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>
                All Talent Categories ({(overview.categories || []).length})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 460, overflowY: 'auto' }}>
                {(overview.categories || []).map((c) => (
                  <div key={c.id} className="card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px' }}>
                    <div>
                      <strong style={{ fontSize: '0.9rem' }}>{c.name}</strong>
                      <div style={{ fontSize: '0.74rem', color: 'var(--gold-bright)' }}>{c.group_name}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      title="Delete category"
                      onClick={async () => {
                        try {
                          await apiRequest(`/api/admin/categories/${c.id}`, { method: 'DELETE', auth: 'admin' });
                          setNotice({ type: 'success', text: `Deleted category "${c.name}".` });
                          await Promise.all([loadAdminData(), onRefreshMeta()]);
                        } catch (err) {
                          setNotice({ type: 'error', text: err.message });
                        }
                      }}
                    >
                      <Trash2 size={14} color="#fda4af" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: VOTERS & USERS */}
        {tab === 'voters' && overview && (
          <div className="card">
            <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>
              Registered Phone-Verified Voters ({overview.voters?.length || 0})
            </h2>
            {!overview.voters?.length ? (
              <p style={{ color: 'var(--text-muted)' }}>No verified voters have signed in yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Voter Name</th>
                      <th>Verified Phone</th>
                      <th>Joined</th>
                      <th>Status / Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.voters.map((v) => (
                      <tr key={v.id}>
                        <td><strong>{v.full_name}</strong></td>
                        <td>{v.phone}</td>
                        <td style={{ color: 'var(--text-muted)' }}>{formatDateTime(v.created_at)}</td>
                        <td>
                          <button
                            type="button"
                            className={`btn btn-sm ${v.phone_verified ? 'btn-gold' : 'btn-outline'}`}
                            onClick={async () => {
                              try {
                                await apiRequest(`/api/admin/voters/${v.id}/verify`, {
                                  method: 'PATCH',
                                  auth: 'admin',
                                  body: { phone_verified: !v.phone_verified },
                                });
                                await loadAdminData();
                              } catch (err) {
                                setNotice({ type: 'error', text: err.message });
                              }
                            }}
                          >
                            {v.phone_verified ? 'Verified' : 'Disabled'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: ANNOUNCEMENTS */}
        {tab === 'announcements' && overview && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <form
              className="card"
              onSubmit={async (e) => {
                e.preventDefault();
                setNotice(null);
                try {
                  const res = await apiRequest('/api/admin/announcements', { method: 'POST', auth: 'admin', body: annForm });
                  setNotice({
                    type: 'success',
                    text: res.broadcast
                      ? `Announcement published! Sent ${res.broadcast.sent_emails} email(s) & ${res.broadcast.sent_sms} SMS.`
                      : res.message || 'Announcement published.',
                  });
                  setAnnForm({ title: '', message: '', tag: 'Announcement', broadcast: false });
                  await Promise.all([loadAdminData(), onRefreshMeta()]);
                } catch (err) {
                  setNotice({ type: 'error', text: err.message });
                }
              }}
            >
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>Publish Official Announcement</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-field">
                  <label className="form-label">Announcement Title *</label>
                  <input
                    className="input"
                    required
                    value={annForm.title}
                    onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                    placeholder="e.g., Season 4 Audition Schedule Update"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Badge / Tag</label>
                  <input
                    className="input"
                    value={annForm.tag}
                    onChange={(e) => setAnnForm({ ...annForm, tag: e.target.value })}
                    placeholder="Season 4 / Urgent / Update"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Announcement Message *</label>
                  <textarea
                    className="textarea"
                    required
                    rows={3}
                    value={annForm.message}
                    onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                    placeholder="Enter public announcement details shown in the Notification Bell & Homepage..."
                  />
                </div>
                <label className="card-soft" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', cursor: 'pointer', fontSize: '0.84rem' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(annForm.broadcast)}
                    onChange={(e) => setAnnForm({ ...annForm, broadcast: e.target.checked })}
                  />
                  <span>Also broadcast Free Email &amp; SMS to registered participants &amp; voters</span>
                </label>
                <button type="submit" className="btn btn-gold btn-sm" style={{ alignSelf: 'flex-start' }}>
                  <Megaphone size={15} /> Publish Announcement
                </button>
              </div>
            </form>

            <div className="card">
              <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>
                Published Announcements ({overview.announcements?.length || 0})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(overview.announcements || []).map((a) => (
                  <div key={a.id} className="card-soft" style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                    <div>
                      <strong style={{ color: 'var(--gold-bright)' }}>{a.title}</strong>
                      <p style={{ margin: '4px 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>{a.message}</p>
                      <span className="badge badge-purple" style={{ fontSize: '0.62rem' }}>{a.tag}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        await apiRequest(`/api/admin/announcements/${encodeURIComponent(a.id)}`, { method: 'DELETE', auth: 'admin' });
                        await Promise.all([loadAdminData(), onRefreshMeta()]);
                      }}
                    >
                      <Trash2 size={14} color="#fda4af" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: RATINGS MODERATION */}
        {tab === 'ratings' && overview && (
          <div className="card">
            <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>
              Audience Ratings &amp; Feedback ({overview.ratings?.length || 0})
            </h2>
            {!overview.ratings?.length ? (
              <p style={{ color: 'var(--text-muted)' }}>No audience reviews submitted yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {overview.ratings.map((r) => (
                  <div key={r.id} className="card-soft" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <strong>{r.reviewer_name}</strong>
                        <span className="badge badge-gold">{r.stars}/5 Stars</span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>{r.contact} · {formatDateTime(r.created_at)}</div>
                      {r.comment && <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>{r.comment}</p>}
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        await apiRequest(`/api/admin/ratings/${encodeURIComponent(r.id)}`, { method: 'DELETE', auth: 'admin' });
                        await Promise.all([loadAdminData(), onRefreshMeta()]);
                      }}
                    >
                      <Trash2 size={14} color="#fda4af" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: WEBSITE CONTENT */}
        {tab === 'website-content' && overview && (
          <form
            className="card"
            onSubmit={async (e) => {
              e.preventDefault();
              setNotice(null);
              try {
                const res = await apiRequest('/api/admin/website-content', { method: 'PATCH', auth: 'admin', body: wcForm });
                setNotice({ type: 'success', text: res.message || 'Website content saved.' });
                await Promise.all([loadAdminData(), onRefreshMeta()]);
              } catch (err) {
                setNotice({ type: 'error', text: err.message });
              }
            }}
          >
            <h2 style={{ marginBottom: 14, fontSize: '1.2rem' }}>Manage Homepage &amp; Trust Contact Content</h2>
            <div className="form-grid" style={{ gap: 12 }}>
              <div className="form-field">
                <label className="form-label">Hero Description</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={wcForm.hero_subtitle}
                  onChange={(e) => setWcForm({ ...wcForm, hero_subtitle: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label className="form-label">Season Banner Note</label>
                <input
                  className="input"
                  value={wcForm.season_banner_note}
                  onChange={(e) => setWcForm({ ...wcForm, season_banner_note: e.target.value })}
                />
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">Contact Phone</label>
                  <input
                    className="input"
                    value={wcForm.contact_phone}
                    onChange={(e) => setWcForm({ ...wcForm, contact_phone: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Contact Email</label>
                  <input
                    className="input"
                    value={wcForm.contact_email}
                    onChange={(e) => setWcForm({ ...wcForm, contact_email: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-field">
                <label className="form-label">Office Address</label>
                <input
                  className="input"
                  value={wcForm.contact_address}
                  onChange={(e) => setWcForm({ ...wcForm, contact_address: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-gold btn-sm" style={{ alignSelf: 'flex-start' }}>
                <Save size={15} /> Save Website Content
              </button>
            </div>
          </form>
        )}

        {/* TAB: FREE EMAIL & SMS NOTIFICATIONS */}
        {tab === 'notifications' && (
          <AdminNotificationsTab onNotice={setNotice} />
        )}

          </div>
        </div>
      </div>
    </section>
  );
}
