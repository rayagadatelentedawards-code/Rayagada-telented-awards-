import React, { useEffect, useState } from 'react';
import { MonitorPlay, Upload, Save, Trash2, Sparkles } from 'lucide-react';
import { apiRequest } from '../api.js';

const PRESET_OPTIONS = [
  { id: 'awards', label: 'Rayagada Talented Awards', deco: 'royal_gold', light: 'awards_night' },
  { id: 'dance', label: 'Dance Competition', deco: 'neon_purple', light: 'concert' },
  { id: 'singing', label: 'Singing Competition', deco: 'neon_purple', light: 'concert' },
  { id: 'cultural', label: 'Cultural Celebration', deco: 'tribal_heritage', light: 'warm_hall' },
  { id: 'college', label: 'College Function', deco: 'crimson_classic', light: 'warm_hall' },
  { id: 'ceremony', label: 'Award Ceremony', deco: 'royal_gold', light: 'awards_night' },
  { id: 'public', label: 'Public Programme', deco: 'crimson_classic', light: 'daylight' },
];

export default function AdminAuditoriumStageTab({ stageConfig, onSaved, onNotice }) {
  const [form, setForm] = useState({
    event_preset: 'awards',
    event_title: 'RAYAGADA TALENTED AWARDS — SEASON 4',
    event_subtitle: 'Maa Majhighariani Entertainment Trust · Biju Patnaik Auditorium, Rayagada',
    event_date_label: '1 January 2027',
    decoration_theme: 'royal_gold',
    lighting_mood: 'awards_night',
    led_poster_url: '',
  });
  const [posterFile, setPosterFile] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (stageConfig) {
      setForm((prev) => ({ ...prev, ...stageConfig }));
    }
  }, [stageConfig]);

  const handlePresetChange = (presetId) => {
    const found = PRESET_OPTIONS.find((p) => p.id === presetId);
    setForm((prev) => ({
      ...prev,
      event_preset: presetId,
      decoration_theme: found?.deco || prev.decoration_theme,
      lighting_mood: found?.light || prev.lighting_mood,
    }));
  };

  const handleSubmit = async (e, clearPoster = false) => {
    if (e) e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('event_preset', form.event_preset);
      fd.append('event_title', form.event_title);
      fd.append('event_subtitle', form.event_subtitle);
      fd.append('event_date_label', form.event_date_label);
      fd.append('decoration_theme', form.decoration_theme);
      fd.append('lighting_mood', form.lighting_mood);
      if (clearPoster) fd.append('clear_poster', 'true');
      if (posterFile && !clearPoster) fd.append('stage_poster', posterFile);

      const res = await apiRequest('/api/admin/auditorium-stage', {
        method: 'POST',
        auth: 'admin',
        body: fd,
        isFormData: true,
      });
      setPosterFile(null);
      if (res?.stage_config) setForm((prev) => ({ ...prev, ...res.stage_config }));
      onSaved?.(res?.stage_config);
      onNotice?.({ type: 'success', text: res?.message || '3D Stage & Event customization updated!' });
    } catch (err) {
      onNotice?.({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => handleSubmit(e, false)} className="card" style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div>
          <span className="badge badge-gold" style={{ marginBottom: 6 }}>
            <Sparkles size={12} /> 3D Stage &amp; Event Setup
          </span>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MonitorPlay size={18} color="var(--gold)" /> Customize Stage LED Screen, Decor &amp; Lighting
          </h3>
        </div>
      </div>

      <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
        Switch event presets, upload an event poster directly onto the 3D Biju Patnaik Auditorium stage LED screen, and adjust lighting/decorations without modifying the hall geometry.
      </p>

      <div className="form-grid">
        <div className="form-field">
          <label className="form-label">Event Type Preset</label>
          <select
            className="select"
            value={form.event_preset}
            onChange={(e) => handlePresetChange(e.target.value)}
          >
            {PRESET_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label className="form-label">Event Date Display</label>
          <input
            className="input"
            value={form.event_date_label || ''}
            onChange={(e) => setForm({ ...form, event_date_label: e.target.value })}
            placeholder="e.g. 1 January 2027"
          />
        </div>

        <div className="form-field full">
          <label className="form-label">Stage Event Heading (Displayed on LED Screen)</label>
          <input
            className="input"
            value={form.event_title || ''}
            onChange={(e) => setForm({ ...form, event_title: e.target.value })}
            placeholder="RAYAGADA TALENTED AWARDS — SEASON 4"
          />
        </div>

        <div className="form-field full">
          <label className="form-label">Stage Subtitle / Organizer Line</label>
          <input
            className="input"
            value={form.event_subtitle || ''}
            onChange={(e) => setForm({ ...form, event_subtitle: e.target.value })}
          />
        </div>

        <div className="form-field">
          <label className="form-label">Stage Decoration Theme</label>
          <select
            className="select"
            value={form.decoration_theme}
            onChange={(e) => setForm({ ...form, decoration_theme: e.target.value })}
          >
            <option value="royal_gold">Royal Gold &amp; Marigold</option>
            <option value="neon_purple">Concert Purple &amp; Gold</option>
            <option value="crimson_classic">Classic Auditorium Red</option>
            <option value="tribal_heritage">Odisha Cultural Heritage</option>
          </select>
        </div>

        <div className="form-field">
          <label className="form-label">Auditorium Lighting Mood</label>
          <select
            className="select"
            value={form.lighting_mood}
            onChange={(e) => setForm({ ...form, lighting_mood: e.target.value })}
          >
            <option value="awards_night">Awards Night Spotlight</option>
            <option value="concert">Concert Dynamic Stage</option>
            <option value="warm_hall">Warm Ceremony &amp; Cultural</option>
            <option value="daylight">Bright Public Hall</option>
          </select>
        </div>

        <div className="form-field full">
          <label className="form-label">
            <Upload size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Upload LED Stage Poster Image (Optional — Replaces Auto LED Banner)
          </label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="file"
              accept="image/*"
              className="input"
              style={{ flex: 1, minWidth: 200 }}
              onChange={(e) => setPosterFile(e.target.files?.[0] || null)}
            />
            {form.led_poster_url && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={busy}
                onClick={() => handleSubmit(null, true)}
              >
                <Trash2 size={14} /> Use Dynamic Text Banner Instead
              </button>
            )}
          </div>
          {form.led_poster_url && (
            <div style={{ marginTop: 8 }}>
              <img
                src={form.led_poster_url}
                alt="Stage LED Backdrop"
                style={{ maxHeight: 110, borderRadius: 10, border: '1px solid var(--border)' }}
              />
            </div>
          )}
        </div>
      </div>

      <button type="submit" className="btn btn-gold" style={{ marginTop: 14 }} disabled={busy}>
        <Save size={16} /> {busy ? 'Updating 3D Auditorium Stage...' : 'Save 3D Stage & Event Setup'}
      </button>
    </form>
  );
}
