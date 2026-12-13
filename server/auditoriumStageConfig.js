export const EVENT_PRESETS = [
  { id: 'awards', label: 'Rayagada Talented Awards', defaultDeco: 'royal_gold', defaultLight: 'awards_night' },
  { id: 'dance', label: 'Dance Competition', defaultDeco: 'neon_purple', defaultLight: 'concert' },
  { id: 'singing', label: 'Singing Competition', defaultDeco: 'neon_purple', defaultLight: 'concert' },
  { id: 'cultural', label: 'Cultural Celebration', defaultDeco: 'tribal_heritage', defaultLight: 'warm_hall' },
  { id: 'college', label: 'College Function', defaultDeco: 'crimson_classic', defaultLight: 'warm_hall' },
  { id: 'ceremony', label: 'Award Ceremony', defaultDeco: 'royal_gold', defaultLight: 'awards_night' },
  { id: 'public', label: 'Public Programme', defaultDeco: 'crimson_classic', defaultLight: 'daylight' },
];

export const DECORATION_THEMES = [
  { id: 'royal_gold', label: 'Royal Gold & Marigold', accent: '#f7d277', carpet: '#8f1323' },
  { id: 'neon_purple', label: 'Concert Purple & Gold', accent: '#a855f7', carpet: '#7b1122' },
  { id: 'crimson_classic', label: 'Classic Auditorium Red', accent: '#ef4444', carpet: '#991b1b' },
  { id: 'tribal_heritage', label: 'Odisha Cultural Heritage', accent: '#f59e0b', carpet: '#881337' },
];

export const LIGHTING_MOODS = [
  { id: 'awards_night', label: 'Awards Night Spotlight' },
  { id: 'concert', label: 'Concert Dynamic Stage' },
  { id: 'warm_hall', label: 'Warm Ceremony & Cultural' },
  { id: 'daylight', label: 'Bright Public Hall' },
];

export const DEFAULT_STAGE_CONFIG = {
  event_preset: 'awards',
  event_title: 'RAYAGADA TALENTED AWARDS — SEASON 4',
  event_subtitle: 'Maa Majhighariani Entertainment Trust · Biju Patnaik Auditorium, Rayagada',
  event_date_label: '1 January 2027',
  led_poster_url: '',
  decoration_theme: 'royal_gold',
  lighting_mood: 'awards_night',
  unavailable_by_season: {},
};

export function normalizeStageConfig(raw = {}) {
  const validPreset = EVENT_PRESETS.some((p) => p.id === raw.event_preset) ? raw.event_preset : DEFAULT_STAGE_CONFIG.event_preset;
  const validDeco = DECORATION_THEMES.some((d) => d.id === raw.decoration_theme) ? raw.decoration_theme : DEFAULT_STAGE_CONFIG.decoration_theme;
  const validLight = LIGHTING_MOODS.some((l) => l.id === raw.lighting_mood) ? raw.lighting_mood : DEFAULT_STAGE_CONFIG.lighting_mood;
  const unavailable_by_season = {};
  if (raw.unavailable_by_season && typeof raw.unavailable_by_season === 'object') {
    for (const [sid, list] of Object.entries(raw.unavailable_by_season)) {
      if (Array.isArray(list)) {
        unavailable_by_season[String(sid)] = [...new Set(list.map((c) => String(c || '').trim()).filter(Boolean))];
      }
    }
  }
  return {
    event_preset: validPreset,
    event_title: String(raw.event_title ?? DEFAULT_STAGE_CONFIG.event_title).trim().slice(0, 120) || DEFAULT_STAGE_CONFIG.event_title,
    event_subtitle: String(raw.event_subtitle ?? DEFAULT_STAGE_CONFIG.event_subtitle).trim().slice(0, 160),
    event_date_label: String(raw.event_date_label ?? DEFAULT_STAGE_CONFIG.event_date_label).trim().slice(0, 60),
    led_poster_url: String(raw.led_poster_url || '').trim(),
    decoration_theme: validDeco,
    lighting_mood: validLight,
    unavailable_by_season,
    updated_at: raw.updated_at || null,
  };
}
