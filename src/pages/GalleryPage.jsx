import React, { useEffect, useMemo, useState } from 'react';
import { Image as ImageIcon, Calendar, ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function GalleryPage({ meta }) {
  const seasons = [...(meta?.seasons || [])].sort((a, b) => b.season_number - a.season_number);
  const season3 = seasons.find((s) => s.season_number === 3);

  const [seasonFilter, setSeasonFilter] = useState(season3 ? String(season3.id) : 'all');
  const [tagFilter, setTagFilter] = useState('all');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  useEffect(() => {
    setLoading(true);
    const url = seasonFilter === 'all' ? '/api/gallery' : `/api/gallery?season_id=${seasonFilter}`;
    apiRequest(url)
      .then((data) => {
        setImages(data.images || []);
        setTagFilter('all');
        setLightboxIdx(null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [seasonFilter]);

  const availableTags = useMemo(() => {
    const set = new Set();
    for (const img of images) {
      if (img.tag) set.add(img.tag);
    }
    return Array.from(set);
  }, [images]);

  const visibleImages = useMemo(() => {
    if (tagFilter === 'all') return images;
    return images.filter((img) => img.tag === tagFilter);
  }, [images, tagFilter]);

  const lightbox = lightboxIdx !== null ? visibleImages[lightboxIdx] : null;

  const goPrev = (e) => {
    e.stopPropagation();
    if (!visibleImages.length) return;
    setLightboxIdx((i) => (i - 1 + visibleImages.length) % visibleImages.length);
  };

  const goNext = (e) => {
    e.stopPropagation();
    if (!visibleImages.length) return;
    setLightboxIdx((i) => (i + 1) % visibleImages.length);
  };

  return (
    <section className="section">
      <div className="container">
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <ImageIcon size={12} /> Season-wise Event Memories
            </span>
            <h1 className="section-title">Awards Show Gallery</h1>
            <p className="section-sub">
              Memorable moments, cultural showcases, felicitation ceremonies, and stage highlights from Rayagada Talented Awards at Biju Patnaik Auditorium, Rayagada.
            </p>
          </div>
          <span className="badge badge-muted">{visibleImages.length} Photos</span>
        </div>

        {/* Season Filter Tabs */}
        <div className="tabs" style={{ marginBottom: 12 }}>
          <button
            className={`tab-btn ${seasonFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSeasonFilter('all')}
          >
            All Seasons
          </button>
          {seasons.map((s) => (
            <button
              key={s.id}
              className={`tab-btn ${String(seasonFilter) === String(s.id) ? 'active' : ''}`}
              onClick={() => setSeasonFilter(String(s.id))}
            >
              <Calendar size={14} /> Season {s.season_number}
            </button>
          ))}
        </div>

        {/* Tag Filter Chips */}
        {availableTags.length > 1 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 22 }}>
            <button
              className={`btn btn-sm ${tagFilter === 'all' ? 'btn-gold' : 'btn-outline'}`}
              onClick={() => setTagFilter('all')}
            >
              <Tag size={13} /> All Moments ({images.length})
            </button>
            {availableTags.map((t) => (
              <button
                key={t}
                className={`btn btn-sm ${tagFilter === t ? 'btn-gold' : 'btn-outline'}`}
                onClick={() => setTagFilter(t)}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="card">Loading gallery...</div>
        ) : visibleImages.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 36 }}>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              No gallery photos for this filter yet. Administrators can upload new event photos from the Admin Portal.
            </p>
          </div>
        ) : (
          <div className="grid-3">
            {visibleImages.map((item, idx) => (
              <div
                key={item.id}
                className={`card-soft card-interactive sliced-panel slice-reveal slice-delay-${(idx % 4) + 1}`}
                style={{ padding: 0, overflow: 'hidden', cursor: 'pointer' }}
                onClick={() => setLightboxIdx(idx)}
              >
                <div style={{ aspectRatio: '4 / 3', overflow: 'hidden', background: '#2b1630' }}>
                  <img
                    src={item.image_path}
                    alt={item.title}
                    loading="lazy"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: item.image_path === '/assets/founder.jpg' ? '50% 96%' : 'center 25%',
                      transition: 'transform 0.35s ease',
                    }}
                  />
                </div>
                <div style={{ padding: 16 }}>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                    {item.season_number && (
                      <span className="badge badge-gold" style={{ fontSize: '0.68rem' }}>
                        Season {item.season_number}
                      </span>
                    )}
                    <span className="badge badge-muted" style={{ fontSize: '0.68rem' }}>
                      {item.tag || 'Event'}
                    </span>
                  </div>
                  <h3 style={{ fontSize: '1rem', marginBottom: 4, color: 'var(--text)' }}>{item.title}</h3>
                  {item.caption && (
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>{item.caption}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {lightbox && (
          <div className="modal-backdrop" onClick={() => setLightboxIdx(null)}>
            <div className="modal-card" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="badge badge-gold">
                  {lightbox.season_number ? `Season ${lightbox.season_number}` : 'Gallery'} · {lightbox.tag} ·{' '}
                  {lightboxIdx + 1}/{visibleImages.length}
                </span>
                <button
                  onClick={() => setLightboxIdx(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.15rem' }}
                >
                  ✕
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <img
                  src={lightbox.image_path}
                  alt={lightbox.title}
                  style={{ width: '100%', maxHeight: '64vh', objectFit: 'contain', borderRadius: 10, background: '#241328' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14, marginTop: 14, flexWrap: 'wrap' }}>
                <div style={{ flex: 1 }}>
                  <h3 style={{ margin: '0 0 4px', color: 'var(--gold-bright)' }}>{lightbox.title}</h3>
                  {lightbox.caption && <p style={{ margin: 0, color: 'var(--text-muted)' }}>{lightbox.caption}</p>}
                </div>
                {visibleImages.length > 1 && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={goPrev}>
                      <ChevronLeft size={16} /> Prev
                    </button>
                    <button type="button" className="btn btn-gold btn-sm" onClick={goNext}>
                      Next <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
