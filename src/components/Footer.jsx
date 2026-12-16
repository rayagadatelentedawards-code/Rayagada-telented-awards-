import React from 'react';
import { Phone, Mail, MapPin, Award } from 'lucide-react';

export default function Footer({ onNavigate, meta }) {
  const contact = meta?.contact || {};
  const phone = contact.phone || '+91 95565 78513';
  const email = contact.email || 'mmetrgda@gmail.com';
  const address = contact.address || 'Kasturi Nagar 6th line, Rayagada, Pin: 765001, Odisha';
  return (
    <footer className="footer">
      <div className="container">
        <div className="grid-3" style={{ marginBottom: 26 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <img
                src="/assets/mmet-logo.jpg"
                alt="MMET"
                style={{ width: 44, height: 40, borderRadius: 8, objectFit: 'contain', border: '1px solid var(--border)' }}
              />
              <div>
                <div className="font-display" style={{ color: 'var(--gold-bright)', fontWeight: 700 }}>
                  Rayagada Talented Awards
                </div>
                <div style={{ fontSize: '0.78rem' }}>Maa Majhighariani Entertainment Trust</div>
              </div>
            </div>
            <p style={{ margin: 0, lineHeight: 1.6 }}>
              An annual celebration of cinema, folk arts, music, dance, and digital creators—nurturing hidden talent and preserving Odisha&apos;s cultural &amp; tribal heritage.
            </p>
          </div>

          <div>
            <div className="font-display" style={{ color: 'var(--gold-bright)', fontWeight: 700, marginBottom: 10 }}>
              Quick Links
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {[
                ['seasons', 'Seasons & Upcoming Event'],
                ['register', 'Online Participant Registration'],
                ['seats', 'Auditorium Seat Booking'],
                ['voter-login', 'Voter Login (Phone OTP)'],
                ['vote', 'Public Voting & Voter Profile'],
                ['gallery', 'Awards Photo Gallery'],
                ['about', 'About Trust & Founder'],
                ['privacy', 'Privacy Policy'],
                ['terms', 'Terms & Conditions'],
                ['admin', 'Administrator Login Portal'],
              ].map(([id, label]) => (
                <a
                  key={id}
                  href={`#/${id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(id);
                  }}
                  style={{
                    color: 'var(--text-muted)',
                    textDecoration: 'none',
                    fontSize: '0.88rem',
                    display: 'inline-block',
                  }}
                >
                  • {label}
                </a>
              ))}
            </div>
          </div>

          <div>
            <div className="font-display" style={{ color: 'var(--gold-bright)', fontWeight: 700, marginBottom: 10 }}>
              Contact Trust Office
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Phone size={15} color="var(--gold)" />
                <span>{phone}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Mail size={15} color="var(--gold)" />
                <span>{email}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <MapPin size={15} color="var(--gold)" style={{ marginTop: 3, flexShrink: 0 }} />
                <span>{address}</span>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--border-soft)',
            paddingTop: 16,
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: '0.8rem',
          }}
        >
          <span>
            <Award size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Organized by Maa Majhighariani Entertainment Trust · Managing Trustee &amp; Founder: Santosh Kumar Bacha (Supreet)
          </span>
          <span>
            <a
              href="/privacy-policy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('privacy');
              }}
              style={{ color: 'var(--gold-bright)', marginRight: 14, textDecoration: 'none' }}
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('terms');
              }}
              style={{ color: 'var(--gold-bright)', textDecoration: 'none' }}
            >
              Terms &amp; Rules
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
