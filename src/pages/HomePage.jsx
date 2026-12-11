import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  MapPin,
  Star,
  UserPlus,
  Vote,
  Trophy,
  CheckCircle2,
  Clock,
  ArrowRight,
  Armchair,
  Play,
  Users,
  Drama,
  Heart,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiRequest, formatDateOnly, formatDateTime } from '../api.js';
import RegistrationTimer from '../components/RegistrationTimer.jsx';

const CULTURAL_SLIDES = [
  {
    badge: 'Folk & Classical Heritage',
    title: 'REGIONAL DANCE & CULTURAL PERFORMANCES',
    body: 'Showcasing Sambalpuri folk, Odissi classical, and tribal rhythms across 42 talent categories.',
  },
  {
    badge: 'Tribal Art Preservation',
    title: 'HONORING KAPADAGUNDA & IDTAL TRADITIONS',
    body: 'Dedicated to discovering hidden folk artists and uplifting regional language, music, and heritage.',
  },
  {
    badge: 'Grand Stage Showcase',
    title: 'BIJU PATNAIK AUDITORIUM CELEBRATION',
    body: 'Bringing filmmakers, singers, dancers, YouTubers, and junior prodigies together every annual season.',
  },
];

export default function HomePage({ meta, onNavigate, onRefreshMeta }) {
  const { currentSeason, seasons = [], categories = [], stats = {}, founder } = meta || {};
  const [cultureIdx, setCultureIdx] = useState(0);
  const [gallerySlides, setGallerySlides] = useState([]);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiRequest('/api/gallery')
      .then((data) => {
        if (cancelled) return;
        const excluded = new Set(['/assets/about-ref.jpg', '/assets/mmet-logo.jpg']);
        const uploaded = (data.images || []).filter(
          (img) => img.image_path && !excluded.has(img.image_path)
        );
        setGallerySlides(uploaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const heroSlides = useMemo(() => {
    const base = [
      {
        id: 'hero-main',
        title: 'Rayagada Talented Awards — Season 3 Stage',
        tag: 'Grand Stage',
        season_number: currentSeason?.season_number || 3,
        image_path: '/assets/auditorium-hero.jpg',
      },
    ];
    return [...base, ...gallerySlides];
  }, [gallerySlides, currentSeason?.season_number]);

  useEffect(() => {
    if (heroPaused || heroSlides.length <= 1) return undefined;
    const id = setInterval(() => {
      setHeroSlideIdx((i) => (i + 1) % heroSlides.length);
    }, 3500);
    return () => clearInterval(id);
  }, [heroPaused, heroSlides.length]);

  useEffect(() => {
    const id = setInterval(() => {
      setCultureIdx((i) => (i + 1) % CULTURAL_SLIDES.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const groupedCategories = useMemo(() => {
    const groups = {};
    for (const c of categories) {
      if (!groups[c.group_name]) groups[c.group_name] = [];
      groups[c.group_name].push(c);
    }
    return Object.entries(groups);
  }, [categories]);

  const marqueeItems = useMemo(
    () => (categories.length ? [...categories, ...categories] : []),
    [categories]
  );

  const activeCulture = CULTURAL_SLIDES[cultureIdx];

  return (
    <div>
      {/* HERO & MAIN CINEMATIC DASHBOARD */}
      <section className="hero-cinema">
        <div className="container">
          <div className="hero-cinema-grid">
            {/* LEFT HERO COLUMN */}
            <div className="slice-reveal">
              <span className="badge badge-gold">
                <Star size={12} fill="currentColor" />
                MAA MAJHIGARIANI ENTERTAINMENT TRUST PRESENTS
              </span>

              <h1 className="hero-headline">
                <span className="hero-line-cream">RAYAGADA</span>
                <span className="hero-line-gold">
                  TALENTED
                  <svg width="46" height="52" viewBox="0 0 60 68" fill="none" aria-hidden="true">
                    <path
                      d="M12 60C28 48 38 30 40 12L46 18C42 38 30 53 12 60Z"
                      fill="url(#awardSwoop)"
                    />
                    <path
                      d="M42 2L45.5 11L55 12L47.5 18L49.5 27L42 22L34.5 27L36.5 18L29 12L38.5 11L42 2Z"
                      fill="#FFF1BA"
                    />
                    <defs>
                      <linearGradient id="awardSwoop" x1="12" y1="60" x2="46" y2="12" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#D99527" />
                        <stop offset="1" stopColor="#FDE293" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
                <span className="hero-line-cream">AWARDS</span>
              </h1>

              <p className="hero-lead">
                The premier annual awards platform honoring social media creators, filmmakers, singers,
                dancers, folk artists, technicians, and junior stars across{' '}
                <strong style={{ color: 'var(--gold-bright)' }}>{categories.length || 42} talent categories</strong>.
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <button className="btn btn-gold" onClick={() => onNavigate('register')}>
                  <Calendar size={17} />
                  <span>Register Now</span>
                  <ArrowRight size={16} />
                </button>
                <button className="btn btn-outline" onClick={() => onNavigate('gallery')}>
                  <Play size={16} />
                  <span>Watch Highlights</span>
                </button>
              </div>
            </div>

            {/* RIGHT HERO AUTO-SLIDING PHOTOGRAPH */}
            <div
              className="hero-photo-frame slice-reveal slice-delay-1"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
            >
              {(() => {
                const activeSlide = heroSlides[heroSlideIdx % heroSlides.length] || heroSlides[0];
                return (
                  <>
                    <img
                      key={activeSlide.image_path}
                      src={activeSlide.image_path}
                      alt={activeSlide.title}
                      className="hero-slide-img"
                      style={{
                        objectPosition:
                          activeSlide.image_path === '/assets/founder.jpg' ? '50% 96%' : 'center 25%',
                      }}
                    />
                    <div className="hero-slide-overlay">
                      <div style={{ minWidth: 0 }}>
                        <span className="badge badge-gold" style={{ fontSize: '0.65rem', padding: '3px 9px', marginBottom: 4 }}>
                          {activeSlide.season_number ? `Season ${activeSlide.season_number} · ` : ''}
                          {activeSlide.tag || 'Highlights'} · {(heroSlideIdx % heroSlides.length) + 1}/{heroSlides.length}
                        </span>
                        <div
                          style={{
                            fontSize: '0.86rem',
                            fontWeight: 600,
                            color: '#faf5ec',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: 340,
                          }}
                        >
                          {activeSlide.title}
                        </div>
                      </div>
                      {heroSlides.length > 1 && (
                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="hero-slide-nav-btn"
                            aria-label="Previous event photo"
                            onClick={() =>
                              setHeroSlideIdx((i) => (i - 1 + heroSlides.length) % heroSlides.length)
                            }
                          >
                            <ChevronLeft size={15} />
                          </button>
                          <button
                            type="button"
                            className="hero-slide-nav-btn"
                            aria-label="Next event photo"
                            onClick={() => setHeroSlideIdx((i) => (i + 1) % heroSlides.length)}
                          >
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* MIDDLE 2-COLUMN CARDS: SEASON INFO + CULTURAL PERFORMANCE */}
          <div className="landing-mid-grid">
            {/* 5. Season Information Card */}
            {currentSeason && (
              <div className="glass-card card-interactive slice-reveal slice-delay-1" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                    <span className="badge badge-purple">
                      Season {currentSeason.season_number} · {currentSeason.status}
                    </span>
                    <span className={`badge ${currentSeason.is_registration_open ? 'badge-green' : 'badge-crimson'}`}>
                      {currentSeason.is_registration_open ? 'Registration Open' : 'Registration Closed'}
                    </span>
                    <span className={`badge ${currentSeason.is_voting_open ? 'badge-green' : 'badge-crimson'}`}>
                      {currentSeason.is_voting_open ? 'Voting Live' : 'Voting Closed'}
                    </span>
                  </div>

                  <h2 style={{ fontSize: '1.35rem', marginBottom: 12, letterSpacing: '0.03em' }}>
                    {currentSeason.title.toUpperCase()}
                  </h2>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <Calendar size={16} color="var(--gold-bright)" />
                      <span>
                        Event Date: <strong style={{ color: 'var(--text)' }}>{formatDateOnly(currentSeason.event_date)}</strong>
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <MapPin size={16} color="var(--gold-bright)" />
                      <span>{currentSeason.venue}</span>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid rgba(216, 180, 254, 0.16)',
                    paddingTop: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    fontSize: '0.82rem',
                    color: 'var(--text-dim)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Clock size={14} color="var(--gold-bright)" />
                    Online Window: {formatDateTime(currentSeason.reg_start)} – {formatDateTime(currentSeason.reg_end)}
                  </span>
                  <span>
                    Entry Fee: <strong style={{ color: 'var(--gold-bright)', fontSize: '0.92rem' }}>₹{currentSeason.registration_fee}</strong>
                  </span>
                </div>
              </div>
            )}

            {/* 6. Cultural Performance Card */}
            <div className="glass-card card-interactive slice-reveal slice-delay-2" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
                  <div className="stat-icon-box" style={{ width: 40, height: 40 }}>
                    <Drama size={20} />
                  </div>
                  <button
                    type="button"
                    className="badge badge-purple"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onNavigate('gallery')}
                  >
                    <span>{activeCulture.badge}</span>
                    <ArrowRight size={12} />
                  </button>
                </div>

                <h2 style={{ fontSize: '1.16rem', marginBottom: 10, lineHeight: 1.3 }}>
                  {activeCulture.title}
                </h2>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  {activeCulture.body}
                </p>
              </div>

              <div className="culture-dots" aria-label="Cultural highlights carousel">
                {CULTURAL_SLIDES.map((s, idx) => (
                  <button
                    key={s.badge}
                    type="button"
                    className={`culture-dot ${idx === cultureIdx ? 'active' : ''}`}
                    onClick={() => setCultureIdx(idx)}
                    aria-label={`Show cultural highlight ${idx + 1}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* LOWER 2-COLUMN SECTION: REGISTRATION COUNTDOWN + 4 STATS CARDS */}
          <div className="landing-low-grid">
            <RegistrationTimer season={currentSeason} onWindowChange={onRefreshMeta} />

            <div className="grid-2" style={{ gap: 14 }}>
              <div className="stat-glass slice-reveal slice-delay-1">
                <div className="stat-icon-box">
                  <Trophy size={22} />
                </div>
                <div>
                  <div className="stat-value">{stats.total_categories || 42}</div>
                  <div className="stat-label">Award Categories</div>
                </div>
              </div>

              <div className="stat-glass slice-reveal slice-delay-2">
                <div className="stat-icon-box">
                  <Star size={22} fill="currentColor" />
                </div>
                <div>
                  <div className="stat-value">SEASON {currentSeason?.season_number || 3}</div>
                  <div className="stat-label">Current Edition</div>
                </div>
              </div>

              <div className="stat-glass slice-reveal slice-delay-3">
                <div className="stat-icon-box">
                  <Users size={22} />
                </div>
                <div>
                  <div className="stat-value">{stats.current_participants ?? 8}</div>
                  <div className="stat-label">Verified Nominees</div>
                </div>
              </div>

              <div className="stat-glass slice-reveal slice-delay-4">
                <div className="stat-icon-box">
                  <Vote size={22} />
                </div>
                <div>
                  <div className="stat-value">{stats.current_votes ?? 0}</div>
                  <div className="stat-label">Public Votes Cast</div>
                </div>
              </div>
            </div>
          </div>

          {/* 9. BOTTOM ACTION BUTTONS + SOCIAL MEDIA ICONS */}
          <div className="bottom-action-strip">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <button className="btn btn-gold" onClick={() => onNavigate('register')}>
                <UserPlus size={17} />
                Register Your Talent
              </button>
              <button className="btn btn-outline" onClick={() => onNavigate('seats')}>
                <Armchair size={17} />
                Book Auditorium Seats
              </button>
              <button className="btn btn-outline" onClick={() => onNavigate('vote')}>
                <Heart size={17} />
                Vote For Favorites
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }} aria-label="Social Media Links">
              <button type="button" className="social-circle" title="Facebook" onClick={() => onNavigate('about')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                </svg>
              </button>
              <button type="button" className="social-circle" title="YouTube" onClick={() => onNavigate('gallery')}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.6 28.6 0 0 0 1.96 12a28.6 28.6 0 0 0 .46 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.6 28.6 0 0 0 22.04 12a28.6 28.6 0 0 0-.46-4.81zM9.95 15.02V8.98L15.2 12l-5.25 3.02z" />
                </svg>
              </button>
              <button type="button" className="social-circle" title="Instagram" onClick={() => onNavigate('gallery')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="2" width="20" height="20" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>
              <button type="button" className="social-circle" title="X" onClick={() => onNavigate('about')}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2H21.5l-7.11 8.13L22.75 22h-6.54l-5.12-6.7L5.23 22H1.97l7.6-8.69L1.5 2h6.7l4.63 6.12L18.24 2zm-1.14 18h1.8L7.23 3.9H5.3L17.1 20z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SCROLLING CATEGORY TICKER */}
      {marqueeItems.length > 0 && (
        <div className="slice-marquee" aria-label="Talent categories marquee">
          <div className="slice-marquee-track">
            {marqueeItems.map((cat, idx) => (
              <span key={`${cat.id}-${idx}`} className="slice-marquee-item">
                <span className="slice-marquee-diamond" />
                <span>{cat.name}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* SEASON TIMELINE */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Annual Season Journey</h2>
              <p className="section-sub">
                Held every year season-wise. Explore completed editions and current awards program milestones.
              </p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('seasons')}>
              View Full Season Archive <ArrowRight size={15} />
            </button>
          </div>

          <div className="grid-3">
            {[...seasons]
              .sort((a, b) => a.season_number - b.season_number)
              .map((s) => (
                <div
                  key={s.id}
                  className="card card-interactive"
                  style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <span className="badge badge-gold">Season {s.season_number}</span>
                      {s.status === 'completed' ? (
                        <span className="badge badge-green">
                          <CheckCircle2 size={12} /> Completed
                        </span>
                      ) : (
                        <span className="badge badge-crimson">
                          <Clock size={12} /> {s.status}
                        </span>
                      )}
                    </div>
                    <h3 style={{ marginBottom: 6, fontSize: '1.1rem' }}>{s.title}</h3>
                    <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                      {s.subtitle || s.description}
                    </p>
                  </div>
                  <div style={{ borderTop: '1px solid rgba(216,180,254,0.16)', paddingTop: 12, fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                    <div>
                      <strong style={{ color: 'var(--gold-bright)' }}>Event Date:</strong> {formatDateOnly(s.event_date)}
                    </div>
                    <div>
                      <strong style={{ color: 'var(--gold-bright)' }}>Venue:</strong> {s.venue}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* ALL 42 TALENT CATEGORIES */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">All {categories.length} Talent Categories</h2>
              <p className="section-sub">
                Actors, singers, dancers, directors, folk artists, junior stars, YouTubers, and influencers compete in dedicated categories—each category awards its winner by highest public votes.
              </p>
            </div>
            <button className="btn btn-gold btn-sm" onClick={() => onNavigate('register')}>
              <UserPlus size={15} /> Register Now
            </button>
          </div>

          <div className="grid-3">
            {groupedCategories.map(([group, items]) => (
              <div key={group} className="card card-interactive">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--gold-bright)' }}>{group}</h3>
                  <span className="badge badge-muted">{items.length}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {items.map((cat) => (
                    <span
                      key={cat.id}
                      style={{
                        fontSize: '0.78rem',
                        padding: '4px 9px',
                        borderRadius: 999,
                        background: 'rgba(168, 85, 247, 0.14)',
                        border: '1px solid rgba(216, 180, 254, 0.18)',
                        color: 'var(--text)',
                      }}
                    >
                      {cat.name}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOUNDER & TRUST SPOTLIGHT */}
      <section className="section">
        <div className="container">
          <div className="card card-interactive grid-2" style={{ alignItems: 'center', gap: 28 }}>
            <div className="founder-photo-wrap">
              <img src="/assets/founder.jpg" alt={founder?.name || 'Santosh Kumar Bacha (Supreet)'} />
            </div>
            <div>
              <span className="badge badge-gold" style={{ marginBottom: 10 }}>
                <Award size={13} /> Managing Trustee / Founder
              </span>
              <h2 className="section-title" style={{ marginBottom: 6 }}>
                {founder?.name || 'Santosh Kumar Bacha (Supreet)'}
              </h2>
              <p style={{ color: 'var(--gold-bright)', fontWeight: 600, fontSize: '0.92rem', margin: '0 0 12px' }}>
                Present — Vice President of Zilla Kala Sanskruti Sangha Rayagada · Founder of Trust
              </p>
              <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
                Under the leadership of Maa Majhighariani Entertainment Trust, Rayagada Talented Awards promotes regional language, art, folk culture, and GIT-recognized tribal heritage (Kapadagunda &amp; Idtal) while empowering hidden and emerging artists every season.
              </p>
              <button className="btn btn-outline" onClick={() => onNavigate('about')}>
                Read About Us &amp; Contact Trust <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
