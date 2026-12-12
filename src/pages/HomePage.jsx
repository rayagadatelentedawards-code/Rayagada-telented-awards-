import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Calendar,
  MapPin,
  Ticket,
  Users,
  Vote,
  ChevronLeft,
  ChevronRight,
  Music,
  Film,
  Sparkles,
  Tv,
  Armchair,
  UserPlus,
  Image as ImageIcon,
  Play,
  Megaphone,
  Phone,
  Mail,
  Trophy,
  Star,
} from 'lucide-react';
import RegistrationTimer from '../components/RegistrationTimer.jsx';
import RatingFeedbackSection from '../components/RatingFeedbackSection.jsx';
import { formatDateOnly, formatDateTime } from '../api.js';

const HERO_SLIDES = [
  {
    src: '/assets/season3/s3-18.jpg',
    caption: 'Classical Odissi Mudra & Rhythm',
    tag: 'Season 3 Highlight',
  },
  {
    src: '/assets/season3/s3-04.jpg',
    caption: 'Traditional Folk & Cultural Grace',
    tag: 'Cultural Heritage',
  },
  {
    src: '/assets/season3/s3-03.jpg',
    caption: 'Live Cultural Stage Showcase',
    tag: 'Stage Spotlight',
  },
  {
    src: '/assets/season3/s3-02.jpg',
    caption: 'Grand Awards Ceremony Moment',
    tag: 'MMET Awards',
  },
  {
    src: '/assets/auditorium-hero.jpg',
    caption: 'Grand Auditorium Stage & Lighting',
    tag: 'Rayagada Arena',
  },
];

const QUICK_CATEGORY_TILES = [
  { key: 'Dance', title: 'Dance', sub: 'Odissi, Folk & Choreography', icon: Sparkles },
  { key: 'Music', title: 'Music', sub: 'Singers, Rappers & Folk', icon: Music },
  { key: 'Film & Screen', title: 'Cinema & Talent', sub: 'Actors, Directors & Editors', icon: Film },
  { key: 'All', title: '42+ Categories', sub: 'Digital, Junior & Creative Arts', icon: Tv },
];

