// Offline in-app demo data store used only when running inside the Standalone Demo APK
// (origin http://app.rayagadaawards.local) so every feature works 100% offline.
import { parseIstTimestamp } from './api.js';

const STORAGE_KEY = 'rta_standalone_demo_v2';

const CATEGORIES_SPEC = [
  ['Best Actor', 'Acting & Cinema'],
  ['Best Actress', 'Acting & Cinema'],
  ['Best Male Singer', 'Music & Singing'],
  ['Best Female Singer', 'Music & Singing'],
  ['Best Male Dancer', 'Dance & Choreography'],
  ['Best Female Dancer', 'Dance & Choreography'],
  ['Best Supporting Actor', 'Acting & Cinema'],
  ['Best Supporting Actress', 'Acting & Cinema'],
  ['Best Director', 'Direction & Production'],
  ['Best Producer', 'Direction & Production'],
  ['Best Lyricist', 'Music & Singing'],
  ['Best Music Director', 'Music & Singing'],
  ['Best Comedian', 'Acting & Cinema'],
  ['Best Villain', 'Acting & Cinema'],
  ['Best D.O.P. (Director of Photography)', 'Direction & Production'],
  ['Best Editor', 'Direction & Production'],
  ['Best Sound Engineer', 'Direction & Production'],
  ['Best Music Video', 'Direction & Production'],
  ['Best Short Film', 'Direction & Production'],
  ['Best Male Folk Artist', 'Folk & Traditional Arts'],
  ['Best Female Folk Artist', 'Folk & Traditional Arts'],
  ['Best Rhythm Artist (Musician)', 'Music & Singing'],
  ['Best Choreographer', 'Dance & Choreography'],
  ['Best Rapper', 'Music & Singing'],
  ['Best Anchor / Host', 'Stage & Hosting'],
  ['Best Poster Editor', 'Digital & Visual Arts'],
  ['Best Makeup Artist', 'Stage & Hosting'],
  ['Best Model', 'Modeling & Fashion'],
  ['Best Debut Artist', 'Acting & Cinema'],
  ['Best Junior Singer (Girl)', 'Junior Talent'],
  ['Best Junior Singer (Boy)', 'Junior Talent'],
  ['Best Junior Dancer (Girl)', 'Junior Talent'],
  ['Best Junior Dancer (Boy)', 'Junior Talent'],
  ['Best Junior Actor', 'Junior Talent'],
  ['Best Junior Actress', 'Junior Talent'],
  ['Best Model (Girl)', 'Modeling & Fashion'],
  ['Best Model (Boy)', 'Modeling & Fashion'],
  ['Best Junior Rhythm Artist', 'Junior Talent'],
  ['Best Social Media Influencer', 'Creators & Digital Media'],
  ['Best YouTuber', 'Creators & Digital Media'],
  ['Best Digital Art', 'Digital & Visual Arts'],
  ['Best Painter (Artist)', 'Digital & Visual Arts'],
];

const AUDITORIUM_SPEC = [
  { code: 'BALCONY_YOUTH_L', label: 'Balcony · Youth (Left)', price: 149, rows: [['A', 1, 22, 'available'], ['B', 1, 22, 'available']] },
  { code: 'BALCONY_YOUTH_R', label: 'Balcony · Youth (Right)', price: 149, rows: [['C', 1, 22, 'booked'], ['D', 1, 23, 'booked']] },
  { code: 'ARTISTS_SPECIAL', label: 'Artists (₹1 Special)', price: 1, rows: [['E', 1, 22, 'booked'], ['F', 1, 24, 'booked']] },
  { code: 'TOP_ARENA', label: 'Top Arena', price: 249, rows: [['A', 1, 25, 'available'], ['B', 1, 23, 'available'], ['C', 1, 22, 'available'], ['D', 1, 23, 'booked'], ['E', 1, 22, 'booked'], ['F', 1, 23, 'booked'], ['G', 1, 14, 'booked']] },
  { code: 'MID_ARENA', label: 'Mid Arena', price: 299, rows: [['H', 1, 23, 'booked'], ['I', 1, 22, 'booked'], ['J', 1, 23, 'booked'], ['K', 1, 22, 'booked'], ['L', 1, 23, 'booked'], ['M', 1, 22, 'booked']] },
  { code: 'SIDE_MEDIA_L', label: 'Left Side (Front Row) Media', price: 399, rows: [['N', 1, 4, 'booked'], ['O', 1, 4, 'booked'], ['P', 1, 4, 'booked'], ['Q', 1, 4, 'booked'], ['R', 1, 4, 'booked']] },
  { code: 'SIDE_MEDIA_R', label: 'Right Side (Front Row) Media', price: 399, rows: [['N', 20, 23, 'booked'], ['O', 19, 22, 'booked'], ['P', 20, 23, 'booked'], ['Q', 19, 22, 'booked'], ['R', 20, 23, 'booked']] },
  { code: 'FRONT_PHOTOGRAPHY', label: 'Front Row (Photography)', price: 499, rows: [['N', 5, 18, 'booked']] },
  { code: 'FRONT_SENIORS', label: 'Front Row (Seniors Artist)', price: 499, rows: [['O', 5, 18, 'booked']] },
  { code: 'FAMILY_GUESTS', label: 'Family Guests', price: 499, rows: [['P', 5, 18, 'booked']] },
  { code: 'CELEBRITY_GUESTS', label: 'Celebrity Guests', price: 699, rows: [['Q', 5, 18, 'booked']] },
  { code: 'VIP_GUESTS', label: 'VIP Guests', price: 999, rows: [['R', 5, 18, 'booked']] },
  { code: 'SPECIAL_GUESTS', label: 'Special Guests (Sofa & Tables)', price: 1499, rows: [['S', 1, 6, 'booked'], ['T', 1, 6, 'booked'], ['U', 1, 6, 'booked']] },
];

