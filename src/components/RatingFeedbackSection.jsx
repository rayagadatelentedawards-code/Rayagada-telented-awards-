import { useState } from 'react';
import { Star, Send, MessageSquareQuote, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest, formatDateTime } from '../api';

export default function RatingFeedbackSection({ meta, onRefreshMeta, compact = false }) {
  const summary = meta?.ratings_summary || { average: 0, count: 0, items: [] };
  const [stars, setStars] = useState(5);
  const [hoverStars, setHoverStars] = useState(0);
  const [reviewerName, setReviewerName] = useState('');
  const [contact, setContact] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    if (!reviewerName.trim() || !contact.trim()) {
      setStatus({ type: 'error', text: 'Please enter your name and mobile number or email.' });
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/api/ratings', {
        method: 'POST',
        body: {
          reviewer_name: reviewerName.trim(),
          contact: contact.trim(),
          stars,
          comment: comment.trim(),
        },
      });
      setStatus({ type: 'success', text: res.message || 'Thank you for rating Rayagada Talented Awards!' });
      setReviewerName('');
      setContact('');
      setComment('');
      setStars(5);
      onRefreshMeta?.();
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="scroll-reveal">
      <div className={compact ? '' : 'grid-2'} style={{ display: compact ? 'flex' : undefined, flexDirection: compact ? 'column' : undefined, gap: 18 }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <div>
              <span className="badge badge-gold">
                <Star size={12} fill="currentColor" /> Audience Rating &amp; Feedback
              </span>
              <h3 style={{ margin: '8px 0 2px', fontSize: compact ? '1.12rem' : '1.3rem' }}>
                Rate Rayagada Talented Awards
              </h3>
            </div>
            <div className="card-soft" style={{ padding: '8px 14px', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, color: 'var(--gold-bright)', fontWeight: 800, fontSize: '1.18rem' }}>
                <Star size={16} fill="currentColor" />
                <span>{summary.count > 0 ? Number(summary.average).toFixed(1) : '—'}</span>
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                {summary.count} {summary.count === 1 ? 'Review' : 'Reviews'}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="form-grid" style={{ gap: 12 }}>
            <div>
              <div className="form-label" style={{ marginBottom: 6 }}>Select Star Rating *</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = (hoverStars || stars) >= n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setStars(n)}
                      onMouseEnter={() => setHoverStars(n)}
                      onMouseLeave={() => setHoverStars(0)}
                      aria-label={`Rate ${n} stars`}
                      style={{
                        background: active ? 'rgba(247, 210, 119, 0.2)' : 'rgba(255,255,255,0.06)',
                        border: `1px solid ${active ? 'rgba(247, 210, 119, 0.7)' : 'rgba(255,255,255,0.16)'}`,
                        borderRadius: 10,
                        padding: '8px 10px',
                        cursor: 'pointer',
                        color: active ? '#f7d277' : 'rgba(250,245,236,0.45)',
                        display: 'inline-flex',
                      }}
                    >
                      <Star size={18} fill={active ? 'currentColor' : 'none'} />
                    </button>
                  );
                })}
                <span style={{ fontSize: '0.84rem', color: 'var(--gold-bright)', fontWeight: 700, marginLeft: 4 }}>
                  {stars}/5 Stars
                </span>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label className="form-label">Your Name *</label>
                <input
                  className="input"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Full name"
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label">Mobile / Email *</label>
                <input
                  className="input"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="+91... or email"
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Feedback Message</label>
              <textarea
                className="textarea"
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience or suggestion for Rayagada Talented Awards..."
                style={{ minHeight: 74 }}
              />
            </div>

            {status.text && (
              <div className={`alert ${status.type === 'success' ? 'alert-success' : 'alert-error'}`}>
                {status.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>{status.text}</span>
              </div>
            )}

            <button type="submit" className="btn btn-gold btn-sm" disabled={busy} style={{ alignSelf: 'flex-start' }}>
              <Send size={14} /> {busy ? 'Submitting...' : 'Submit Rating & Feedback'}
            </button>
          </form>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <MessageSquareQuote size={18} color="var(--gold)" />
            <h3 style={{ margin: 0, fontSize: compact ? '1.08rem' : '1.22rem' }}>Community Reviews</h3>
          </div>
          {!summary.items?.length ? (
            <div className="card-soft" style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              No audience reviews submitted yet. Be the first visitor to rate Rayagada Talented Awards!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 330, overflowY: 'auto', paddingRight: 4 }}>
              {summary.items.map((item) => (
                <div key={item.id} className="card-soft" style={{ padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong style={{ fontSize: '0.9rem', color: 'var(--text)' }}>{item.reviewer_name}</strong>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#f7d277', fontSize: '0.78rem', fontWeight: 700 }}>
                      {Array.from({ length: Number(item.stars || 5) }).map((_, i) => (
                        <Star key={i} size={12} fill="currentColor" />
                      ))}
                    </span>
                  </div>
                  {item.comment && (
                    <p style={{ margin: '0 0 6px', fontSize: '0.83rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      {item.comment}
                    </p>
                  )}
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>{formatDateTime(item.created_at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
