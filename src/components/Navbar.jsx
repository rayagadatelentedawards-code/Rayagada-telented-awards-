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
} from 'lucide-react';

const TOP_LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'seasons', label: 'Events' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'voter-login', label: 'Voter Login' },
  { id: 'contact', label: 'Contact', target: 'about' },
];

const ALL_MENU_ITEMS = [
  { id: 'home', label: 'Home', icon: Award },
  { id: 'seasons', label: 'Events & Seasons', icon: Calendar },
  { id: 'register', label: 'Register Talent', icon: UserPlus },
  { id: 'seats', label: 'Book Auditorium Seats', icon: Armchair },
  { id: 'voter-login', label: 'Voter Login (Phone OTP)', icon: UserCheck },
  { id: 'vote', label: 'Vote & Ballot', icon: Vote },
  { id: 'gallery', label: 'Gallery', icon: ImageIcon },
  { id: 'about', label: 'About & Contact', icon: Info },
  { id: 'admin', label: 'Admin Portal (Email OTP)', icon: ShieldCheck },
];

export default function Navbar({ page, onNavigate, voter, admin }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSelect = (id) => {
    onNavigate(id);
    setMenuOpen(false);
  };

  return (
    <header className="navbar">
      <div className="container nav-inner" style={{ position: 'relative' }}>
        <button className="brand-btn" onClick={() => handleSelect('home')}>
          <img
            src="/assets/mmet-logo.jpg"
            alt="Maa Majhighariani Entertainment Trust Logo"
            className="brand-logo"
          />
          <span className="brand-divider" />
          <div>
            <div className="brand-title">RAYAGADA TALENTED AWARDS</div>
            <div className="brand-sub">MAA MAJHIGARIANI ENTERTAINMENT TRUST</div>
          </div>
        </button>

        <div className="nav-right">
          <nav className="nav-links" aria-label="Primary navigation">
            {TOP_LINKS.map((item) => {
              const targetPage = item.target || item.id;
              const isActive =
                item.id === 'contact' ? false : page === targetPage;
              return (
                <button
                  key={item.id}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => handleSelect(targetPage)}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            className="nav-hamburger-btn"
            aria-label="Open full navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        {menuOpen && (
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
        )}
      </div>
    </header>
  );
}