const SEASON3_MEMORIES = [
  ['Season 3 Pre-Event Preparation Meet', 'Preparation', '/assets/season3/s3-01.jpg'],
  ['Young Folk Performer Solo Showcase', 'Folk Dance', '/assets/season3/s3-02.jpg'],
  ['Junior Odissi Solo Performance', 'Classical Dance', '/assets/season3/s3-03.jpg'],
  ['Classical Odissi Mudra & Rhythm', 'Classical Dance', '/assets/season3/s3-04.jpg'],
  ['Junior Classical Dance Trio', 'Classical Dance', '/assets/season3/s3-05.jpg'],
  ['Anchor Hosting Season 3 Celebration', 'Stage & Hosting', '/assets/season3/s3-06.jpg'],
  ['Founder Santosh Kumar Bacha (Supreet) with Chief Guest', 'Leadership & Guests', '/assets/season3/s3-07.jpg'],
  ['Grand Stage Felicitation Ceremony', 'Ceremony', '/assets/season3/s3-08.jpg'],
  ['Honoring Season 3 Talent Awardees', 'Ceremony', '/assets/season3/s3-09.jpg'],
  ['Trophy & Honor Presentation — Biju Patnaik Auditorium', 'Ceremony', '/assets/season3/s3-10.jpg'],
  ['Bouquet Welcome with @RayagadaToday Team', 'Team & Guests', '/assets/season3/s3-11.jpg'],
  ['@RayagadaToday Team Members on Stage', 'Team & Guests', '/assets/season3/s3-12.jpg'],
  ['Dignitaries & Team Front-Row Portrait', 'Leadership & Guests', '/assets/season3/s3-13.jpg'],
  ['Junior Traditional Folk Group Dance', 'Folk Dance', '/assets/season3/s3-14.jpg'],
  ['Sambalpuri Folk Dance Troupe', 'Folk Dance', '/assets/season3/s3-15.jpg'],
  ['Junior Folk Dance Spotlight', 'Folk Dance', '/assets/season3/s3-16.jpg'],
  ['Six-Dancer Folk Choreography Ensemble', 'Folk Dance', '/assets/season3/s3-17.jpg'],
  ['Live Vocal & Cultural Ensemble', 'Music & Folk', '/assets/season3/s3-18.jpg'],
  ['Season 3 Grand Finale Group Moment', 'Grand Finale', '/assets/season3/s3-19.jpg'],
  ['Biju Patnaik Auditorium — Season 3 Venue', 'Venue', '/assets/season3/s3-20.jpg'],
];

function createInitialState() {
  const categories = CATEGORIES_SPEC.map(([name, group_name], idx) => ({
    id: idx + 1,
    name,
    group_name,
    sort_order: idx + 1,
  }));

  const seasons = [
    {
      id: 1,
      season_number: 1,
      title: 'Rayagada Talented Awards — Season 1',
      subtitle: 'The Inaugural Celebration of Regional Art & Talent',
      status: 'completed',
      event_date: '2024-12-08',
      venue: 'Town Hall Auditorium, Rayagada, Odisha',
      description: 'Inaugural edition celebrating cinema, folk music, and creative talent across Rayagada.',
      registration_fee: 250,
      reg_start: '2024-10-15T00:00',
      reg_end: '2024-11-30T23:59',
      vote_start: '2024-10-15T00:00',
      vote_end: '2024-11-30T23:59',
      results_published: 0,
      is_current: 0,
    },
    {
      id: 2,
      season_number: 2,
      title: 'Rayagada Talented Awards — Season 2',
      subtitle: 'Celebrating Culture, Creators & Tribal Heritage',
      status: 'completed',
      event_date: '2025-12-07',
      venue: 'Maa Majhighariani Cultural Ground, Rayagada, Odisha',
      description: 'Season 2 spotlighted 42 categories and Kapadagunda & Idtal tribal heritage.',
      registration_fee: 300,
      reg_start: '2025-10-15T00:00',
      reg_end: '2025-11-30T23:59',
      vote_start: '2025-10-15T00:00',
      vote_end: '2025-11-30T23:59',
      results_published: 0,
      is_current: 0,
    },
    {
      id: 3,
      season_number: 3,
      title: 'Rayagada Talented Awards — Season 3',
      subtitle: 'Grand Annual Edition · Celebrating 42 Talent Categories',
      status: 'completed',
      event_date: '2026-12-06',
      venue: 'Biju Patnaik Auditorium, Rayagada, Odisha',
      description:
        'Season 3 concluded at Biju Patnaik Auditorium, Rayagada. New registrations, seat bookings, and voting open when the organization announces the next season.',
      registration_fee: 399,
      reg_start: '2026-11-01T00:00',
      reg_end: '2026-12-06T23:59',
      vote_start: '2026-11-01T00:00',
      vote_end: '2026-12-06T23:59',
      results_published: 0,
      is_current: 1,
    },
  ];

  const season_winners = [];
  const participants = [];

  const gallery_images = [
    {
      id: 1,
      season_id: 2,
      title: 'Founder Address — Santosh Kumar Bacha (Supreet)',
      caption: 'Managing Trustee & Founder addressing artists and dignitaries at Rayagada Talented Awards.',
      tag: 'Leadership',
      image_path: '/assets/founder.jpg',
    },
    {
      id: 2,
      season_id: 1,
      title: 'Maa Majhighariani Entertainment Trust Official Emblem',
      caption: 'Official emblem of Maa Majhighariani Entertainment Trust (MMET), Rayagada.',
      tag: 'Trust Heritage',
      image_path: '/assets/mmet-logo.jpg',
    },
    ...SEASON3_MEMORIES.map(([title, tag, image_path], idx) => ({
      id: idx + 3,
      season_id: 3,
      title,
      caption: `${title} — Rayagada Talented Awards Season 3.`,
      tag,
      image_path,
    })),
  ];

  const seat_sections = {};
  const seats_by_season = {};
  initSeasonSeats(seat_sections, seats_by_season, 3);

  return {
    categories,
    seasons,
    season_winners,
    participants,
    voters: [],
    votes: [],
    gallery_images,
    contact_messages: [],
    seat_sections,
    seats_by_season,
    seat_bookings: [],
    payment_qr: { registration_qr_url: '', seat_booking_qr_url: '', upi_id: 'mmetrgda@upi', updated_at: null },
    announcements: [
      {
        id: 'ann-s4-launch',
        title: 'Rayagada Talented Awards — Season 4 Announced',
        message: 'Season 4 takes place on 1 January 2027 at Rayagada Grand Cultural Stage, Rayagada, Odisha across 42 talent categories.',
        tag: 'Season 4',
        created_at: '2026-12-11T18:00:00.000Z',
      },
    ],
    ratings: [],
    website_content: {
      hero_subtitle:
        'The premier annual awards platform honoring social media creators, filmmakers, singers, dancers, folk artists, technicians, and junior stars across 42 talent categories.',
      season_banner_note: 'Discovering regional talent & preserving Odisha cultural heritage.',
      contact_phone: '+91 95565 78513',
      contact_email: 'mmetrgda@gmail.com',
      contact_address: 'Kasturi Nagar 6th line, Rayagada, Pin: 765001, Odisha',
    },
    otps: {},
    sessions: {},
    nextId: 1000,
  };
}

