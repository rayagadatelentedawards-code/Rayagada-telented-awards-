import React, { useEffect, useMemo, useState } from 'react';
import {
  Image as ImageIcon,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Tag,
  Search,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../api.js';

export default function GalleryPage({ meta, uiMode = 'windows' }) {
  const seasons = [...(meta?.seasons || [])].sort((a, b) => b.season_number - a.season_number);
  const season3 = seasons.find((s) => s.season_number === 3);

  const [seasonFilter, setSeasonFilter] = useState(season3 ? String(season3.id) : 'all');
  const [tagFilter, setTagFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  // User image upload modal state
  const [showUpload, setShowUpload] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSeasonId, setUploadSeasonId] = useState(
    () => String(meta?.currentSeason?.id || season3?.id || seasons[0]?.id || '')
  );
  const [uploadTag, setUploadTag] = useState('Stage Performance');
  const [uploadBy, setUploadBy] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadMsg, setUploadMsg] = useState({ type: '', text: '' });

  const loadImages = () => {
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
  };

  useEffect(() => {
    loadImages();
  }, [seasonFilter]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setUploadFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : '');
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setUploadMsg({ type: '', text: '' });
    if (!uploadFile || !uploadTitle.trim()) {
      setUploadMsg({ type: 'error', text: 'Please select an image file and enter a photo title.' });
      return;
    }
    setUploadBusy(true);
    try {
      const fd = new FormData();
      fd.append('gallery_image', uploadFile);
      fd.append('title', uploadTitle.trim());
      fd.append('season_id', uploadSeasonId || '');
      fd.append('tag', uploadTag.trim() || 'Stage Performance');
      fd.append('uploaded_by', uploadBy.trim() || 'Community Visitor');
      fd.append('caption', uploadCaption.trim());

      const res = await apiRequest('/api/gallery/submit', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setUploadMsg({
        type: 'success',
        text: res.message || 'Uploaded! Your photo awaits Admin approval before appearing in the public gallery.',
      });
      setUploadTitle('');
      setUploadCaption('');
      setUploadBy('');
      setUploadFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    } catch (err) {
      setUploadMsg({ type: 'error', text: err.message });
    } finally {
      setUploadBusy(false);
    }
  };

  const availableTags = useMemo(() => {
    const set = new Set();
    for (const img of images) {
      if (img.tag) set.add(img.tag);
    }
    return Array.from(set);
  }, [images]);

  const visibleImages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return images.filter((img) => {
      if (tagFilter !== 'all' && img.tag !== tagFilter) return false;
      if (!q) return true;
      return (
        String(img.title || '').toLowerCase().includes(q) ||
        String(img.caption || '').toLowerCase().includes(q) ||
        String(img.tag || '').toLowerCase().includes(q) ||
        String(img.uploaded_by || '').toLowerCase().includes(q)
      );
    });
  }, [images, tagFilter, searchQuery]);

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
    <section className="section page-slice-enter">
      <div className="container">
        <div className="section-header">
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 8 }}>
              <ImageIcon size={12} /> Season-wise Event Memories
            </span>
            <h1 className="section-title">Awards Show Gallery</h1>
            <p className="section-sub">
              Memorable moments, cultural showcases, felicitation ceremonies, and community photo uploads (published after Admin approval).
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="badge badge-muted">{visibleImages.length} Photos</span>
            <button
              type="button"
              className="btn btn-gold btn-sm"
              onClick={() => {
                setShowUpload((v) => !v);
                setUploadMsg({ type: '', text: '' });
              }}
            >
              {showUpload ? <X size={15} /> : <Upload size={15} />}
              {showUpload ? 'Close Upload' : 'Upload Photo'}
            </button>
          </div>
        </div>

        {/* User Upload Panel (Moderated by Admin) */}
        {showUpload && (
          <div className="card" style={{ marginBottom: 22 }}>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.16rem' }}>Submit Photo to Gallery</h2>
            <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Share event photos from mobile or desktop. Submissions are reviewed by the MMET Admin before public display.
            </p>
            <form onSubmit={handleUploadSubmit} className="form-grid" style={{ gap: 12 }}>
              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">Photo Title *</label>
                  <input
                    className="input"
                    required
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="e.g., Folk Dance Finale Moment"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Season</label>
                  <select
                    className="select"
                    value={uploadSeasonId}
                    onChange={(e) => setUploadSeasonId(e.target.value)}
                  >
                    <option value="">General Highlight</option>
                    {seasons.map((s) => (
                      <option key={s.id} value={s.id}>
                        Season {s.season_number} ({s.title})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-field">
                  <label className="form-label">Category / Tag</label>
                  <input
                    className="input"
                    value={uploadTag}
                    onChange={(e) => setUploadTag(e.target.value)}
                    placeholder="Stage Performance / Winner / Backstage"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Your Name</label>
                  <input
                    className="input"
                    value={uploadBy}
                    onChange={(e) => setUploadBy(e.target.value)}
                    placeholder="Photographer or participant name"
                  />
                </div>
              </div>

              <div className="form-field">
                <label className="form-label">Select Image *</label>
                <input
                  type="file"
                  accept="image/*"
                  className="input"
                  required
                  onChange={handleFileChange}
                />
              </div>

              {previewUrl && (
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--gold-bright)', marginBottom: 6 }}>Preview:</div>
                  <img
                    src={previewUrl}
                    alt="Upload preview"
                    style={{ maxHeight: 210, borderRadius: 12, border: '1px solid var(--border)' }}
                  />
                </div>
              )}

              <div className="form-field">
                <label className="form-label">Caption (Optional)</label>
                <input
                  className="input"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="Short description of this photo"
                />
              </div>

              {uploadMsg.text && (
                <div className={`alert ${uploadMsg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
                  {uploadMsg.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                  <span>{uploadMsg.text}</span>
                </div>
              )}

              <button type="submit" className="btn btn-gold btn-sm" disabled={uploadBusy} style={{ alignSelf: 'flex-start' }}>
                <Upload size={15} /> {uploadBusy ? 'Uploading Photo...' : 'Submit Photo for Admin Approval'}
              </button>
            </form>
          </div>
        )}

        {/* Search Bar + Season Tabs */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <div className="tabs" style={{ marginBottom: 0 }}>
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

          <div style={{ position: 'relative', minWidth: uiMode === 'android' ? '100%' : 260 }}>
            <Search
              size={15}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search gallery photos..."
            />
          </div>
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
            {availableTags.map((tg) => (
              <button
                key={tg}
                className={`btn btn-sm ${tagFilter === tg ? 'btn-gold' : 'btn-outline'}`}
                onClick={() => setTagFilter(tg)}
              >
                {tg}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="card" style={{ color: 'var(--text-muted)' }}>Loading event gallery...</div>
        ) : !visibleImages.length ? (
          <div className="card" style={{ textAlign: 'center', padding: 38 }}>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              No approved gallery images match your search or season filter.
            </p>
          </div>
        ) : (
          <div className="gallery-grid">
            {visibleImages.map((img, idx) => (
              <div
                key={img.id}
                className="gallery-item"
                style={{ cursor: 'pointer' }}
                onClick={() => setLightboxIdx(idx)}
              >
                <img src={img.image_path} alt={img.title} loading="lazy" />
                <div className="gallery-meta">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className="badge badge-gold" style={{ fontSize: '0.66rem', padding: '2px 8px' }}>
                      {img.season_number ? `Season ${img.season_number}` : 'Event Highlight'}
                    </span>
                    <span className="badge badge-purple" style={{ fontSize: '0.64rem', padding: '2px 8px' }}>
                      {img.tag || 'Event'}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', marginBottom: 4 }}>{img.title}</div>
                  {img.caption && (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{img.caption}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {lightbox && (
          <div className="modal-backdrop" onClick={() => setLightboxIdx(null)}>
            <div className="modal-box" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 820 }}>
              <img
                src={lightbox.image_path}
                alt={lightbox.title}
                style={{
                  width: '100%',
                  maxHeight: '66vh',
                  objectFit: 'contain',
                  borderRadius: 12,
                  background: '#050811',
                }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 14, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                    <span className="badge badge-gold">{lightbox.tag || 'Season 3'}</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {lightboxIdx + 1} / {visibleImages.length}
                    </span>
                  </div>
                  <h3 style={{ margin: '4px 0' }}>{lightbox.title}</h3>
                  {lightbox.caption && <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>{lightbox.caption}</p>}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-outline btn-sm" onClick={goPrev} aria-label="Previous photo">
                    <ChevronLeft size={16} /> Prev
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={goNext} aria-label="Next photo">
                    Next <ChevronRight size={16} />
                  </button>
                  <button className="btn btn-gold btn-sm" onClick={() => setLightboxIdx(null)}>
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
