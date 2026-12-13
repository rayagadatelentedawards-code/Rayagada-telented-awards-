import React, { useState } from 'react';
import {
  Award,
  Calendar,
  UserPlus,
  Vote,
  UserCheck,
  Armchair,
  Image as ImageIcon,
  Info,
  ShieldCheck,
  Menu,
  X,
  ChevronRight,
  Bell,
  ArrowRight,
  Megaphone,
} from 'lucide-react';
import { formatDateTime } from '../api';
import { showBrowserNotification } from '../lib/browserAlerts.js';

const DESKTOP_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'seasons', label: 'Events' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'vote', label: 'Vote' },
  { id: 'voter-login', label: 'Login' },
  { id: 'contact', label: 'Contact', target: 'about' },
];

const ALL_MENU_ITEMS = [
  { id: 'home', label: 'Home', icon: Award },
  { id: 'seasons', label: 'Events & Seasons', icon: Calendar },
  { id: 'register', label: 'Register Talent', icon: UserPlus },
  { id: 'seats', label: 'Book Auditorium Seats', icon: Armchair },
  { id: 'voter-login', label: 'Voter Login & Profile', icon: UserCheck },
  { id: 'vote', label: 'Vote & Ballot', icon: Vote },
  { id: 'gallery', label: 'Gallery & Uploads', icon: ImageIcon },
  { id: 'about', label: 'About & Contact', icon: Info },
  { id: 'admin', label: 'Admin Portal', icon: ShieldCheck },
];

