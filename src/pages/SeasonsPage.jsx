import React, { useEffect, useState } from 'react';
import { Calendar, MapPin, Trophy, Search, Users, CheckCircle2, Clock } from 'lucide-react';
import { apiRequest, formatDateOnly, formatDateTime } from '../api.js';

export default function SeasonsPage({ meta, onNavigate }) {
  const seasons = [...(meta?.seasons || [])].sort((a, b) => b.season_number - a.season_number);
  const [selectedId, setSelectedId] = useState(meta?.currentSeason?.id || seasons[0]?.id || null);
  const [resultsData, setResultsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!selectedId && seasons[0]?.id) {
      setSelectedId(seasons[0].id);
    }
  }, [seasons, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoading(true);
    apiRequest(`/api/seasons/${selectedId}/results`)
      .then((data) => {
        if (!cancelled) setResultsData(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const activeSeason = resultsData?.season || seasons.find((s) => s.id === selectedId);
  const filteredResults = (resultsData?.results || []).filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.category_name.toLowerCase().includes(q) ||
      item.group_name.toLowerCase().includes(q) ||
      item.official_winner?.winner_name?.toLowerCase().includes(q) ||
      item.nominees.some((n) => n.full_name.toLowerCase().includes(q))
    );
  });

  return (
    <section className="section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">Seasons &amp; Event Schedule</h1>
            <p className="section-sub">
              Explore completed Seasons 1, 2 &amp; 3 archive details and event milestones, or view active category standings once a new season opens.
            </p>
          </div>
        </div>

        {/* Season Selector Tabs */}
        <div className="tabs">
          {seasons.map((s) => (
            <button
              key={s.id}
              className={`tab-btn ${selectedId === s.id ? 'active' : ''}`}
              onClick={() => setSelectedId(s.id)}
            >
              <Trophy size={15} />
              <span>Season {s.season_number}</span>
              <span className={`badge ${s.status === 'completed' ? 'badge-green' : 'badge-gold'}`} style={{ padding: '2px 7px', fontSize: '0.68rem' }}>
                {s.status}
              </span>
            </button>
          ))}
        </div>

        {/* Active Season Event Details Card */}
        {activeSeason && (
          <div className="card" style={{ marginBottom: 26 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
              <div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  <span className="badge badge-gold">Season {activeSeason.season_number}</span>
                {activeSeason.status === 'completed' && !activeSeason.results_published ? (
                  <span className="badge badge-green">
                    <CheckCircle2 size={12} /> Completed · Gallery Archived
                  </span>
                ) : activeSeason.status === 'completed' ? (
                  <span className="badge badge-green">
                    <CheckCircle2 size={12} /> Completed &amp; Results Published
                  </span>
                ) : (
                  <span className="badge badge-crimson">
                    <Clock size={12} /> {activeSeason.status.toUpperCase()}
                  </span>
                )}
                </div>
                <h2 style={{ marginBottom: 4, color: 'var(--text)' }}>{activeSeason.title}</h2>
                {activeSeason.subtitle && (
                  <p style={{ margin: 0, color: 'var(--gold)', fontWeight: 600 }}>{activeSeason.subtitle}</p>
                )}
              </div>

              {activeSeason.status !== 'completed' && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <button className="btn btn-gold btn-sm" onClick={() => onNavigate('register')}>
                    Register (₹{activeSeason.registration_fee})
                  </button>
                  <button className="btn btn-outline btn-sm" onClick={() => onNavigate('vote')}>
                    Vote Now
                  </button>
                </div>
              )}
            </div>

            <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>{activeSeason.description}</p>

            <div className="grid-4">
              <div className="card-soft">
                <div className="stat-label">Event Date</div>
                <div style={{ fontWeight: 700, marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={15} color="var(--gold)" />
                  {formatDateOnly(activeSeason.event_date)}
                </div>
              </div>
              <div className="card-soft">
                <div className="stat-label">Venue</div>
                <div style={{ fontWeight: 600, marginTop: 4, fontSize: '0.88rem', display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                  <MapPin size={15} color="var(--gold)" style={{ flexShrink: 0, marginTop: 2 }} />
                  {activeSeason.venue}
                </div>
              </div>
              <div className="card-soft">
                <div className="stat-label">Registration Window &amp; Fee</div>
                <div style={{ fontSize: '0.82rem', marginTop: 4, color: 'var(--text-muted)' }}>
                  <div>Fee: <strong style={{ color: 'var(--gold-bright)' }}>₹{activeSeason.registration_fee}</strong></div>
                  <div>{formatDateTime(activeSeason.reg_start)}</div>
                  <div>to {formatDateTime(activeSeason.reg_end)}</div>
                </div>
              </div>
              <div className="card-soft">
                <div className="stat-label">Public Voting Window</div>
                <div style={{ fontSize: '0.82rem', marginTop: 4, color: 'var(--text-muted)' }}>
                  <div>Status: <strong style={{ color: activeSeason.is_voting_open ? 'var(--success-text)' : 'var(--danger-text)' }}>{activeSeason.voting_window_state.toUpperCase()}</strong></div>
                  <div>{formatDateTime(activeSeason.vote_start)}</div>
                  <div>to {formatDateTime(activeSeason.vote_end)}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search & Results / Nominees */}
        <div className="section-header" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: '1.4rem' }}>
              {activeSeason?.results_published
                ? `Season ${activeSeason.season_number} Official Winners (42 Categories)`
                : `Season ${activeSeason?.season_number || ''} Category Standings`}
            </h2>
          </div>
          <div style={{ position: 'relative', minWidth: 260 }}>
            <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: 12, top: 13 }} />
            <input
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Search category or winner..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="card">Loading season categories...</div>
        ) : activeSeason?.status === 'completed' && filteredResults.every((r) => !r.official_winner && r.nominees.length === 0) ? (
          <div className="card" style={{ textAlign: 'center', padding: 36 }}>
            <Trophy size={36} color="var(--gold)" style={{ margin: '0 auto 12px' }} />
            <h3 style={{ marginBottom: 6 }}>Season {activeSeason.season_number} Completed — Gallery Archive</h3>
            <p style={{ color: 'var(--text-muted)', maxWidth: 540, margin: '0 auto 18px' }}>
              No nominee registrations, votes, or winner records are stored for Season {activeSeason.season_number} — only official event memories are archived in the Photo Gallery. All {resultsData?.results?.length || 42} talent categories will reopen when the organization launches a new season.
            </p>
            <button className="btn btn-gold btn-sm" onClick={() => onNavigate('gallery')}>
              View Ceremony Photo Gallery
            </button>
          </div>
        ) : (
          <div className="grid-3">
            {filteredResults.map((row) => (
              <div key={row.category_id} className="card-soft">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: '0.73rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                    {row.group_name}
                  </span>
                  <span className="badge badge-muted" style={{ fontSize: '0.7rem' }}>
                    <Users size={11} /> {row.nominees.length} nominees
                  </span>
                </div>
                <h3 style={{ fontSize: '1.02rem', color: 'var(--gold-bright)', marginBottom: 10 }}>
                  {row.category_name}
                </h3>

                {row.official_winner ? (
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 10,
                      background: 'var(--gold-dim)',
                      border: '1px solid rgba(212,175,55,0.4)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--gold-bright)', fontWeight: 700, textTransform: 'uppercase' }}>
                      <Trophy size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                      Official Winner
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.98rem', marginTop: 2 }}>
                      {row.official_winner.winner_name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Highest Votes: {row.official_winner.vote_count}
                    </div>
                  </div>
                ) : row.nominees.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {row.nominees.slice(0, 3).map((n, i) => (
                      <div
                        key={n.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.84rem',
                          padding: '6px 9px',
                          borderRadius: 8,
                          background: i === 0 ? 'rgba(147, 80, 115, 0.32)' : 'rgba(80, 45, 85, 0.35)',
                        }}
                      >
                        <span>
                          {i === 0 ? '★ ' : `${i + 1}. `}
                          {n.full_name}
                        </span>
                        <strong style={{ color: 'var(--gold-bright)' }}>{n.vote_count} votes</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                    Open for nominations in Season {activeSeason?.season_number}.
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
