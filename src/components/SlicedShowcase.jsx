import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';

export default function SlicedShowcase({ currentSeason, stats, founder }) {
  const slides = [
    {
      badge: `Season ${currentSeason?.season_number || 3} · Biju Patnaik Auditorium`,
      title: 'Rayagada Talented Awards — Season 3',
      subtitle: 'Celebrating December 6, 2026 grand edition organized by Maa Majhighariani Entertainment Trust.',
      image: '/assets/season3/s3-19.jpg',
      objectPosition: 'center 35%',
      fit: 'cover',
    },
    {
      badge: 'Folk & Classical Heritage',
      title: 'Regional Dance & Cultural Performances',
      subtitle: 'Showcasing Sambalpuri folk, Odissi classical, and tribal rhythms across 42 talent categories.',
      image: '/assets/season3/s3-15.jpg',
      objectPosition: 'center 25%',
      fit: 'cover',
    },
    {
      badge: 'Managing Trustee & Founder',
      title: founder?.name || 'Santosh Kumar Bacha (Supreet)',
      subtitle: 'Vice President of Zilla Kala Sanskruti Sangha Rayagada · Honoring artists & dignitaries.',
      image: '/assets/season3/s3-07.jpg',
      objectPosition: 'center 20%',
      fit: 'cover',
    },
    {
      badge: `${stats?.total_categories || 42} Talent Categories`,
      title: 'Maa Majhighariani Entertainment Trust',
      subtitle: 'Online registration & phone-verified public voting determine every category winner by highest votes.',
      image: '/assets/mmet-logo.jpg',
      objectPosition: 'center center',
      fit: 'contain',
    },
  ];

  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 4800);
    return () => clearInterval(timer);
  }, [slides.length]);

  const active = slides[index];
  const prevSlide = () => setIndex((i) => (i - 1 + slides.length) % slides.length);
  const nextSlide = () => setIndex((i) => (i + 1) % slides.length);

  return (
    <div>
      <div className="sliced-stage">
        {/* 4-column animated sliced image transition */}
        <div key={index} className="sliced-visual">
          {[0, 1, 2, 3].map((col) => (
            <div key={col} className="slice-col">
              <img
                src={active.image}
                alt={active.title}
                className="slice-col-img"
                style={{
                  left: `-${col * 100}%`,
                  objectFit: active.fit,
                  objectPosition: active.objectPosition,
                  background: '#2b1630',
                }}
              />
            </div>
          ))}
        </div>

        <div className="sliced-caption-bar">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <span className="badge badge-gold">
              <Sparkles size={11} /> {active.badge}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ padding: '4px 7px' }}
                onClick={prevSlide}
                aria-label="Previous slide"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ padding: '4px 7px' }}
                onClick={nextSlide}
                aria-label="Next slide"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <h3 style={{ margin: '0 0 4px', fontSize: '1.08rem', color: 'var(--text)' }}>{active.title}</h3>
          <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            {active.subtitle}
          </p>

          <div className="slice-dots">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`slice-dot ${i === index ? 'active' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`Slide ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Live Quick Stats */}
      <div className="grid-2" style={{ gap: 12, marginTop: 14 }}>
        <div className="stat-tile slice-reveal slice-delay-1">
          <div className="stat-value">{stats?.total_categories || 42}</div>
          <div className="stat-label">Award Categories</div>
        </div>
        <div className="stat-tile slice-reveal slice-delay-2">
          <div className="stat-value">Season {currentSeason?.season_number || 3}</div>
          <div className="stat-label">Current Edition</div>
        </div>
        <div className="stat-tile slice-reveal slice-delay-3">
          <div className="stat-value">{stats?.current_participants || 0}</div>
          <div className="stat-label">Verified Nominees</div>
        </div>
        <div className="stat-tile slice-reveal slice-delay-4">
          <div className="stat-value">{stats?.current_votes || 0}</div>
          <div className="stat-label">Public Votes Cast</div>
        </div>
      </div>
    </div>
  );
}
