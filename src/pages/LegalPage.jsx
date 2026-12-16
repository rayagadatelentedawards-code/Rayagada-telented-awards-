import React from 'react';
import { ShieldCheck, FileText, Mail, Phone, MapPin, ArrowLeft } from 'lucide-react';

export default function LegalPage({ mode = 'privacy', meta, onNavigate }) {
  const contact = meta?.contact || {};
  const phone = contact.phone || '+91 95565 78513';
  const email = contact.email || 'mmetrgda@gmail.com';
  const address = contact.address || 'Kasturi Nagar 6th line, Rayagada, Pin: 765001, Odisha, India';
  const isPrivacy = mode !== 'terms';

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 880 }}>
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              {isPrivacy ? <ShieldCheck size={13} /> : <FileText size={13} />}
              Official Legal &amp; App Store Compliance
            </span>
            <h1 className="section-title">
              {isPrivacy
                ? 'Privacy Policy — Rayagada Talented Awards'
                : 'Terms & Conditions — Rayagada Talented Awards'}
            </h1>
            <p className="section-sub">
              Published by Maa Majhighariani Entertainment Trust (MMET), Rayagada, Odisha · Effective December 2026
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${isPrivacy ? 'btn-gold' : 'btn-outline'}`}
              onClick={() => onNavigate('privacy')}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              className={`btn btn-sm ${!isPrivacy ? 'btn-gold' : 'btn-outline'}`}
              onClick={() => onNavigate('terms')}
            >
              Terms &amp; Rules
            </button>
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18, lineHeight: 1.7 }}>
          {isPrivacy ? (
            <>
              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  1. Who We Are
                </h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  Rayagada Talented Awards (&ldquo;RTA&rdquo;, package ID <code>com.mmet.rayagadaawards</code>) is operated by{' '}
                  <strong style={{ color: 'var(--text)' }}>Maa Majhighariani Entertainment Trust (MMET)</strong>, a non-governmental cultural organization based in Rayagada, Odisha, India.
                </p>
              </div>

              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  2. Information We Collect
                </h2>
                <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-muted)' }}>
                  <li><strong>Participant Registrations:</strong> Full name, stage/artist name, age group, phone/WhatsApp number, optional email, category selection, work link/media, passport photograph, and payment transaction reference (UTR / UPI ID).</li>
                  <li><strong>Public Voting Verification:</strong> Phone number (verified via one-time OTP) and voter name solely to prevent duplicate or automated voting.</li>
                  <li><strong>Auditorium Seat Bookings:</strong> Booker name, WhatsApp number, optional email, selected seat codes, and UPI payment transaction reference.</li>
                  <li><strong>Gallery &amp; Feedback:</strong> Submitted event photographs (subject to admin moderation) and star ratings/reviews.</li>
                </ul>
              </div>

              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  3. How We Use &amp; Protect Your Data
                </h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  Your details are used strictly to administer award nominations, verify votes fairly, issue auditorium seating passes, and send official event SMS/email updates. We <strong style={{ color: 'var(--text)' }}>never sell, rent, or trade user data</strong> to third-party advertisers. All traffic is encrypted over HTTPS/TLS with role-based access control protecting personal records.
                </p>
              </div>

              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  4. Data Deletion &amp; Correction Rights
                </h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  Participants, voters, and attendees may request correction or deletion of their personal data at any time by emailing{' '}
                  <a href={`mailto:${email}`} style={{ color: 'var(--gold-bright)' }}>{email}</a> or calling <strong style={{ color: 'var(--text)' }}>{phone}</strong>.
                </p>
              </div>
            </>
          ) : (
            <>
              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  1. Eligibility &amp; Award Rules
                </h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  Participation across all 42 talent categories is open to eligible artists, creators, dancers, singers, filmmakers, folk performers, and junior talents. All entries undergo organizer verification before public voting opens.
                </p>
              </div>

              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  2. Official QR Payments &amp; Seat Locking
                </h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  Selected auditorium seats are temporarily reserved for 5 minutes during checkout. Bookings and participant registrations remain in &ldquo;Waiting for Admin Approval&rdquo; until the submitted UPI/UTR transaction is verified by MMET. Passes are issued only after verification.
                </p>
              </div>

              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  3. Fair Voting &amp; Community Standards
                </h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  Public voting uses OTP phone verification to enforce fair limits per voter per season. Automated voting, spam gallery uploads, offensive content, or fraudulent payment claims result in immediate disqualification.
                </p>
              </div>

              <div>
                <h2 style={{ color: 'var(--gold-bright)', fontSize: '1.15rem', marginBottom: 6 }}>
                  4. Event Schedule &amp; Contact
                </h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  Maa Majhighariani Entertainment Trust reserves the right to announce or adjust season registration windows, seating arrangements, and event dates with advance notice on the website and mobile app.
                </p>
              </div>
            </>
          )}

          <div
            className="card-soft"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              fontSize: '0.88rem',
              borderColor: 'rgba(247, 210, 119, 0.35)',
            }}
          >
            <strong style={{ color: 'var(--gold-bright)' }}>Official Organizer Contact</strong>
            <span>Maa Majhighariani Entertainment Trust (MMET)</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><Phone size={14} color="var(--gold)" /> {phone}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><Mail size={14} color="var(--gold)" /> {email}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><MapPin size={14} color="var(--gold)" /> {address}</span>
          </div>

          <div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('home')}>
              <ArrowLeft size={14} /> Back to Home
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