export default function Navbar({
  page,
  onNavigate,
  voter,
  admin,
  uiMode = 'windows',
  announcements = [],
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const isAndroid = uiMode === 'android';

  const enableAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const p = await Notification.requestPermission();
      setNotifPerm(p);
      if (p === 'granted') {
        void showBrowserNotification({
          title: 'Rayagada Talented Awards Alerts Enabled',
          body: 'You will now receive official season updates, voting alerts, and ceremony announcements.',
          tag: 'rta-welcome-alert',
          url: '/#/seasons',
        });
      }
    } catch {
      // ignore
    }
  };

  const handleSelect = (id) => {
    onNavigate(id);
    setMenuOpen(false);
    setBellOpen(false);
  };

  const renderBellPopover = () =>
    bellOpen && (
      <div className="bell-popover" role="dialog" aria-label="Latest Announcements">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--gold-bright)', fontSize: '0.88rem' }}>
            <Megaphone size={15} /> Official Announcements
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {notifPerm !== 'unsupported' && notifPerm !== 'granted' && (
              <button
                type="button"
                onClick={enableAlerts}
                className="btn btn-gold btn-sm"
                style={{ padding: '3px 9px', fontSize: '0.68rem' }}
              >
                Enable Alerts
              </button>
            )}
            <button
              type="button"
              onClick={() => setBellOpen(false)}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2 }}
              aria-label="Close notifications"
            >
              <X size={16} />
            </button>
          </div>
        </div>
        {!announcements.length ? (
          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', padding: '8px 0' }}>
            No announcements at the moment.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
            {announcements.slice(0, 6).map((a) => (
              <div key={a.id} className="card-soft" style={{ padding: '10px 12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                  <strong style={{ fontSize: '0.82rem', color: 'var(--gold-bright)' }}>{a.title}</strong>
                  {a.tag && (
                    <span className="badge badge-purple" style={{ padding: '1px 7px', fontSize: '0.62rem' }}>
                      {a.tag}
                    </span>
                  )}
                </div>
                <p style={{ margin: '0 0 4px', fontSize: '0.78rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                  {a.message}
                </p>
                {a.created_at && (
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>{formatDateTime(a.created_at)}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );

  const renderDrawer = () =>
    menuOpen && (
      <div className="nav-drawer" role="menu">
        {ALL_MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const badgeText =
            (item.id === 'vote' || item.id === 'voter-login') && voter
              ? 'Verified'
              : item.id === 'admin' && admin
                ? 'Active'
                : null;
          return (
            <button
              key={item.id}
              role="menuitem"
              className={`nav-drawer-item ${page === item.id ? 'active' : ''}`}
              onClick={() => handleSelect(item.id)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <Icon size={16} />
                <span>{item.label}</span>
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {badgeText && (
                  <span className="badge badge-green" style={{ padding: '2px 7px', fontSize: '0.65rem' }}>
                    {badgeText}
                  </span>
                )}
                <ChevronRight size={14} opacity={0.65} />
              </span>
            </button>
          );
        })}
      </div>
    );

  if (isAndroid) {
    return (
      <header className="android-topbar" style={{ position: 'sticky', top: 0 }}>
        <button className="brand-btn" onClick={() => handleSelect('home')} style={{ gap: 10, minWidth: 0 }}>
          <img
            src="/assets/mmet-logo.jpg"
            alt="MMET Logo"
            className="brand-logo"
            style={{ width: 42, height: 36, borderRadius: 9 }}
          />
          <div style={{ minWidth: 0 }}>
            <div className="brand-title gold-gradient-text" style={{ fontSize: '0.84rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              RAYAGADA TALENTED AWARDS
            </div>
            <div style={{ fontSize: '0.58rem', color: 'var(--text-muted)', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
              Maa Majhighariani Trust
            </div>
          </div>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            className="icon-bell-btn"
            aria-label="Open announcements"
            onClick={() => {
              setBellOpen((v) => !v);
              setMenuOpen(false);
            }}
          >
            <Bell size={17} />
            {announcements.length > 0 && <span className="bell-badge">{announcements.length}</span>}
          </button>

          <button
            type="button"
            className="nav-hamburger-btn"
            style={{ width: 38, height: 38 }}
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            onClick={() => {
              setMenuOpen((v) => !v);
              setBellOpen(false);
            }}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {renderBellPopover()}
        {renderDrawer()}
      </header>
    );
  }

  return (
    <header className="win-navbar">
      <div className="container nav-inner" style={{ position: 'relative' }}>
        <button className="brand-btn" onClick={() => handleSelect('home')}>
          <img
            src="/assets/mmet-logo.jpg"
            alt="Maa Majhighariani Entertainment Trust Logo"
            className="brand-logo"
          />
          <span className="brand-divider" />
          <div>
            <div className="brand-title gold-gradient-text">RAYAGADA TALENTED AWARDS</div>
            <div className="brand-sub">MAA MAJHIGARIANI ENTERTAINMENT TRUST</div>
          </div>
        </button>

        <div className="nav-right">
          <nav className="nav-links" aria-label="Windows Desktop Navigation">
            {DESKTOP_LINKS.map((item) => {
              const targetPage = item.target || item.id;
              const isActive = item.id === 'contact' ? false : page === targetPage;
              const label =
                item.id === 'voter-login' && voter ? 'Profile' : item.label;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelect(targetPage)}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            className="btn btn-gold btn-sm"
            style={{ padding: '8px 16px', fontSize: '0.82rem', whiteSpace: 'nowrap', flexShrink: 0 }}
            onClick={() => handleSelect('register')}
          >
            Register Now <ArrowRight size={14} />
          </button>

          <button
            type="button"
            className="icon-bell-btn"
            aria-label="Open announcements"
            onClick={() => {
              setBellOpen((v) => !v);
              setMenuOpen(false);
            }}
          >
            <Bell size={16} />
            {announcements.length > 0 && <span className="bell-badge">{announcements.length}</span>}
          </button>

          <button
            type="button"
            className="nav-hamburger-btn"
            aria-label="Open full navigation menu"
            aria-expanded={menuOpen}
            onClick={() => {
              setMenuOpen((v) => !v);
              setBellOpen(false);
            }}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {renderBellPopover()}
        {renderDrawer()}
      </div>
    </header>
  );
}