export default function HomePage({
  meta,
  uiMode = 'windows',
  onNavigate,
  onSelectSeason,
  onRefreshMeta,
}) {
  const seasons = meta?.seasons || [];
  const currentSeason = meta?.currentSeason || seasons[0] || null;
  const categories = meta?.categories || [];
  const featuredNominees = meta?.featured_nominees || [];
  const announcements = meta?.announcements || [];
  const stats = meta?.stats || {};
  const founder = meta?.founder || {};
  const contact = meta?.contact || {};
  const websiteContent = meta?.website_content || {};

  const [slideIdx, setSlideIdx] = useState(0);
  const [activeGroup, setActiveGroup] = useState('All');
  const [showAllCats, setShowAllCats] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx % HERO_SLIDES.length];
  const groups = ['All', ...Array.from(new Set(categories.map((c) => c.group_name)))];
  const filteredCats =
    activeGroup === 'All'
      ? categories
      : categories.filter((c) => c.group_name === activeGroup);
  const visibleCats = showAllCats ? filteredCats : filteredCats.slice(0, 12);

  const heroSubtitle =
    websiteContent.hero_subtitle ||
    'The premier annual awards platform honoring social media creators, filmmakers, singers, dancers, folk artists, technicians, and junior stars across 42 talent categories.';

  const goSeason = (seasonId) => {
    if (seasonId) onSelectSeason?.(seasonId);
    onNavigate('seasons');
  };

  if (uiMode === 'android') {
    return (
      <div className="page-slice-enter">
        {/* A/B. Android Full-Width Cultural Hero Banner */}
        <section className="section" style={{ paddingTop: 14, paddingBottom: 16 }}>
          <div className="container">
            <div className="android-hero-banner">
              <img
                src={currentSlide.src}
                alt={currentSlide.caption}
                className="android-hero-bg"
              />
              <div className="android-hero-scrim" />

              <div style={{ position: 'relative', zIndex: 2, padding: '20px 18px 18px' }}>
                <span className="badge badge-gold" style={{ fontSize: '0.62rem', marginBottom: 10 }}>
                  <Sparkles size={11} /> Maa Majhighariani Trust
                </span>

                <h1 className="font-display gold-gradient-text" style={{ fontSize: '1.78rem', lineHeight: 1.08, margin: '0 0 8px' }}>
                  RAYAGADA TALENTED AWARDS
                </h1>

                <p style={{ margin: '0 0 14px', fontSize: '0.82rem', color: 'rgba(250,245,236,0.9)', maxWidth: '88%', lineHeight: 1.45 }}>
                  {heroSubtitle}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={() => onNavigate('register')}
                  >
                    Register Now <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => onNavigate('gallery')}
                  >
                    <Play size={13} /> Watch Highlights
                  </button>
                </div>

                {/* Carousel indicator row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {HERO_SLIDES.map((s, idx) => (
                      <button
                        key={s.src}
                        type="button"
                        aria-label={`Slide ${idx + 1}`}
                        onClick={() => setSlideIdx(idx)}
                        style={{
                          width: idx === slideIdx ? 20 : 6,
                          height: 6,
                          borderRadius: 999,
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          background: idx === slideIdx ? 'var(--gold-bright)' : 'rgba(255,255,255,0.35)',
                          transition: 'width 0.25s ease',
                        }}
                      />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="nav-hamburger-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label="Previous highlight"
                      onClick={() => setSlideIdx((p) => (p - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      className="nav-hamburger-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label="Next highlight"
                      onClick={() => setSlideIdx((p) => (p + 1) % HERO_SLIDES.length)}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* C. Android Quick Access Cards */}
        <section className="section" style={{ paddingTop: 4, paddingBottom: 14 }}>
          <div className="container">
            <div className="android-quick-grid">
              {[
                { label: currentSeason ? `Season ${currentSeason.season_number}` : 'Season 4', icon: Trophy, page: 'seasons' },
                { label: 'Events', icon: Calendar, page: 'seats' },
                { label: 'Gallery', icon: ImageIcon, page: 'gallery' },
                { label: 'Vote', icon: Vote, page: 'vote' },
              ].map((q) => {
                const Icon = q.icon;
                return (
                  <button
                    key={q.label}
                    type="button"
                    className="android-quick-tile"
                    onClick={() => onNavigate(q.page)}
                  >
                    <span className="android-quick-icon">
                      <Icon size={18} />
                    </span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700 }}>{q.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* D & E. Season 4 Event Information + Animated Countdown */}
        {currentSeason && (
          <section className="section" style={{ paddingTop: 6, paddingBottom: 16 }}>
            <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  <span className="badge badge-purple" style={{ fontSize: '0.66rem' }}>
                    Season {currentSeason.season_number} · {currentSeason.status}
                  </span>
                  <span className={`badge ${currentSeason.is_registration_open ? 'badge-green' : 'badge-crimson'}`} style={{ fontSize: '0.66rem' }}>
                    {currentSeason.is_registration_open ? 'Registration Open' : 'Registration Closed'}
                  </span>
                </div>
                <h2 style={{ margin: '0 0 8px', fontSize: '1.16rem' }}>
                  {currentSeason.title}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Calendar size={14} color="var(--gold)" /> Event Date: <strong style={{ color: 'var(--text)' }}>{formatDateOnly(currentSeason.event_date)}</strong>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <MapPin size={14} color="var(--gold)" /> {currentSeason.venue}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Ticket size={14} color="var(--gold)" /> Entry Fee: <strong style={{ color: 'var(--gold-bright)' }}>₹{currentSeason.registration_fee}</strong>
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
                  <button type="button" className="btn btn-gold btn-sm" onClick={() => onNavigate('register')}>
                    <UserPlus size={14} /> Register
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('seats')}>
                    <Armchair size={14} /> Book Seats
                  </button>
                </div>
              </div>

              <RegistrationTimer season={currentSeason} compact onWindowChange={onRefreshMeta} />
            </div>
          </section>
        )}

        {/* F1. Award Categories Swipe & Explorer */}
        <section className="section scroll-reveal" style={{ paddingTop: 10, paddingBottom: 16 }}>
          <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 className="section-title" style={{ margin: 0, fontSize: '1.22rem' }}>Our Categories ({categories.length})</h2>
              <button type="button" className="btn btn-outline btn-sm" style={{ padding: '5px 12px', fontSize: '0.75rem' }} onClick={() => onNavigate('register')}>
                Apply <ArrowRight size={12} />
              </button>
            </div>

            <div className="android-quick-grid" style={{ marginBottom: 14 }}>
              {QUICK_CATEGORY_TILES.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    className="android-quick-tile"
                    onClick={() => {
                      const matched = groups.find((g) => g.toLowerCase().includes(t.key.toLowerCase()));
                      setActiveGroup(matched || 'All');
                      setShowAllCats(true);
                    }}
                  >
                    <span className="android-quick-icon"><Icon size={17} /></span>
                    <span style={{ fontSize: '0.73rem', fontWeight: 700 }}>{t.title}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setActiveGroup(g)}
                  className={`nav-item ${activeGroup === g ? 'active' : ''}`}
                  style={{ padding: '5px 11px', fontSize: '0.74rem', border: '1px solid rgba(247,210,119,0.22)' }}
                >
                  {g}
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {visibleCats.map((c) => (
                <div key={c.id} className="card-soft" style={{ padding: '10px 12px', fontSize: '0.79rem', fontWeight: 600 }}>
                  {c.name}
                </div>
              ))}
            </div>
            {filteredCats.length > visibleCats.length && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ width: '100%', marginTop: 10 }}
                onClick={() => setShowAllCats(true)}
              >
                Show All {filteredCats.length} Categories
              </button>
            )}
          </div>
        </section>

        {/* F2. Featured Nominees & Voting */}
        <section className="section scroll-reveal" style={{ paddingTop: 8, paddingBottom: 16 }}>
          <div className="container">
            <div className="card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="badge badge-gold" style={{ fontSize: '0.68rem' }}>
                  <Vote size={12} /> Nominees &amp; Voting
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {stats.current_votes ?? 0} Votes Cast
                </span>
              </div>
              {featuredNominees.length ? (
                <div className="h-scroll-row">
                  {featuredNominees.map((nom) => (
                    <div key={nom.id} className="card-soft" style={{ width: 170, padding: 12 }}>
                      <img
                        src={nom.passport_photo_path || '/assets/mmet-logo.jpg'}
                        alt={nom.full_name}
                        loading="lazy"
                        style={{ width: '100%', height: 112, objectFit: 'cover', borderRadius: 10, marginBottom: 8 }}
                      />
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{nom.full_name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--gold-bright)' }}>{nom.category_name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>{nom.vote_count} votes</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Verified nominees for Season {currentSeason?.season_number || 4} will appear here once registrations are approved by the MMET Jury &amp; Admin.
                </p>
              )}
              <button type="button" className="btn btn-gold btn-sm" style={{ width: '100%', marginTop: 10 }} onClick={() => onNavigate('vote')}>
                Open Public Voting Ballot <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </section>

        {/* F3. Gallery Horizontal Preview */}
        <section className="section scroll-reveal" style={{ paddingTop: 8, paddingBottom: 16 }}>
          <div className="container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 className="section-title" style={{ margin: 0, fontSize: '1.18rem' }}>Stage Memories</h2>
              <button type="button" className="btn btn-outline btn-sm" style={{ padding: '5px 11px', fontSize: '0.74rem' }} onClick={() => onNavigate('gallery')}>
                View All <ArrowRight size={12} />
              </button>
            </div>
            <div className="h-scroll-row">
              {HERO_SLIDES.map((s) => (
                <div
                  key={s.src}
                  className="card-soft"
                  style={{ width: 215, padding: 8, cursor: 'pointer' }}
                  onClick={() => onNavigate('gallery')}
                >
                  <img
                    src={s.src}
                    alt={s.caption}
                    loading="lazy"
                    style={{ width: '100%', height: 132, objectFit: 'cover', borderRadius: 10, marginBottom: 6 }}
                  />
                  <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>{s.caption}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* F4. Announcements */}
        {announcements.length > 0 && (
          <section className="section scroll-reveal" style={{ paddingTop: 8, paddingBottom: 14 }}>
            <div className="container">
              <h2 className="section-title" style={{ fontSize: '1.18rem', marginBottom: 10 }}>
                <Megaphone size={17} color="var(--gold)" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Latest Announcements
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {announcements.slice(0, 3).map((a) => (
                  <div key={a.id} className="card-soft" style={{ padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                      <strong style={{ color: 'var(--gold-bright)', fontSize: '0.88rem' }}>{a.title}</strong>
                      {a.tag && <span className="badge badge-purple" style={{ fontSize: '0.62rem' }}>{a.tag}</span>}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>{a.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* F5. Audience Ratings & Feedback */}
        <section className="section" style={{ paddingTop: 8, paddingBottom: 16 }}>
          <div className="container">
            <RatingFeedbackSection meta={meta} onRefreshMeta={onRefreshMeta} compact />
          </div>
        </section>

        {/* F6. Previous & Upcoming Seasons */}
        <section className="section scroll-reveal" style={{ paddingTop: 8, paddingBottom: 16 }}>
          <div className="container">
            <h2 className="section-title" style={{ fontSize: '1.18rem', marginBottom: 10 }}>Annual Season Journey</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...seasons]
                .sort((a, b) => a.season_number - b.season_number)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="season-plaque"
                    style={{ textAlign: 'left', padding: 16, cursor: 'pointer', width: '100%' }}
                    onClick={() => goSeason(s.id)}
                  >
                    <span className="season-year-watermark">{String(s.event_date || '').slice(0, 4) || `S${s.season_number}`}</span>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span className="badge badge-gold">Season {s.season_number}</span>
                      <span className={`badge ${s.status === 'completed' ? 'badge-green' : 'badge-crimson'}`}>
                        {s.status}
                      </span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', marginBottom: 4 }}>{s.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {formatDateOnly(s.event_date)} · {s.venue}
                    </div>
                  </button>
                ))}
            </div>
          </div>
        </section>

        {/* F7. Founder & Contact Information */}
        <section className="section scroll-reveal" style={{ paddingTop: 8, paddingBottom: 18 }}>
          <div className="container">
            <div className="card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 12 }}>
                <img
                  src={founder.photo || '/assets/founder.jpg'}
                  alt={founder.name}
                  loading="lazy"
                  style={{ width: 68, height: 68, objectFit: 'cover', borderRadius: 14, border: '2px solid var(--gold)' }}
                />
                <div>
                  <span className="badge badge-gold" style={{ fontSize: '0.62rem', marginBottom: 4 }}>Founder &amp; Trustee</span>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{founder.name}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--gold-bright)' }}>{founder.role_note}</div>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><Phone size={13} color="var(--gold)" /> {contact.phone}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><Mail size={13} color="var(--gold)" /> {contact.email}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><MapPin size={13} color="var(--gold)" /> {contact.address}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  /* =========================================================
     WINDOWS DESKTOP & ADAPTIVE TABLET VIEW
     ========================================================= */
  return (
    <div className="page-slice-enter">
      {/* 1. 3D Multi-Plane Theatrical Stage Hero */}
      <section className="section" style={{ paddingTop: 22, paddingBottom: 20 }}>
        <div className="container">
          <div className="win-hero-stage" style={{ display: 'block', padding: '44px 48px' }}>
            <div className="win-hero-media" style={{ opacity: 0.38 }}>
              <img src="/assets/auditorium-hero.jpg" alt="" />
            </div>
            <div className="win-hero-scrim" aria-hidden="true" />
            <div className="win-stage-arc" aria-hidden="true" />

            <div className="win-hero-split">
              <div>
                <div className="editorial-kicker">
                  01 · Maa Majhighariani Entertainment Trust
                </div>

                <h1
                  className="font-display"
                  style={{
                    fontSize: 'clamp(2.5rem, 4.3vw, 3.8rem)',
                    lineHeight: 1.03,
                    margin: '0 0 16px',
                    textShadow: '0 10px 34px rgba(0,0,0,0.65)',
                  }}
                >
                  <span style={{ color: '#fff8ec', display: 'block', fontSize: '0.74em', letterSpacing: '0.09em' }}>
                    RAYAGADA
                  </span>
                  <span className="gold-gradient-text" style={{ display: 'block' }}>
                    TALENTED
                    <br />
                    AWARDS
                  </span>
                </h1>

                <p style={{ margin: '0 0 26px', color: 'rgba(250,245,236,0.9)', fontSize: '1.01rem', maxWidth: 500, lineHeight: 1.66 }}>
                  {heroSubtitle}
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={() => onNavigate('register')}
                  >
                    Register Now <ArrowRight size={17} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => onNavigate('gallery')}
                  >
                    <Play size={16} /> Watch Highlights
                  </button>
                </div>
              </div>

              {/* Multi-plane interactive 3D Stage Card Stack */}
              <div className="hero-3d-deck">
                <div
                  className="hero-polaroid hero-polaroid-top"
                  onClick={() => setSlideIdx((slideIdx + 1) % HERO_SLIDES.length)}
                  title="Switch Highlight"
                >
                  <img src={HERO_SLIDES[(slideIdx + 1) % HERO_SLIDES.length].src} alt="Stage moment" />
                </div>

                <div className="hero-3d-card">
                  <img src={currentSlide.src} alt={currentSlide.caption} />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 'auto 0 0 0',
                      padding: '32px 18px 14px',
                      background: 'linear-gradient(180deg, transparent, rgba(12, 4, 22, 0.94))',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-end',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.68rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--gold-bright)', fontWeight: 700 }}>
                        {currentSlide.tag} · 0{slideIdx + 1}/0{HERO_SLIDES.length}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#fff' }}>{currentSlide.caption}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="nav-hamburger-btn"
                        style={{ width: 30, height: 30 }}
                        aria-label="Previous slide"
                        onClick={() => setSlideIdx((p) => (p - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <button
                        type="button"
                        className="nav-hamburger-btn"
                        style={{ width: 30, height: 30 }}
                        aria-label="Next slide"
                        onClick={() => setSlideIdx((p) => (p + 1) % HERO_SLIDES.length)}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  className="hero-polaroid hero-polaroid-back"
                  onClick={() => setSlideIdx((slideIdx + 2) % HERO_SLIDES.length)}
                  title="Switch Highlight"
                >
                  <img src={HERO_SLIDES[(slideIdx + 2) % HERO_SLIDES.length].src} alt="Stage memory" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Event Details Bar & Countdown Spotlight Split */}
      {currentSeason && (
        <section className="section" style={{ paddingTop: 2, paddingBottom: 22 }}>
          <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="win-event-strip">
              <div className="win-event-cell">
                <span className="android-quick-icon" style={{ width: 44, height: 44, flexShrink: 0 }}>
                  <Calendar size={20} />
                </span>
                <div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    Event Date
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '1.06rem', color: 'var(--text)' }}>
                    {formatDateOnly(currentSeason.event_date)}
                  </div>
                </div>
              </div>

              <div className="win-event-cell">
                <span className="android-quick-icon" style={{ width: 44, height: 44, flexShrink: 0 }}>
                  <MapPin size={20} />
                </span>
                <div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    Venue
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text)' }}>
                    {currentSeason.venue}
                  </div>
                </div>
              </div>

              <div className="win-event-cell">
                <span className="android-quick-icon" style={{ width: 44, height: 44, flexShrink: 0 }}>
                  <Trophy size={20} />
                </span>
                <div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    Season {currentSeason.season_number}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--gold-bright)' }}>
                    {currentSeason.status === 'completed' ? 'Completed Edition' : 'Grand Edition'} · ₹{currentSeason.registration_fee}
                  </div>
                </div>
              </div>
            </div>

            <div className="win-split-showcase">
              <RegistrationTimer season={currentSeason} variant="windows" onWindowChange={onRefreshMeta} />

              <div className="win-spotlight-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Sparkles size={17} color="var(--gold-bright)" />
                    <span className="font-display" style={{ fontSize: '1.16rem', fontWeight: 700, color: '#fff' }}>
                      Season {currentSeason.season_number} Registration
                    </span>
                  </div>
                  <span className={`badge ${currentSeason.is_registration_open ? 'badge-green' : 'badge-crimson'}`}>
                    {currentSeason.is_registration_open ? 'Open' : 'Closed'}
                  </span>
                </div>

                <div>
                  <p style={{ margin: '0 0 8px', color: 'var(--text-muted)', fontSize: '0.92rem', maxWidth: '88%' }}>
                    {websiteContent.season_banner_note || currentSeason.description}
                  </p>
                  <div style={{ fontSize: '0.82rem', color: 'rgba(250,245,236,0.78)' }}>
                    Online Window: <strong style={{ color: '#fff' }}>{formatDateTime(currentSeason.reg_start)} – {formatDateTime(currentSeason.reg_end)}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button type="button" className="btn btn-gold btn-sm" onClick={() => onNavigate('register')}>
                    <UserPlus size={15} /> Register Now <ArrowRight size={14} />
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('seats')}>
                    <Armchair size={15} /> Book Auditorium Seats
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('vote')}>
                    <Vote size={15} /> Vote Now
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. Statistics Tiles */}
      <section className="section scroll-reveal" style={{ paddingTop: 6, paddingBottom: 22 }}>
        <div className="container">
          <div className="grid-4">
            <div className="stat-tile card-interactive">
              <div className="stat-icon"><Award size={20} color="var(--gold-bright)" /></div>
              <div className="stat-value gold-gradient-text">{stats.total_categories ?? categories.length}</div>
              <div className="stat-label">Award Categories</div>
            </div>
            <div className="stat-tile card-interactive">
              <div className="stat-icon"><Star size={20} color="var(--gold-bright)" /></div>
              <div className="stat-value">Season {currentSeason?.season_number || 4}</div>
              <div className="stat-label">Current Edition</div>
            </div>
            <div className="stat-tile card-interactive">
              <div className="stat-icon"><Users size={20} color="var(--gold-bright)" /></div>
              <div className="stat-value">{stats.current_participants ?? 0}</div>
              <div className="stat-label">Verified Nominees</div>
            </div>
            <div className="stat-tile card-interactive">
              <div className="stat-icon"><Vote size={20} color="var(--gold-bright)" /></div>
              <div className="stat-value">{stats.current_votes ?? 0}</div>
              <div className="stat-label">Public Votes Cast</div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Our Categories Showcase + Full 42-Category Browser */}
      <section className="section scroll-reveal">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="editorial-kicker">02 · 42 Official Honors</div>
              <h2 className="section-title">Our Categories</h2>
              <p className="section-sub">
                From classical Odissi &amp; Sambalpuri folk to cinema, digital creators, technicians, and junior stars.
              </p>
            </div>
            <button type="button" className="btn btn-gold btn-sm" onClick={() => onNavigate('register')}>
              Choose Category &amp; Apply <ArrowRight size={14} />
            </button>
          </div>

          <div className="grid-4" style={{ marginBottom: 20 }}>
            {QUICK_CATEGORY_TILES.map((t) => {
              const Icon = t.icon;
              return (
                <div
                  key={t.key}
                  className="win-cat-card"
                  onClick={() => {
                    const matched = groups.find((g) => g.toLowerCase().includes(t.key.toLowerCase()));
                    setActiveGroup(matched || 'All');
                    setShowAllCats(true);
                  }}
                >
                  <span className="android-quick-icon" style={{ width: 50, height: 50, borderRadius: 14, flexShrink: 0 }}>
                    <Icon size={23} />
                  </span>
                  <div>
                    <h3 style={{ margin: '0 0 2px', fontSize: '1.05rem' }}>{t.title}</h3>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {groups.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setActiveGroup(g)}
                    className={`nav-item ${activeGroup === g ? 'active' : ''}`}
                    style={{ border: '1px solid rgba(247,210,119,0.22)', padding: '6px 14px', fontSize: '0.8rem' }}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Showing {visibleCats.length} of {filteredCats.length} categories
              </span>
            </div>

            <div className="grid-3" style={{ gap: 10 }}>
              {visibleCats.map((cat) => (
                <div key={cat.id} className="card-soft" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{cat.name}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--gold-bright)' }}>{cat.group_name}</span>
                </div>
              ))}
            </div>

            {filteredCats.length > 12 && (
              <div style={{ marginTop: 14, textAlign: 'center' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowAllCats((v) => !v)}
                >
                  {showAllCats ? 'Show Compact View' : `View All ${filteredCats.length} Talent Categories`}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. Featured Nominees & Voting Highlights */}
      <section className="section scroll-reveal">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="editorial-kicker">03 · Verified Public Ballot</div>
              <h2 className="section-title">Featured Nominees &amp; Voting Highlights</h2>
              <p className="section-sub">
                One phone-verified vote per category determines the winner based on highest public votes.
              </p>
            </div>
            <button type="button" className="btn btn-gold btn-sm" onClick={() => onNavigate('vote')}>
              <Vote size={15} /> Go to Voting Ballot
            </button>
          </div>

          {featuredNominees.length ? (
            <div className="grid-4">
              {featuredNominees.map((nom) => (
                <div key={nom.id} className="card card-interactive" style={{ padding: 16 }}>
                  <img
                    src={nom.passport_photo_path || '/assets/mmet-logo.jpg'}
                    alt={nom.full_name}
                    loading="lazy"
                    style={{ width: '100%', height: 170, objectFit: 'cover', borderRadius: 12, marginBottom: 12 }}
                  />
                  <span className="badge badge-gold" style={{ fontSize: '0.66rem', marginBottom: 6 }}>
                    {nom.registration_code}
                  </span>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1.02rem' }}>{nom.full_name}</h3>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>{nom.category_name}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: 'var(--gold-bright)' }}>{nom.vote_count} Votes</strong>
                    <button type="button" className="btn btn-outline btn-sm" style={{ padding: '5px 12px' }} onClick={() => onNavigate('vote')}>
                      Vote
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <h3 style={{ margin: '0 0 6px' }}>Season {currentSeason?.season_number || 4} Verified Nominee Roster</h3>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  No verified nominees are listed yet for this season. Artists who complete online registration and Admin payment verification appear here automatically.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-gold btn-sm" onClick={() => onNavigate('register')}>
                  Register Now
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('voter-login')}>
                  Voter OTP Login
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 6. Gallery Preview */}
      <section className="section scroll-reveal">
        <div className="container">
          <div className="section-header">
            <div>
              <div className="editorial-kicker">04 · Captured On Stage</div>
              <h2 className="section-title">Awards Gallery Preview</h2>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('gallery')}>
              Open Full Gallery &amp; Upload Photos <ArrowRight size={14} />
            </button>
          </div>
          <div className="grid-4">
            {HERO_SLIDES.slice(0, 4).map((s) => (
              <div
                key={s.src}
                className="card card-interactive"
                style={{ padding: 10, cursor: 'pointer' }}
                onClick={() => onNavigate('gallery')}
              >
                <img
                  src={s.src}
                  alt={s.caption}
                  loading="lazy"
                  style={{ width: '100%', height: 180, objectFit: 'cover', borderRadius: 12, marginBottom: 10 }}
                />
                <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>{s.caption}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--gold-bright)' }}>{s.tag}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Announcements & Rating Feedback */}
      <section className="section">
        <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          {announcements.length > 0 && (
            <div className="card scroll-reveal">
              <h3 style={{ margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Megaphone size={18} color="var(--gold)" /> Official Trust Announcements
              </h3>
              <div className="grid-3">
                {announcements.slice(0, 3).map((a) => (
                  <div key={a.id} className="card-soft">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, marginBottom: 6 }}>
                      <strong style={{ color: 'var(--gold-bright)', fontSize: '0.92rem' }}>{a.title}</strong>
                      {a.tag && <span className="badge badge-purple" style={{ fontSize: '0.62rem' }}>{a.tag}</span>}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>{a.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <RatingFeedbackSection meta={meta} onRefreshMeta={onRefreshMeta} />
        </div>
      </section>

      {/* 8. Annual Season Journey */}
      <section className="section scroll-reveal">
        <div className="container">
          <div className="section-header">
            <div>
              <h2 className="section-title">Annual Season Journey</h2>
              <p className="section-sub">Held every year season-wise — explore completed editions and Season 4.</p>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('seasons')}>
              View Season Archive <ArrowRight size={14} />
            </button>
          </div>
          <div className="grid-4">
            {[...seasons]
              .sort((a, b) => a.season_number - b.season_number)
              .map((s) => (
                <div
                  key={s.id}
                  className="season-plaque"
                  style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}
                  onClick={() => goSeason(s.id)}
                >
                  <span className="season-year-watermark">{String(s.event_date || '').slice(0, 4) || `S${s.season_number}`}</span>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                      <span className="badge badge-gold">Season {s.season_number}</span>
                      <span className={`badge ${s.status === 'completed' ? 'badge-green' : 'badge-crimson'}`}>
                        {s.status}
                      </span>
                    </div>
                    <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>{s.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>{s.description}</p>
                  </div>
                  <div style={{ fontSize: '0.79rem', color: 'var(--gold-bright)', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 10 }}>
                    <div>Date: {formatDateOnly(s.event_date)}</div>
                    <div style={{ color: 'var(--text-muted)' }}>{s.venue}</div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* 9. Founder Spotlight */}
      <section className="section scroll-reveal">
        <div className="container">
          <div className="card win-founder-split">
            <img
              src={founder.photo || '/assets/founder.jpg'}
              alt={founder.name}
              loading="lazy"
              style={{ width: '100%', height: 250, objectFit: 'cover', borderRadius: 16, border: '2px solid var(--gold)' }}
            />
            <div>
              <div className="editorial-kicker">05 · Trust Leadership</div>
              <h2 style={{ margin: '0 0 6px' }}>{founder.name}</h2>
              <p style={{ margin: '0 0 12px', color: 'var(--gold-bright)', fontWeight: 600 }}>
                {founder.title} · {founder.role_note}
              </p>
              <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
                Maa Majhighariani Entertainment Trust empowers Odia cinema, music, folk artists, content creators, and young prodigies through a transparent annual awards platform in Rayagada, Odisha.
              </p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('about')}>
                About MMET &amp; Contact Trust <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