function initSeasonSeats(seat_sections, seats_by_season, seasonId) {
  if (seat_sections[seasonId]) return;
  seat_sections[seasonId] = AUDITORIUM_SPEC.map((s, idx) => ({
    id: idx + 1,
    season_id: seasonId,
    code: s.code,
    label: s.label,
    price: s.price,
    sort_order: idx + 1,
  }));
  const list = [];
  let sort = 1;
  for (const sec of AUDITORIUM_SPEC) {
    for (const [row, from, to, status] of sec.rows) {
      for (let num = from; num <= to; num += 1) {
        list.push({
          id: sort,
          season_id: seasonId,
          section_code: sec.code,
          section_label: sec.label,
          price: sec.price,
          row_label: row,
          seat_number: num,
          seat_code: `${sec.code}-${row}-${num}`,
          status: 'available',
          booking_id: null,
          sort_order: sort++,
        });
      }
    }
  }
  seats_by_season[seasonId] = list;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const init = createInitialState();
  saveState(init);
  return init;
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function getWindowState(startStr, endStr) {
  const now = Date.now();
  const s = parseIstTimestamp(startStr);
  const e = parseIstTimestamp(endStr);
  if (Number.isNaN(s) || Number.isNaN(e)) return 'closed';
  if (now < s) return 'upcoming';
  if (now > e) return 'closed';
  return 'open';
}

function enrichSeason(s) {
  const regState = s.status === 'completed' ? 'closed' : getWindowState(s.reg_start, s.reg_end);
  const voteState =
    s.status === 'completed' || s.results_published ? 'closed' : getWindowState(s.vote_start, s.vote_end);
  return {
    ...s,
    registration_window_state: regState,
    voting_window_state: voteState,
    is_registration_open: regState === 'open',
    is_voting_open: voteState === 'open',
  };
}

function normalizePhone(raw) {
  const d = String(raw || '').replace(/[^\d+]/g, '');
  if (!d) return '';
  if (d.startsWith('+')) return d;
  if (d.length === 10) return `+91${d}`;
  if (d.length === 12 && d.startsWith('91')) return `+${d}`;
  return `+${d}`;
}

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export function isStandaloneApkMode() {
  return typeof window !== 'undefined' && window.location.hostname === 'app.rayagadaawards.local';
}

export async function handleStandaloneApi(url, { method = 'GET', body, token = '', isFormData = false } = {}) {
  const state = loadState();
  const [pathname, queryStr = ''] = url.split('?');
  const query = new URLSearchParams(queryStr);
  const fail = (msg) => {
    throw new Error(msg);
  };

  let data = body;
  if (isFormData && body instanceof FormData) {
    data = {};
    for (const [k, v] of body.entries()) {
      if (v instanceof File) {
        data[k] = await fileToDataUrl(v);
      } else {
        data[k] = v;
      }
    }
  }

  // /api/meta
  if (pathname === '/api/meta' && method === 'GET') {
    const seasons = [...state.seasons].sort((a, b) => b.season_number - a.season_number).map(enrichSeason);
    const currentSeason = seasons.find((s) => s.is_current === 1) || seasons[0];
    const current_participants = currentSeason
      ? state.participants.filter((p) => p.season_id === currentSeason.id && p.payment_status === 'paid' && p.approval_status === 'approved').length
      : 0;
    const current_votes = currentSeason ? state.votes.filter((v) => v.season_id === currentSeason.id).length : 0;
    const wc = state.website_content || {};
    const ratings = Array.isArray(state.ratings) ? state.ratings : [];
    const avgRating = ratings.length ? Number((ratings.reduce((acc, r) => acc + Number(r.stars || 0), 0) / ratings.length).toFixed(1)) : 0;
    const featured_nominees = currentSeason
      ? state.participants
          .filter((p) => p.season_id === currentSeason.id && p.payment_status === 'paid' && p.approval_status === 'approved')
          .map((p) => ({
            id: p.id,
            full_name: p.full_name,
            registration_code: p.registration_code,
            category_id: p.category_id,
            category_name: state.categories.find((c) => c.id === p.category_id)?.name || '',
            passport_photo_path: p.passport_photo_path,
            vote_count: state.votes.filter((v) => v.participant_id === p.id && v.season_id === currentSeason.id).length,
          }))
          .sort((a, b) => b.vote_count - a.vote_count)
          .slice(0, 8)
      : [];
    return {
      show_name: 'Rayagada Talented Awards',
      organizer: 'Maa Majhighariani Entertainment Trust',
      founder: {
        name: 'Santosh Kumar Bacha (Supreet)',
        title: 'Managing Trustee & Founder',
        role_note: 'Present - Vice President of Zilla Kala Sanskruti Sangha Rayagada',
        photo: '/assets/founder.jpg',
      },
      contact: {
        phone: wc.contact_phone || '+91 95565 78513',
        email: wc.contact_email || 'mmetrgda@gmail.com',
        address: wc.contact_address || 'Kasturi Nagar 6th line, Rayagada, Pin: 765001, Odisha',
      },
      website_content: wc,
      announcements: state.announcements || [],
      ratings_summary: { average: avgRating, count: ratings.length, items: ratings.slice(0, 12) },
      featured_nominees,
      seasons,
      currentSeason,
      categories: state.categories,
      payment_qr: state.payment_qr || { registration_qr_url: '', seat_booking_qr_url: '', upi_id: 'mmetrgda@upi' },
      stats: {
        total_categories: state.categories.length,
        total_seasons: seasons.length,
        current_participants,
        current_votes,
      },
    };
  }

  if (pathname === '/api/payment-qr' && method === 'GET') {
    return state.payment_qr || { registration_qr_url: '', seat_booking_qr_url: '', upi_id: 'mmetrgda@upi' };
  }

  // /api/seasons/:id/results
  let m = pathname.match(/^\/api\/seasons\/(\d+)\/results$/);
  if (m && method === 'GET') {
    const seasonId = Number(m[1]);
    const rawSeason = state.seasons.find((s) => s.id === seasonId);
    if (!rawSeason) fail('Season not found.');
    const season = enrichSeason(rawSeason);
    const results = state.categories.map((cat) => {
      const official_winner = state.season_winners.find((w) => w.season_id === seasonId && w.category_id === cat.id) || null;
      const nominees = state.participants
        .filter((p) => p.season_id === seasonId && p.category_id === cat.id && p.payment_status === 'paid' && p.approval_status === 'approved')
        .map((p) => ({
          ...p,
          vote_count: state.votes.filter((v) => v.participant_id === p.id && v.season_id === seasonId).length,
        }))
        .sort((a, b) => b.vote_count - a.vote_count);
      return {
        category_id: cat.id,
        category_name: cat.name,
        group_name: cat.group_name,
        official_winner,
        nominees,
        leader: nominees[0] || null,
      };
    });
    return { season, results };
  }

  // /api/registrations
  if (pathname === '/api/registrations' && method === 'POST') {
    const sid = Number(data.season_id);
    const season = state.seasons.find((s) => s.id === sid);
    if (!season) fail('Selected season not found.');
    const es = enrichSeason(season);
    if (!es.is_registration_open) fail('Online registration is currently closed for this season.');
    const cat = state.categories.find((c) => c.id === Number(data.category_id));
    if (!cat) fail('Please select a valid talent category.');

    const id = ++state.nextId;
    const regCode = `RTA-S${season.season_number}-${String(id).slice(-4)}`;
    const participant = {
      id,
      season_id: sid,
      category_id: cat.id,
      category_name: cat.name,
      season_title: season.title,
      season_number: season.season_number,
      registration_code: regCode,
      full_name: String(data.full_name || '').trim(),
      email: String(data.email || '').trim(),
      whatsapp: String(data.whatsapp || '').trim(),
      full_address: String(data.full_address || '').trim(),
      work_link: String(data.work_link || '').trim(),
      work_file_path: data.work_file || '',
      passport_photo_path: data.passport_photo || '',
      payment_status: 'pending',
      payment_amount: season.registration_fee,
      payment_txn_id: '',
      payment_method: '',
      approval_status: 'pending',
      created_at: new Date().toISOString(),
    };
    state.participants.push(participant);
    saveState(state);
    return { participant, fee_required: season.registration_fee };
  }

  m = pathname.match(/^\/api\/registrations\/(\d+)\/pay$/);
  if (m && method === 'POST') {
    const p = state.participants.find((x) => x.id === Number(m[1]));
    if (!p) fail('Registration not found.');
    const ref = String(data?.payer_reference || '').trim();
    if (!ref || ref.length < 4) fail('Please pay via the official QR code and enter your UPI Transaction ID / UTR.');
    p.payment_status = 'pending';
    p.approval_status = 'pending';
    p.payment_method = data?.payment_method || 'UPI QR';
    p.payment_txn_id = `${ref} · REF-${Date.now().toString(36).toUpperCase()}`;
    saveState(state);
    return {
      participant: p,
      confirmation_state: 'pending_approval',
      message: 'Wait a second — payment submitted! Waiting for Admin approval to confirm your registration.',
    };
  }

  if (pathname === '/api/registrations/status' && method === 'GET') {
    const code = String(query.get('code') || '').trim().toUpperCase();
    const p = state.participants.find((x) => x.registration_code.toUpperCase() === code);
    if (!p) fail('Registration record not found.');
    const confirmation_state =
      p.payment_status === 'paid' && p.approval_status === 'approved'
        ? 'confirmed'
        : p.payment_status === 'failed' || p.approval_status === 'rejected'
          ? 'rejected'
          : p.payment_txn_id
            ? 'pending_approval'
            : 'unpaid';
    return { confirmation_state, participant: p };
  }

  m = pathname.match(/^\/api\/seasons\/(\d+)\/nominees$/);
  if (m && method === 'GET') {
    const sid = Number(m[1]);
    const nominees = state.participants
      .filter((p) => p.season_id === sid && p.payment_status === 'paid' && p.approval_status === 'approved')
      .map((p) => {
        const cat = state.categories.find((c) => c.id === p.category_id);
        return {
          ...p,
          category_name: cat?.name || '',
          group_name: cat?.group_name || '',
          vote_count: state.votes.filter((v) => v.participant_id === p.id && v.season_id === sid).length,
        };
      });
    return { nominees };
  }

  // Voter OTP & voting
  if (pathname === '/api/auth/supabase-status' && method === 'GET') {
    return {
      supabase_enabled: false,
      email_otp_enabled: true,
      phone_otp_enabled: true,
      admin_email: 'rayagadatelentedawards@gmail.com',
    };
  }

  if (pathname === '/api/voter/request-otp' && method === 'POST') {
    const phone = normalizePhone(data.phone);
    if (!/^\+\d{10,15}$/.test(phone)) fail('Enter a valid 10-digit or +91 phone number.');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    state.otps[`voter:${phone}`] = code;
    saveState(state);
    return { ok: true, phone, demo_otp: code };
  }

  if (pathname === '/api/voter/verify-otp' && method === 'POST') {
    const phone = normalizePhone(data.phone);
    if (state.otps[`voter:${phone}`] !== String(data.otp || '').trim()) fail('Invalid OTP code.');
    delete state.otps[`voter:${phone}`];
    let voter = state.voters.find((v) => v.phone === phone);
    if (!voter) {
      voter = { id: ++state.nextId, full_name: data.full_name || 'Verified Voter', phone, phone_verified: 1, created_at: new Date().toISOString() };
      state.voters.push(voter);
    }
    const tok = `vtok-${++state.nextId}`;
    state.sessions[tok] = { role: 'voter', subject_id: voter.id };
    saveState(state);
    return { token: tok, voter, message: 'Phone number verified! Your voter profile is active.' };
  }

  if (pathname === '/api/voter/me' && method === 'GET') {
    const sess = state.sessions[token];
    if (!sess || sess.role !== 'voter') return { voter: null, history: [] };
    const voter = state.voters.find((v) => v.id === sess.subject_id) || null;
    const history = state.votes
      .filter((v) => v.voter_id === voter?.id)
      .map((v) => {
        const s = state.seasons.find((x) => x.id === v.season_id);
        const c = state.categories.find((x) => x.id === v.category_id);
        const p = state.participants.find((x) => x.id === v.participant_id);
        return {
          ...v,
          season_number: s?.season_number,
          category_name: c?.name,
          candidate_name: p?.full_name,
          registration_code: p?.registration_code,
        };
      });
    return { voter, history };
  }

  if (pathname === '/api/voter/profile' && method === 'PATCH') {
    const sess = state.sessions[token];
    if (!sess || sess.role !== 'voter') fail('Voter login required.');
    const voter = state.voters.find((v) => v.id === sess.subject_id);
    if (!voter) fail('Voter profile not found.');
    const name = String(data.full_name || '').trim();
    if (name.length < 2) fail('Please enter your full name.');
    voter.full_name = name;
    saveState(state);
    return { voter, message: 'Voter profile updated successfully.' };
  }

  if (pathname === '/api/voter/logout' && method === 'POST') {
    delete state.sessions[token];
    saveState(state);
    return { ok: true };
  }

  if (pathname === '/api/ratings' && method === 'POST') {
    const stars = Number(data.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) fail('Please choose a rating between 1 and 5 stars.');
    const contactKey = String(data.contact || '').trim().toLowerCase();
    if (!contactKey) fail('Mobile number or email is required to prevent duplicate ratings.');
    if (!Array.isArray(state.ratings)) state.ratings = [];
    if (state.ratings.some((r) => String(r.contact || '').toLowerCase() === contactKey)) {
      fail('You have already submitted a rating with this phone/email.');
    }
    state.ratings.unshift({
      id: `rate-${++state.nextId}`,
      reviewer_name: String(data.reviewer_name || 'Guest').trim(),
      contact: contactKey,
      stars,
      comment: String(data.comment || '').trim(),
      created_at: new Date().toISOString(),
    });
    saveState(state);
    const avg = Number((state.ratings.reduce((a, r) => a + Number(r.stars || 0), 0) / state.ratings.length).toFixed(1));
    return { ok: true, ratings_summary: { average: avg, count: state.ratings.length, items: state.ratings.slice(0, 12) }, message: 'Thank you! Your rating & feedback have been submitted.' };
  }

  if (pathname === '/api/votes' && method === 'POST') {
    const sess = state.sessions[token];
    if (!sess || sess.role !== 'voter') fail('Phone-verified voter profile required.');
    const sid = Number(data.season_id);
    const season = state.seasons.find((s) => s.id === sid);
    if (!season || !enrichSeason(season).is_voting_open) fail('Public voting is currently closed for this season.');
    const p = state.participants.find((x) => x.id === Number(data.participant_id));
    if (!p) fail('Candidate not found.');
    const cat = state.categories.find((c) => c.id === p.category_id);
    const dup = state.votes.find((v) => v.season_id === sid && v.voter_id === sess.subject_id && v.category_id === p.category_id);
    if (dup) fail(`You have already voted in "${cat?.name}". One vote per category is allowed.`);
    state.votes.push({ id: ++state.nextId, season_id: sid, voter_id: sess.subject_id, category_id: p.category_id, participant_id: p.id, created_at: new Date().toISOString() });
    saveState(state);
    return { ok: true, message: `Vote recorded for ${p.full_name} in ${cat?.name}!` };
  }

  // Gallery & Contact
  if (pathname === '/api/gallery' && method === 'GET') {
    const sid = query.get('season_id') ? Number(query.get('season_id')) : null;
    const images = state.gallery_images
      .filter((g) => g.approval_status !== 'pending' && g.approval_status !== 'rejected')
      .filter((g) => !sid || g.season_id === sid)
      .map((g) => {
        const s = state.seasons.find((x) => x.id === g.season_id);
        return { ...g, approval_status: g.approval_status || 'approved', season_number: s?.season_number, season_title: s?.title };
      })
      .reverse();
    return { images };
  }

  if (pathname === '/api/gallery/submit' && method === 'POST') {
    if (!data.title || !data.gallery_image) fail('Photo and title are required.');
    const item = {
      id: ++state.nextId,
      season_id: data.season_id ? Number(data.season_id) : null,
      title: String(data.title).trim(),
      caption: String(data.caption || '').trim(),
      tag: String(data.tag || 'Community Upload').trim(),
      uploaded_by: String(data.uploaded_by || 'Guest').trim(),
      approval_status: 'pending',
      image_path: data.gallery_image,
    };
    state.gallery_images.push(item);
    saveState(state);
    return { ok: true, image: item, message: 'Photo submitted! It will appear in the gallery after Admin approval.' };
  }

  if (pathname === '/api/contact' && method === 'POST') {
    state.contact_messages.unshift({ id: ++state.nextId, ...data, created_at: new Date().toISOString() });
    saveState(state);
    return { ok: true, message: 'Thank you! Your message has been sent to Maa Majhighariani Entertainment Trust.' };
  }

  // Seats
  m = pathname.match(/^\/api\/seasons\/(\d+)\/seats$/);
  if (m && method === 'GET') {
    const sid = Number(m[1]);
    initSeasonSeats(state.seat_sections, state.seats_by_season, sid);
    saveState(state);
    const sections = state.seat_sections[sid];
    const secMap = new Map(sections.map((s) => [s.code, s]));
    const seats = state.seats_by_season[sid].map((s) => ({
      ...s,
      effective_status: s.status,
      section_label: secMap.get(s.section_code)?.label || s.section_label,
      price: secMap.get(s.section_code)?.price ?? s.price,
    }));
    const available = seats.filter((s) => s.status === 'available').length;
    return {
      season: enrichSeason(state.seasons.find((s) => s.id === sid)),
      sections,
      seats,
      stage_config: state.stage_config || {
        event_preset: 'awards',
        event_title: 'RAYAGADA TALENTED AWARDS — SEASON 4',
        event_subtitle: 'Maa Majhighariani Entertainment Trust · Biju Patnaik Auditorium, Rayagada',
        event_date_label: '1 January 2027',
        led_poster_url: '',
        decoration_theme: 'royal_gold',
        lighting_mood: 'awards_night',
      },
      summary: { total: seats.length, available, booked: seats.length - available, reserved: 0, unavailable: 0 },
    };
  }

  m = pathname.match(/^\/api\/seasons\/(\d+)\/seats\/lock$/);
  if (m && method === 'POST') {
    return { ok: true, held_codes: data?.seat_codes || [], expires_at: new Date(Date.now() + 300000).toISOString() };
  }

  m = pathname.match(/^\/api\/seasons\/(\d+)\/seats\/book$/);
  if (m && method === 'POST') {
    const sid = Number(m[1]);
    const rawSeason = state.seasons.find((s) => s.id === sid);
    if (!rawSeason || rawSeason.status === 'completed' || !enrichSeason(rawSeason).is_registration_open) {
      fail('Auditorium seat booking is currently closed. Wait for the next active season.');
    }
    initSeasonSeats(state.seat_sections, state.seats_by_season, sid);
    const wa = normalizePhone(data.whatsapp);
    if (!/^\+\d{10,15}$/.test(wa)) fail('Please enter a valid 10-digit or +91 WhatsApp number.');
    const ref = String(data.payer_reference || '').trim();
    if (!ref || ref.length < 4) fail('Please pay via the official QR code and enter your UPI Transaction ID / UTR.');
    const secMap = new Map(state.seat_sections[sid].map((s) => [s.code, s]));
    const seats = state.seats_by_season[sid];
    const selected = seats.filter((s) => (data.seat_codes || []).includes(s.seat_code));
    if (!selected.length) fail('Select at least one seat.');
    const unavail = selected.filter((s) => s.status !== 'available');
    if (unavail.length) fail('One or more selected seats are already booked.');
    const displaySeats = selected.map((s) => ({
      seat_code: s.seat_code,
      section_label: secMap.get(s.section_code)?.label || s.section_label,
      row_label: s.row_label,
      seat_number: s.seat_number,
      price: secMap.get(s.section_code)?.price ?? s.price,
    }));
    const total = displaySeats.reduce((sum, x) => sum + Number(x.price), 0);
    const bookingId = ++state.nextId;
    const booking = {
      id: bookingId,
      season_id: sid,
      booking_code: `SEAT-S${sid}-${String(bookingId).slice(-4)}`,
      booker_name: data.booker_name,
      whatsapp: wa,
      email: data.email || '',
      seats: displaySeats,
      seat_count: displaySeats.length,
      total_amount: total,
      payment_method: data.payment_method || 'UPI QR',
      payment_txn_id: `${ref} · REF-${Date.now().toString(36).toUpperCase()}`,
      payment_txn_display: `${ref} · REF-${Date.now().toString(36).toUpperCase()}`,
      payment_status: 'paid',
      approval_state: 'pending_approval',
      created_at: new Date().toISOString(),
    };
    selected.forEach((s) => {
      s.status = 'booked';
      s.booking_id = bookingId;
    });
    state.seat_bookings.unshift(booking);
    saveState(state);
    return {
      booking,
      message: `Wait a second — payment submitted! Booking ${booking.booking_code} will be confirmed once Admin approves your payment.`,
    };
  }

  m = pathname.match(/^\/api\/seasons\/(\d+)\/seats\/lookup$/);
  if (m && method === 'GET') {
    const sid = Number(m[1]);
    const q = (query.get('q') || '').trim().toLowerCase();
    const norm = normalizePhone(q);
    const bookings = state.seat_bookings.filter(
      (b) => b.season_id === sid && (b.booking_code.toLowerCase() === q || b.whatsapp === norm || b.whatsapp.includes(q))
    );
    return { bookings };
  }

  // Admin
  if (pathname === '/api/admin/login' && method === 'POST') {
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');
    if (email !== 'rayagadatelentedawards@gmail.com') {
      fail('Only rayagadatelentedawards@gmail.com is authorized.');
    }
    if (password !== 'Rayagada@2024') {
      fail('Invalid administrator password.');
    }
    const tok = `atok-${++state.nextId}`;
    state.sessions[tok] = { role: 'admin', email };
    saveState(state);
    return { token: tok, admin: { email }, message: 'Administrator signed in.' };
  }

  if (pathname === '/api/admin/request-otp' && method === 'POST') {
    const email = String(data.email || '').trim().toLowerCase();
    if (email !== 'rayagadatelentedawards@gmail.com') fail('Only rayagadatelentedawards@gmail.com is authorized.');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    state.otps[`admin:${email}`] = code;
    saveState(state);
    return { ok: true, email, demo_otp: code };
  }

  if (pathname === '/api/admin/verify-otp' && method === 'POST') {
    const email = String(data.email || '').trim().toLowerCase();
    if (state.otps[`admin:${email}`] !== String(data.otp || '').trim()) fail('Invalid OTP code.');
    delete state.otps[`admin:${email}`];
    const tok = `atok-${++state.nextId}`;
    state.sessions[tok] = { role: 'admin', email };
    saveState(state);
    return { token: tok, admin: { email } };
  }

  if (pathname === '/api/admin/me' && method === 'GET') {
    const sess = state.sessions[token];
    return { admin: sess?.role === 'admin' ? { email: sess.email } : null };
  }

  if (pathname === '/api/admin/logout' && method === 'POST') {
    delete state.sessions[token];
    saveState(state);
    return { ok: true };
  }

  if (pathname === '/api/admin/overview' && method === 'GET') {
    const participants = state.participants.map((p) => {
      const cat = state.categories.find((c) => c.id === p.category_id);
      const s = state.seasons.find((x) => x.id === p.season_id);
      return {
        ...p,
        category_name: cat?.name || '',
        season_number: s?.season_number,
        vote_count: state.votes.filter((v) => v.participant_id === p.id).length,
      };
    });
    return {
      seasons: [...state.seasons].sort((a, b) => b.season_number - a.season_number).map(enrichSeason),
      categories: state.categories,
      participants,
      voters: state.voters,
      messages: state.contact_messages,
      voters_count: state.voters.length,
      announcements: state.announcements || [],
      ratings: state.ratings || [],
      website_content: state.website_content || {},
    };
  }

  if (pathname === '/api/admin/categories' && method === 'POST') {
    const name = String(data.name || '').trim();
    if (!name) fail('Category name is required.');
    const created = { id: ++state.nextId, name, group_name: String(data.group_name || 'Performing Arts').trim(), sort_order: state.categories.length + 1 };
    state.categories.push(created);
    saveState(state);
    return { category: created, message: `Added category "${name}".` };
  }

  m = pathname.match(/^\/api\/admin\/categories\/(\d+)$/);
  if (m && method === 'DELETE') {
    state.categories = state.categories.filter((c) => c.id !== Number(m[1]));
    saveState(state);
    return { ok: true };
  }

  m = pathname.match(/^\/api\/admin\/voters\/(\d+)\/verify$/);
  if (m && method === 'PATCH') {
    const v = state.voters.find((x) => x.id === Number(m[1]));
    if (!v) fail('Voter not found.');
    v.phone_verified = data.phone_verified ? 1 : 0;
    saveState(state);
    return { voter: v };
  }

  if (pathname === '/api/admin/announcements' && method === 'POST') {
    if (!Array.isArray(state.announcements)) state.announcements = [];
    const item = { id: `ann-${++state.nextId}`, title: String(data.title || '').trim(), message: String(data.message || '').trim(), tag: String(data.tag || 'Update').trim(), created_at: new Date().toISOString() };
    state.announcements.unshift(item);
    saveState(state);
    return { announcement: item, announcements: state.announcements, message: 'Announcement published.' };
  }

  m = pathname.match(/^\/api\/admin\/announcements\/([^/]+)$/);
  if (m && method === 'DELETE') {
    state.announcements = (state.announcements || []).filter((a) => String(a.id) !== decodeURIComponent(m[1]));
    saveState(state);
    return { announcements: state.announcements };
  }

  m = pathname.match(/^\/api\/admin\/ratings\/([^/]+)$/);
  if (m && method === 'DELETE') {
    state.ratings = (state.ratings || []).filter((r) => String(r.id) !== decodeURIComponent(m[1]));
    saveState(state);
    return { ok: true };
  }

  if (pathname === '/api/admin/website-content' && method === 'PATCH') {
    state.website_content = { ...(state.website_content || {}), ...data };
    saveState(state);
    return { website_content: state.website_content, message: 'Website content updated.' };
  }

  if (pathname === '/api/admin/notifications' && (method === 'GET' || method === 'PATCH')) {
    if (!state.notifications_config) {
      state.notifications_config = {
        email_mode: 'none',
        sms_mode: 'manual_links',
        sender_name: 'Rayagada Talented Awards · MMET',
        sender_email: 'mmetrgda@gmail.com',
        admin_notify_email: 'rayagadatelentedawards@gmail.com',
        admin_notify_phone: '+919556578513',
        termii_api_key: '',
        termii_base_url: 'https://v4.api.termii.com',
        termii_sender_id: 'N-Alert',
        termii_channel: 'dnd',
        smsgate_username: '',
        smsgate_password: '',
        smsgate_server_url: 'https://api.sms-gate.app/3rdparty/v1/messages',
        triggers: { on_registration: true, on_approval: true, on_seat_booking: true, on_voter_otp: true, on_announcement: true, on_contact: true },
        logs: [],
      };
    }
    if (method === 'PATCH') {
      Object.assign(state.notifications_config, data);
      saveState(state);
    }
    return { config: state.notifications_config, email_ready: false, sms_ready: false, logs: state.notifications_config.logs || [] };
  }

  if (pathname === '/api/admin/notifications/test' && method === 'POST') {
    return { ok: true, result: { status: 'logged' }, overview: { config: state.notifications_config || {}, email_ready: false, sms_ready: false, logs: [] } };
  }

  if (pathname === '/api/admin/notifications/logs' && method === 'DELETE') {
    if (state.notifications_config) state.notifications_config.logs = [];
    saveState(state);
    return { ok: true };
  }

  if (pathname === '/api/admin/security-events' && method === 'GET') {
    return { events: [] };
  }

  if (pathname === '/api/admin/seasons' && method === 'POST') {
    if (data.is_current) state.seasons.forEach((s) => (s.is_current = 0));
    const created = { id: ++state.nextId, ...data, season_number: Number(data.season_number), registration_fee: Number(data.registration_fee), results_published: 0, is_current: data.is_current ? 1 : 0 };
    state.seasons.push(created);
    saveState(state);
    return { season: enrichSeason(created), message: 'New season created successfully.' };
  }

  m = pathname.match(/^\/api\/admin\/seasons\/(\d+)$/);
  if (m && method === 'PUT') {
    const s = state.seasons.find((x) => x.id === Number(m[1]));
    if (!s) fail('Season not found.');
    if (data.is_current) state.seasons.forEach((x) => (x.is_current = 0));
    Object.assign(s, data, {
      registration_fee: Number(data.registration_fee),
      is_current: data.is_current ? 1 : 0,
      results_published: (data.status ?? s.status) === 'completed' ? s.results_published : 0,
    });
    saveState(state);
    return { season: enrichSeason(s), message: 'Season updated successfully.' };
  }

  m = pathname.match(/^\/api\/admin\/seasons\/(\d+)\/finalize-winners$/);
  if (m && method === 'POST') {
    const sid = Number(m[1]);
    const s = state.seasons.find((x) => x.id === sid);
    if (!s) fail('Season not found.');
    let count = 0;
    for (const cat of state.categories) {
      const contenders = state.participants
        .filter((p) => p.season_id === sid && p.category_id === cat.id && p.payment_status === 'paid' && p.approval_status === 'approved')
        .map((p) => ({ p, votes: state.votes.filter((v) => v.participant_id === p.id && v.season_id === sid).length }))
        .sort((a, b) => b.votes - a.votes);
      if (contenders.length) {
        state.season_winners = state.season_winners.filter((w) => !(w.season_id === sid && w.category_id === cat.id));
        state.season_winners.push({ id: ++state.nextId, season_id: sid, category_id: cat.id, winner_name: contenders[0].p.full_name, vote_count: contenders[0].votes });
        count += 1;
      }
    }
    s.results_published = 1;
    s.status = 'completed';
    saveState(state);
    return { ok: true, message: `Season ${s.season_number} results finalized across ${count} active categories!` };
  }

  m = pathname.match(/^\/api\/admin\/participants\/(\d+)\/status$/);
  if (m && method === 'PATCH') {
    const p = state.participants.find((x) => x.id === Number(m[1]));
    if (p) p.approval_status = data.approval_status;
    saveState(state);
    return { ok: true };
  }

  if (pathname === '/api/admin/gallery' && method === 'GET') {
    const images = state.gallery_images
      .map((g) => {
        const s = state.seasons.find((x) => x.id === g.season_id);
        return { ...g, approval_status: g.approval_status || 'approved', season_number: s?.season_number, season_title: s?.title };
      })
      .reverse();
    return { images };
  }

  if (pathname === '/api/admin/gallery' && method === 'POST') {
    const item = {
      id: ++state.nextId,
      season_id: data.season_id ? Number(data.season_id) : null,
      title: data.title,
      caption: data.caption || '',
      tag: data.tag || 'Event',
      uploaded_by: 'Admin',
      approval_status: 'approved',
      image_path: data.gallery_image || '/assets/auditorium-hero.jpg',
    };
    state.gallery_images.push(item);
    saveState(state);
    return { image: item, message: 'Gallery photo uploaded.' };
  }

  m = pathname.match(/^\/api\/admin\/gallery\/(\d+)$/);
  if (m && method === 'PATCH') {
    const item = state.gallery_images.find((g) => g.id === Number(m[1]));
    if (!item) fail('Gallery item not found.');
    Object.assign(item, {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.caption !== undefined ? { caption: data.caption } : {}),
      ...(data.tag !== undefined ? { tag: data.tag } : {}),
      ...(data.approval_status !== undefined ? { approval_status: data.approval_status } : {}),
      ...(data.season_id !== undefined ? { season_id: data.season_id ? Number(data.season_id) : null } : {}),
    });
    saveState(state);
    return { image: item, message: 'Gallery photo updated.' };
  }

  m = pathname.match(/^\/api\/admin\/gallery\/(\d+)$/);
  if (m && method === 'DELETE') {
    state.gallery_images = state.gallery_images.filter((g) => g.id !== Number(m[1]));
    saveState(state);
    return { ok: true };
  }

  m = pathname.match(/^\/api\/admin\/seasons\/(\d+)\/seats$/);
  if (m && method === 'GET') {
    const sid = Number(m[1]);
    initSeasonSeats(state.seat_sections, state.seats_by_season, sid);
    saveState(state);
    return {
      sections: state.seat_sections[sid],
      seats: state.seats_by_season[sid],
      bookings: state.seat_bookings.filter((b) => b.season_id === sid),
    };
  }

  if (pathname === '/api/admin/seats/section-price' && method === 'PATCH') {
    const sid = Number(data.season_id);
    initSeasonSeats(state.seat_sections, state.seats_by_season, sid);
    state.seat_sections[sid].forEach((sec) => {
      if (data.apply_all || sec.code === data.code) sec.price = Number(data.price);
    });
    saveState(state);
    return { ok: true, message: 'Auditorium seat pricing updated.' };
  }

  if (pathname === '/api/admin/auditorium-stage' && method === 'POST') {
    state.stage_config = {
      ...(state.stage_config || {}),
      ...(data || {}),
      led_poster_url: data?.stage_poster || data?.led_poster_url || state.stage_config?.led_poster_url || '',
    };
    saveState(state);
    return { stage_config: state.stage_config, message: '3D Auditorium stage event updated!' };
  }

  if (pathname === '/api/admin/seats/toggle' && method === 'PATCH') {
    const sid = Number(data.season_id);
    initSeasonSeats(state.seat_sections, state.seats_by_season, sid);
    state.seats_by_season[sid].forEach((s) => {
      const match = Array.isArray(data.seat_codes) && data.seat_codes.length > 0
        ? data.seat_codes.includes(s.seat_code)
        : s.section_code === data.section_code;
      if (match) {
        s.status = data.status;
        if (data.status === 'available') s.booking_id = null;
      }
    });
    saveState(state);
    return { ok: true, message: `Updated seat availability to ${data.status}.` };
  }

  m = pathname.match(/^\/api\/admin\/participants\/(\d+)\/approve-payment$/);
  if (m && method === 'POST') {
    const p = state.participants.find((x) => x.id === Number(m[1]));
    if (!p) fail('Participant not found.');
    p.payment_status = 'paid';
    p.approval_status = 'approved';
    saveState(state);
    return { ok: true, participant: p, message: `Payment approved & confirmed for ${p.full_name}.` };
  }

  m = pathname.match(/^\/api\/admin\/participants\/(\d+)\/reject-payment$/);
  if (m && method === 'POST') {
    const p = state.participants.find((x) => x.id === Number(m[1]));
    if (!p) fail('Participant not found.');
    p.payment_status = 'failed';
    p.approval_status = 'rejected';
    saveState(state);
    return { ok: true, participant: p, message: `Payment rejected for ${p.full_name}.` };
  }

  if (pathname === '/api/admin/payment-qr' && method === 'POST') {
    if (!state.payment_qr) state.payment_qr = { registration_qr_url: '', seat_booking_qr_url: '', upi_id: 'mmetrgda@upi' };
    if (data.upi_id !== undefined) state.payment_qr.upi_id = data.upi_id || 'mmetrgda@upi';
    if (data.qr_image) {
      if (data.qr_type === 'registration') state.payment_qr.registration_qr_url = data.qr_image;
      if (data.qr_type === 'seat_booking') state.payment_qr.seat_booking_qr_url = data.qr_image;
    }
    state.payment_qr.updated_at = new Date().toISOString();
    saveState(state);
    return { ok: true, payment_qr: state.payment_qr, message: 'Official QR code uploaded!' };
  }

  m = pathname.match(/^\/api\/admin\/payment-qr\/(registration|seat_booking)$/);
  if (m && method === 'DELETE') {
    if (!state.payment_qr) state.payment_qr = { registration_qr_url: '', seat_booking_qr_url: '', upi_id: 'mmetrgda@upi' };
    if (m[1] === 'registration') state.payment_qr.registration_qr_url = '';
    if (m[1] === 'seat_booking') state.payment_qr.seat_booking_qr_url = '';
    saveState(state);
    return { ok: true, payment_qr: state.payment_qr };
  }

  m = pathname.match(/^\/api\/admin\/seat-bookings\/(\d+)\/approve$/);
  if (m && method === 'POST') {
    const bid = Number(m[1]);
    const b = state.seat_bookings.find((x) => x.id === bid);
    if (!b) fail('Booking not found.');
    b.payment_status = 'paid';
    b.approval_state = 'confirmed';
    saveState(state);
    return { ok: true, booking: b, message: `Seat booking ${b.booking_code} approved & confirmed!` };
  }

  m = pathname.match(/^\/api\/admin\/seat-bookings\/(\d+)\/cancel$/);
  if (m && method === 'POST') {
    const bid = Number(m[1]);
    const b = state.seat_bookings.find((x) => x.id === bid);
    if (b) {
      b.payment_status = 'cancelled';
      b.approval_state = 'cancelled';
      (state.seats_by_season[b.season_id] || []).forEach((s) => {
        if (s.booking_id === bid) {
          s.status = 'available';
          s.booking_id = null;
        }
      });
    }
    saveState(state);
    return { ok: true, message: 'Booking cancelled and seats released.' };
  }

  fail(`Unsupported offline demo route: ${method} ${pathname}`);
}
