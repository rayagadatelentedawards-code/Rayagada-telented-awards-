import React, { useState } from 'react';
import { Award, Phone, Mail, MapPin, Send, CheckCircle2, AlertCircle, HeartHandshake } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function AboutContactPage({ meta }) {
  const { founder, contact } = meta || {};
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    try {
      setSending(true);
      const res = await apiRequest('/api/contact', {
        method: 'POST',
        body: form,
      });
      setStatus({ type: 'success', text: res.message });
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="section">
      <div className="container">
        {/* About Us */}
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <HeartHandshake size={13} /> Cultural NGO &amp; Organizer
            </span>
            <h1 className="section-title">About Maa Majhighariani Entertainment Trust</h1>
            <p className="section-sub">
              The organizing body behind Rayagada Talented Awards—dedicated to regional language, performing arts, and tribal heritage preservation.
            </p>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 34, alignItems: 'stretch' }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <img
                src="/assets/mmet-logo.jpg"
                alt="Maa Majhighariani Entertainment Trust"
                style={{ width: 72, height: 68, borderRadius: 12, objectFit: 'contain', border: '1px solid var(--border)' }}
              />
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--gold-bright)' }}>
                  Our Mission &amp; Vision
                </h2>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Rayagada District, Odisha
                </div>
              </div>
            </div>

            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              <strong style={{ color: 'var(--text)' }}>Maa Majhighariani Entertainment Trust (MMET)</strong> is a dedicated non-governmental cultural trust working to preserve and promote regional language, cinema, music, and traditional performing arts.
            </p>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              Through annual showcases like the <strong style={{ color: 'var(--gold-bright)' }}>Rayagada Talented Awards</strong>, the trust discovers and publicizes hidden local talent, supports active working artists, and honors eminent figures, legal luminaries, and accomplished creators for their contributions to society.
            </p>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              MMET also champions a district art and culture training hub focused on skill development for folk performers and raising awareness around GIT-recognized indigenous communities, including <strong style={{ color: 'var(--text)' }}>Kapadagunda</strong> and <strong style={{ color: 'var(--text)' }}>Idtal</strong> cultural traditions, helping preserve their heritage for future generations.
            </p>
          </div>

          {/* Founder Card */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="founder-photo-wrap">
              <img src="/assets/founder.jpg" alt={founder?.name || 'Santosh Kumar Bacha (Supreet)'} />
            </div>
            <div>
              <span className="badge badge-gold" style={{ marginBottom: 6 }}>
                <Award size={12} /> Managing Trustee / Founder
              </span>
              <h2 style={{ margin: '0 0 4px', fontSize: '1.3rem', color: 'var(--text)' }}>
                {founder?.name || 'Santosh Kumar Bacha (Supreet)'}
              </h2>
              <div style={{ color: 'var(--gold-bright)', fontWeight: 600, fontSize: '0.88rem', marginBottom: 8 }}>
                {founder?.role_note || 'Present - Vice President of Zilla Kala Sanskruti Sangha Rayagada'} · Founder of Trust
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                Guiding Maa Majhighariani Entertainment Trust to build an inclusive, season-wise cultural stage where creators, directors, folk artists, and junior stars receive district- and state-wide recognition.
              </p>
            </div>
          </div>
        </div>

        {/* Contact Us */}
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card">
            <h2 className="section-title" style={{ fontSize: '1.45rem', marginBottom: 8 }}>Contact Us</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
              Reach out to Maa Majhighariani Entertainment Trust for sponsorship, artist inquiries, media accreditation, or event support.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card-soft" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ padding: 10, borderRadius: 10, background: 'var(--gold-dim)', color: 'var(--gold-bright)' }}>
                  <Phone size={20} />
                </div>
                <div>
                  <div className="stat-label">Official Phone / WhatsApp</div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    {contact?.phone || '+91 95565 78513'}
                  </div>
                </div>
              </div>

              <div className="card-soft" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ padding: 10, borderRadius: 10, background: 'var(--gold-dim)', color: 'var(--gold-bright)' }}>
                  <Mail size={20} />
                </div>
                <div>
                  <div className="stat-label">Official Email</div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    {contact?.email || 'mmetrgda@gmail.com'}
                  </div>
                </div>
              </div>

              <div className="card-soft" style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <div style={{ padding: 10, borderRadius: 10, background: 'var(--gold-dim)', color: 'var(--gold-bright)' }}>
                  <MapPin size={20} />
                </div>
                <div>
                  <div className="stat-label">Trust Office Address</div>
                  <div style={{ fontWeight: 600, fontSize: '0.98rem' }}>
                    {contact?.address || 'Kasturi Nagar 6th line, Rayagada, Pin: 765001, Odisha'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="card">
            <h2 className="section-title" style={{ fontSize: '1.45rem', marginBottom: 8 }}>Send an Inquiry</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
              Have a question about registration, categories, or Season 3? Write to our organizing team.
            </p>

            {status && (
              <div className={`alert ${status.type === 'success' ? 'alert-success' : 'alert-error'}`}>
                {status.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                <span>{status.text}</span>
              </div>
            )}

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Your Name *</label>
                <input
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Full name"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Email *</label>
                <input
                  type="email"
                  className="input"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Phone / WhatsApp</label>
                <input
                  className="input"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 ..."
                />
              </div>
              <div className="form-field">
                <label className="form-label">Subject</label>
                <input
                  className="input"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Sponsorship / Participant query"
                />
              </div>
              <div className="form-field full">
                <label className="form-label">Message *</label>
                <textarea
                  className="textarea"
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Write your message here..."
                />
              </div>
              <div className="form-field full">
                <button type="submit" className="btn btn-gold" disabled={sending}>
                  <Send size={16} />
                  {sending ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
