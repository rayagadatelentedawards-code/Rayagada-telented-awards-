import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { TALENT_CATEGORIES, SEASON3_MEMORIES } from './seed.js';
import { AUDITORIUM_LAYOUT_SPEC } from './seatsSeed.js';
import {
  enrichSeatsWithLocks,
  syncSeatHolds,
  checkBookingLockConflicts,
  releaseSeatHolds,
} from './seatLocks.js';
import { DEFAULT_STAGE_CONFIG, normalizeStageConfig } from './auditoriumStageConfig.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_MODE, normalizePhone, isValidPhone, getWindowState } from './auth.js';
import { normalizeImageUpload } from './imageNormalize.js';
import { createNotificationManager } from './notify.js';
import {
  safeEqual,
  validateUploadedFile,
  isSafeHttpUrl,
  isSafeRedirectUrl,
  sanitizeText,
  maskEmail,
  maskPhone,
  maskTxnId,
} from './security.js';

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'awards-uploads';

export function createSupabaseStore() {
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const sbAuth = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  let schemaReady = false;
  let adminUserSynced = false;
  let cachedQrConfig = null;
  let cachedStageConfig = null;
  let cachedSiteContent = null;
  let cachedGalleryMeta = null;
  const QR_CONFIG_PATH = 'qr/payment-qr-settings.json';
  const STAGE_CONFIG_PATH = 'site/auditorium-event.json';
  const SITE_CONTENT_PATH = 'site/content.json';
  const GALLERY_META_PATH = 'site/gallery-meta.json';
  const NOTIFY_CONFIG_PATH = 'site/notifications-config.json';
  const PRIVATE_BUCKET = 'awards-private';
  const PENDING_TXN_PREFIX = 'PENDING_APPROVAL|';
  let privateBucketReady = false;

  async function ensurePrivateBucket() {
    if (privateBucketReady) return true;
    try {
      const { data: buckets } = await sb.storage.listBuckets();
      if (!buckets?.some((b) => b.name === PRIVATE_BUCKET)) {
        await sb.storage.createBucket(PRIVATE_BUCKET, { public: false });
      }
      privateBucketReady = true;
    } catch {
      // Fall back cleanly if service role permissions limit bucket creation
    }
    return privateBucketReady;
  }

  const notifier = createNotificationManager({
    async loadSettings() {
      await ensurePrivateBucket();
      const priv = await sb.storage.from(PRIVATE_BUCKET).download(NOTIFY_CONFIG_PATH);
      if (!priv.error && priv.data) {
        return JSON.parse(await priv.data.text());
      }
      // Migrate legacy config out of public bucket into private bucket
      const legacy = await sb.storage.from(BUCKET).download(NOTIFY_CONFIG_PATH);
      if (legacy.error || !legacy.data) return null;
      const parsed = JSON.parse(await legacy.data.text());
      if (privateBucketReady) {
        await sb.storage
          .from(PRIVATE_BUCKET)
          .upload(NOTIFY_CONFIG_PATH, Buffer.from(JSON.stringify(parsed, null, 2)), {
            contentType: 'application/json',
            upsert: true,
          })
          .catch(() => {});
        await sb.storage.from(BUCKET).remove([NOTIFY_CONFIG_PATH]).catch(() => {});
      }
      return parsed;
    },
    async saveSettings(cfg) {
      await ensurePrivateBucket();
      const targetBucket = privateBucketReady ? PRIVATE_BUCKET : BUCKET;
      const { error } = await sb.storage
        .from(targetBucket)
        .upload(NOTIFY_CONFIG_PATH, Buffer.from(JSON.stringify(cfg, null, 2)), {
          contentType: 'application/json',
          upsert: true,
        });
      if (error) throw new Error(`Could not save notification settings: ${error.message}`);
      if (privateBucketReady) {
        await sb.storage.from(BUCKET).remove([NOTIFY_CONFIG_PATH]).catch(() => {});
      }
    },
  });

  const DEFAULT_SITE_CONTENT = {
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
  };

  async function getSiteContent() {
    if (cachedSiteContent) return cachedSiteContent;
    try {
      const { data, error } = await sb.storage.from(BUCKET).download(SITE_CONTENT_PATH);
      if (error || !data) {
        cachedSiteContent = JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT));
        return cachedSiteContent;
      }
      const parsed = JSON.parse(await data.text());
      cachedSiteContent = {
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : DEFAULT_SITE_CONTENT.announcements,
        ratings: Array.isArray(parsed.ratings) ? parsed.ratings : [],
        website_content: { ...DEFAULT_SITE_CONTENT.website_content, ...(parsed.website_content || {}) },
      };
      return cachedSiteContent;
    } catch {
      cachedSiteContent = JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT));
      return cachedSiteContent;
    }
  }

  async function saveSiteContent(nextContent) {
    const payload = {
      announcements: Array.isArray(nextContent.announcements) ? nextContent.announcements : [],
      ratings: Array.isArray(nextContent.ratings) ? nextContent.ratings : [],
      website_content: { ...DEFAULT_SITE_CONTENT.website_content, ...(nextContent.website_content || {}) },
    };
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(SITE_CONTENT_PATH, Buffer.from(JSON.stringify(payload, null, 2)), {
        contentType: 'application/json',
        upsert: true,
      });
    if (error) throw new Error(`Could not save site content: ${error.message}`);
    cachedSiteContent = payload;
    return payload;
  }

  async function getGalleryMeta() {
    if (cachedGalleryMeta) return cachedGalleryMeta;
    try {
      const { data, error } = await sb.storage.from(BUCKET).download(GALLERY_META_PATH);
      if (error || !data) {
        cachedGalleryMeta = {};
        return cachedGalleryMeta;
      }
      cachedGalleryMeta = JSON.parse(await data.text()) || {};
      return cachedGalleryMeta;
    } catch {
      cachedGalleryMeta = {};
      return cachedGalleryMeta;
    }
  }

  async function saveGalleryMeta(nextMeta) {
    const payload = nextMeta || {};
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(GALLERY_META_PATH, Buffer.from(JSON.stringify(payload, null, 2)), {
        contentType: 'application/json',
        upsert: true,
      });
    if (error) throw new Error(`Could not save gallery metadata: ${error.message}`);
    cachedGalleryMeta = payload;
    return payload;
  }

  function summarizeRatings(ratings = []) {
    const count = ratings.length;
    const sum = ratings.reduce((acc, r) => acc + Number(r.stars || 0), 0);
    const average = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
    return {
      average,
      count,
      items: ratings.slice(0, 30).map(({ contact_key, ...rest }) => rest),
    };
  }

  async function getPaymentQrConfig() {
    if (cachedQrConfig) return cachedQrConfig;
    const defaults = {
      registration_qr_url: '',
      seat_booking_qr_url: '',
      upi_id: 'mmetrgda@upi',
      updated_at: null,
    };
    try {
      const { data, error } = await sb.storage.from(BUCKET).download(QR_CONFIG_PATH);
      if (error || !data) {
        cachedQrConfig = defaults;
        return defaults;
      }
      const parsed = JSON.parse(await data.text());
      cachedQrConfig = { ...defaults, ...parsed };
      return cachedQrConfig;
    } catch {
      cachedQrConfig = defaults;
      return defaults;
    }
  }

  async function getStageConfig() {
    if (cachedStageConfig) return cachedStageConfig;
    try {
      const { data, error } = await sb.storage.from(BUCKET).download(STAGE_CONFIG_PATH);
      if (error || !data) {
        cachedStageConfig = normalizeStageConfig(DEFAULT_STAGE_CONFIG);
        return cachedStageConfig;
      }
      cachedStageConfig = normalizeStageConfig(JSON.parse(await data.text()));
      return cachedStageConfig;
    } catch {
      cachedStageConfig = normalizeStageConfig(DEFAULT_STAGE_CONFIG);
      return cachedStageConfig;
    }
  }

  async function saveStageConfig(nextCfg) {
    const payload = normalizeStageConfig({ ...nextCfg, updated_at: new Date().toISOString() });
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(STAGE_CONFIG_PATH, Buffer.from(JSON.stringify(payload, null, 2)), {
        contentType: 'application/json',
        upsert: true,
      });
    if (error) throw new Error(`Could not save stage settings: ${error.message}`);
    cachedStageConfig = payload;
    return payload;
  }

  async function savePaymentQrConfig(nextConfig) {
    const payload = {
      registration_qr_url: nextConfig.registration_qr_url || '',
      seat_booking_qr_url: nextConfig.seat_booking_qr_url || '',
      upi_id: String(nextConfig.upi_id || 'mmetrgda@upi').trim(),
      updated_at: new Date().toISOString(),
    };
    const { error } = await sb.storage
      .from(BUCKET)
      .upload(QR_CONFIG_PATH, Buffer.from(JSON.stringify(payload, null, 2)), {
        contentType: 'application/json',
        upsert: true,
      });
    if (error) throw new Error(`Could not save QR settings: ${error.message}`);
    cachedQrConfig = payload;
    return payload;
  }

  function formatSeatBooking(b, parsedSeats = null) {
    const seats = parsedSeats || JSON.parse(b.seat_codes_json || '[]');
    const rawTxn = String(b.payment_txn_id || '');
    const isPending = b.payment_status !== 'cancelled' && rawTxn.startsWith(PENDING_TXN_PREFIX);
    const txnDisplay = isPending ? rawTxn.slice(PENDING_TXN_PREFIX.length) : rawTxn;
    const approval_state =
      b.payment_status === 'cancelled'
        ? 'cancelled'
        : isPending
          ? 'pending_approval'
          : 'confirmed';
    return {
      ...b,
      seats,
      approval_state,
      payment_txn_display: txnDisplay,
    };
  }

  async function ensureAdminAuthUser() {
    if (adminUserSynced) return;
    try {
      const { data: listed } = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
      const existing = listed?.users?.find(
        (u) => String(u.email || '').trim().toLowerCase() === ADMIN_EMAIL
      );
      if (existing) {
        await sb.auth.admin.updateUserById(existing.id, {
          password: ADMIN_PASSWORD,
          email_confirm: true,
          user_metadata: { role: 'admin' },
        });
      } else {
        await sb.auth.admin.createUser({
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
          email_confirm: true,
          user_metadata: { role: 'admin' },
        });
      }
      adminUserSynced = true;
    } catch (err) {
      console.warn('[SUPABASE] Could not sync fixed admin auth user:', err?.message || err);
    }
  }

  async function getSupabaseAuthStatus() {
    try {
      const res = await fetch(`${process.env.SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY },
      });
      const settings = await res.json().catch(() => ({}));
      return {
        supabase_enabled: true,
        email_otp_enabled: Boolean(settings?.external?.email ?? true),
        phone_otp_enabled: true,
        voter_auth_mode: 'supabase_db_mobile_otp',
        admin_email: ADMIN_EMAIL,
      };
    } catch {
      return {
        supabase_enabled: true,
        email_otp_enabled: true,
        phone_otp_enabled: true,
        voter_auth_mode: 'supabase_db_mobile_otp',
        admin_email: ADMIN_EMAIL,
      };
    }
  }

  async function ensureBucket() {
    const { data: buckets } = await sb.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET)) {
      await sb.storage.createBucket(BUCKET, { public: true });
    }
  }

  async function ensureSeatsForSeason(seasonId) {
    const { data: existingSeats, error } = await sb
      .from('seats')
      .select('id')
      .eq('season_id', seasonId)
      .limit(1);
    if (error) throw new Error(error.message);
    if (existingSeats && existingSeats.length > 0) return;

    const sectionRows = AUDITORIUM_LAYOUT_SPEC.map((sec, idx) => ({
      season_id: seasonId,
      code: sec.code,
      label: sec.label,
      price: sec.price,
      sort_order: idx + 1,
    }));
    const { error: secErr } = await sb.from('seat_sections').insert(sectionRows);
    if (secErr) throw new Error(secErr.message);

    const seatRows = [];
    let sort = 1;
    for (const sec of AUDITORIUM_LAYOUT_SPEC) {
      for (const r of sec.rows) {
        for (let num = r.from; num <= r.to; num += 1) {
          seatRows.push({
            season_id: seasonId,
            section_code: sec.code,
            row_label: r.row,
            seat_number: num,
            seat_code: `${sec.code}-${r.row}-${num}`,
            status: r.status,
            sort_order: sort++,
          });
        }
      }
    }
    const { error: seatErr } = await sb.from('seats').insert(seatRows);
    if (seatErr) throw new Error(seatErr.message);
  }

  async function initAndSeed() {
    schemaReady = false;
    await ensureBucket();
    const { data: existingCats, error: catErr } = await sb
      .from('categories')
      .select('id')
      .limit(1);
    if (catErr) {
      console.warn('[SUPABASE] Schema not ready yet:', catErr.message);
      return { ready: false, error: catErr.message };
    }

    if (!existingCats || existingCats.length === 0) {
      const catRows = TALENT_CATEGORIES.map((c, idx) => ({
        name: c.name,
        group_name: c.group_name,
        sort_order: idx + 1,
      }));
      const { error } = await sb.from('categories').insert(catRows);
      if (error) throw new Error(error.message);
    }

    const { data: existingSeasons, error: seasonErr } = await sb
      .from('seasons')
      .select('id')
      .limit(1);
    if (seasonErr) {
      console.warn('[SUPABASE] Schema not ready yet:', seasonErr.message);
      return { ready: false, error: seasonErr.message };
    }

    if (!existingSeasons || existingSeasons.length === 0) {
      const { data: insertedSeasons, error: sErr } = await sb
        .from('seasons')
        .insert([
          {
            season_number: 1,
            title: 'Rayagada Talented Awards — Season 1',
            subtitle: 'The Inaugural Celebration of Regional Art & Talent',
            status: 'completed',
            event_date: '2024-12-08',
            venue: 'Town Hall Auditorium, Rayagada, Odisha',
            description:
              'The historic inaugural edition hosted by Maa Majhighariani Entertainment Trust uniting regional film artists, folk performers, singers, and creators across Rayagada district.',
            registration_fee: 250,
            reg_start: '2024-10-15T00:00',
            reg_end: '2024-11-30T23:59',
            vote_start: '2024-10-15T00:00',
            vote_end: '2024-11-30T23:59',
            results_published: 0,
            is_current: 0,
          },
          {
            season_number: 2,
            title: 'Rayagada Talented Awards — Season 2',
            subtitle: 'Celebrating Culture, Creators & Tribal Heritage',
            status: 'completed',
            event_date: '2025-12-07',
            venue: 'Maa Majhighariani Cultural Ground, Rayagada, Odisha',
            description:
              'Season 2 expanded to 42 categories including digital creators, folk artists, and junior stars, honoring eminent personalities and spotlighting Kapadagunda and Idtal cultural heritage.',
            registration_fee: 300,
            reg_start: '2025-10-15T00:00',
            reg_end: '2025-11-30T23:59',
            vote_start: '2025-10-15T00:00',
            vote_end: '2025-11-30T23:59',
            results_published: 0,
            is_current: 0,
          },
          {
            season_number: 3,
            title: 'Rayagada Talented Awards — Season 3',
            subtitle: 'Grand Annual Edition · Celebrating 42 Talent Categories',
            status: 'completed',
            event_date: '2026-12-06',
            venue: 'Biju Patnaik Auditorium, Rayagada, Odisha',
            description:
              'Season 3 concluded at Biju Patnaik Auditorium, Rayagada with memorable folk, classical, and creative showcases. New registrations, seat bookings, and voting open when the organization announces the next season.',
            registration_fee: 399,
            reg_start: '2026-11-01T00:00',
            reg_end: '2026-12-06T23:59',
            vote_start: '2026-11-01T00:00',
            vote_end: '2026-12-06T23:59',
            results_published: 0,
            is_current: 1,
          },
        ])
        .select();
      if (sErr) throw new Error(sErr.message);

      const s1 = insertedSeasons.find((s) => s.season_number === 1);
      const s2 = insertedSeasons.find((s) => s.season_number === 2);
      const s3 = insertedSeasons.find((s) => s.season_number === 3);

      const galRows = [
        { season_id: s2.id, title: 'Founder Address — Santosh Kumar Bacha (Supreet)', caption: 'Managing Trustee & Founder addressing artists and dignitaries at Rayagada Talented Awards.', tag: 'Leadership', image_path: '/assets/founder.jpg' },
        { season_id: s1.id, title: 'Maa Majhighariani Entertainment Trust Official Emblem', caption: 'Official emblem of Maa Majhighariani Entertainment Trust (MMET), Rayagada.', tag: 'Trust Heritage', image_path: '/assets/mmet-logo.jpg' },
        { season_id: s2.id, title: 'Season 2 Cultural Preservation Charter', caption: 'Honoring hidden regional artists and promoting Kapadagunda & Idtal tribal heritage.', tag: 'Cultural Mission', image_path: '/assets/about-ref.jpg' },
        ...SEASON3_MEMORIES.map((m) => ({
          season_id: s3.id,
          title: m.title,
          caption: m.caption,
          tag: m.tag,
          image_path: m.image_path,
        })),
      ];
      await sb.from('gallery_images').insert(galRows);
    }

    await ensureAdminAuthUser();
    schemaReady = true;
    console.log('[SUPABASE] Connected & schema ready.');
    return { ready: true };
  }

  async function uploadFile(file, folder) {
    if (!file) return '';
    const rawBuffer = file.buffer || fs.readFileSync(file.path);
    const check = validateUploadedFile(file, rawBuffer);
    if (!check.ok) {
      if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      const err = new Error(check.error);
      err.status = 400;
      throw err;
    }
    const normalized = await normalizeImageUpload(rawBuffer, file.mimetype);
    const ext =
      normalized.ext ||
      path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') ||
      '.bin';
    const key = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const { error } = await sb.storage.from(BUCKET).upload(key, normalized.buffer, {
      contentType: normalized.mimeType || 'application/octet-stream',
      upsert: false,
    });
    if (file.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    if (error) throw new Error(`Storage upload failed: ${error.message}`);
    const { data } = sb.storage.from(BUCKET).getPublicUrl(key);
    return data.publicUrl;
  }

  function enrichSeason(season) {
    if (!season) return null;
    const regState = season.status === 'completed' ? 'closed' : getWindowState(season.reg_start, season.reg_end);
    const voteState =
      season.status === 'completed' || season.results_published
        ? 'closed'
        : getWindowState(season.vote_start, season.vote_end);
    return {
      ...season,
      registration_window_state: regState,
      voting_window_state: voteState,
      is_registration_open: regState === 'open',
      is_voting_open: voteState === 'open',
    };
  }

  async function createOtp(target, targetType) {
    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    await sb.from('otp_codes').update({ used: 1 }).eq('target', target).eq('target_type', targetType).eq('used', 0);
    await sb.from('otp_codes').insert({ target, target_type: targetType, code, expires_at: expiresAt });
    return { code, expiresAt };
  }

  async function verifyOtp(target, targetType, code) {
    const { data: rows } = await sb
      .from('otp_codes')
      .select('*')
      .eq('target', target)
      .eq('target_type', targetType)
      .eq('used', 0)
      .order('id', { ascending: false })
      .limit(1);

    const row = rows?.[0];
    if (!row) return { ok: false, error: 'Invalid or expired OTP code.' };
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await sb.from('otp_codes').update({ used: 1 }).eq('id', row.id);
      return { ok: false, error: 'OTP has expired. Please request a new one.' };
    }
    if (!safeEqual(row.code, String(code || '').trim())) {
      return { ok: false, error: 'Invalid OTP code.' };
    }
    await sb.from('otp_codes').update({ used: 1 }).eq('id', row.id);
    return { ok: true };
  }

  async function createSession(role, subjectId, identifier) {
    await sb.from('sessions').delete().lt('expires_at', new Date().toISOString());
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await sb.from('sessions').insert({ token, role, subject_id: subjectId, identifier, expires_at: expiresAt });
    return { token, expiresAt };
  }

  async function getSession(token) {
    if (!token) return null;
    const { data } = await sb.from('sessions').select('*').eq('token', token).maybeSingle();
    if (!data) return null;
    if (new Date(data.expires_at).getTime() < Date.now()) {
      await sb.from('sessions').delete().eq('token', token);
      return null;
    }
    return data;
  }

  return {
    isReady: () => schemaReady,
    initAndSeed,
    uploadFile,
    getSession,
    getSupabaseAuthStatus,

    async getMeta() {
      const [{ data: seasons }, { data: categories }, paymentQr, siteContent, stageConfig] = await Promise.all([
        sb.from('seasons').select('*').order('season_number', { ascending: false }),
        sb.from('categories').select('*').order('sort_order', { ascending: true }),
        getPaymentQrConfig(),
        getSiteContent(),
        getStageConfig(),
      ]);
      const enriched = (seasons || []).map(enrichSeason);
      const currentSeason = enriched.find((s) => s.is_current === 1) || enriched[0] || null;
      let current_participants = 0;
      let current_votes = 0;
      let featured_nominees = [];
      if (currentSeason) {
        const [pRes, vRes, featRes] = await Promise.all([
          sb
            .from('participants')
            .select('id', { count: 'exact' })
            .eq('season_id', currentSeason.id)
            .eq('payment_status', 'paid')
            .eq('approval_status', 'approved')
            .limit(1),
          sb.from('votes').select('id', { count: 'exact' }).eq('season_id', currentSeason.id).limit(1),
          sb
            .from('participants')
            .select('id, full_name, category_id, registration_code, passport_photo_path')
            .eq('season_id', currentSeason.id)
            .eq('payment_status', 'paid')
            .eq('approval_status', 'approved')
            .limit(6),
        ]);
        current_participants = pRes.count || 0;
        current_votes = vRes.count || 0;
        const cMap = new Map((categories || []).map((c) => [c.id, c.name]));
        featured_nominees = (featRes.data || []).map((p) => ({
          ...p,
          category_name: cMap.get(p.category_id) || '',
        }));
      }
      const wc = siteContent.website_content || DEFAULT_SITE_CONTENT.website_content;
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
        announcements: siteContent.announcements || [],
        ratings_summary: summarizeRatings(siteContent.ratings || []),
        notifications_status: await notifier.getPublicStatus(),
        featured_nominees,
        seasons: enriched,
        currentSeason,
        categories: categories || [],
        payment_qr: paymentQr,
        stage_config: stageConfig,
        stats: {
          total_categories: (categories || []).length,
          total_seasons: enriched.length,
          current_participants,
          current_votes,
        },
      };
    },

    async getSeasonResults(seasonId) {
      const { data: rawSeason } = await sb.from('seasons').select('*').eq('id', seasonId).maybeSingle();
      if (!rawSeason) return null;
      const [{ data: cats }, { data: winners }, { data: parts }, { data: votes }] = await Promise.all([
        sb.from('categories').select('*').order('sort_order'),
        sb.from('season_winners').select('*').eq('season_id', seasonId),
        sb
          .from('participants')
          .select('id, category_id, full_name, passport_photo_path, work_link, work_file_path, registration_code')
          .eq('season_id', seasonId)
          .eq('payment_status', 'paid')
          .eq('approval_status', 'approved'),
        sb.from('votes').select('participant_id').eq('season_id', seasonId),
      ]);

      const voteCounts = new Map();
      for (const v of votes || []) {
        voteCounts.set(v.participant_id, (voteCounts.get(v.participant_id) || 0) + 1);
      }
      const winnerMap = new Map((winners || []).map((w) => [w.category_id, w]));
      const byCat = new Map();
      for (const p of parts || []) {
        const list = byCat.get(p.category_id) || [];
        list.push({ ...p, vote_count: voteCounts.get(p.id) || 0 });
        byCat.set(p.category_id, list);
      }
      for (const list of byCat.values()) {
        list.sort((a, b) => b.vote_count - a.vote_count || a.id - b.id);
      }

      return {
        season: enrichSeason(rawSeason),
        results: (cats || []).map((cat) => {
          const nominees = byCat.get(cat.id) || [];
          return {
            category_id: cat.id,
            category_name: cat.name,
            group_name: cat.group_name,
            official_winner: winnerMap.get(cat.id) || null,
            nominees,
            leader: nominees[0] || null,
          };
        }),
      };
    },

    async createRegistration(fields, files) {
      const { data: season } = await sb.from('seasons').select('*').eq('id', Number(fields.season_id)).maybeSingle();
      if (!season) return { status: 404, error: 'Selected season not found.' };
      if (season.status === 'completed' || getWindowState(season.reg_start, season.reg_end) !== 'open') {
        return { status: 403, error: 'Online registration is currently closed for this season.' };
      }
      const { data: category } = await sb.from('categories').select('*').eq('id', Number(fields.category_id)).maybeSingle();
      if (!category) return { status: 400, error: 'Please select a valid talent category.' };

      const passportFile = files?.passport_photo?.[0];
      const workFile = files?.work_file?.[0];
      const cleanWorkLink = sanitizeText(fields.work_link || '', 500);
      if (cleanWorkLink && !isSafeHttpUrl(cleanWorkLink)) {
        return { status: 400, error: 'Work/performance link must start with http:// or https://.' };
      }
      if (!passportFile) return { status: 400, error: 'Passport-size photograph is required.' };
      if (!cleanWorkLink && !workFile) {
        return { status: 400, error: 'Please provide either a work/performance link or upload a performance file.' };
      }

      const [passportPath, workFilePath] = await Promise.all([
        uploadFile(passportFile, 'passports'),
        workFile ? uploadFile(workFile, 'works') : Promise.resolve(''),
      ]);

      const regCode = `RTA-S${season.season_number}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const { data: inserted, error } = await sb
        .from('participants')
        .insert({
          season_id: season.id,
          category_id: category.id,
          registration_code: regCode,
          full_name: sanitizeText(fields.full_name, 120),
          email: sanitizeText(fields.email, 160),
          whatsapp: sanitizeText(fields.whatsapp, 30),
          full_address: sanitizeText(fields.full_address, 300),
          work_link: cleanWorkLink,
          work_file_path: workFilePath,
          passport_photo_path: passportPath,
          payment_status: 'pending',
          payment_amount: season.registration_fee,
          approval_status: 'pending',
        })
        .select()
        .single();
      if (error) return { status: 500, error: error.message };

      const enrichedPart = {
        ...inserted,
        category_name: category.name,
        season_title: season.title,
        season_number: season.season_number,
      };
      void notifier.notifyRegistrationSubmitted(enrichedPart);

      return {
        status: 201,
        data: {
          participant: enrichedPart,
          fee_required: season.registration_fee,
          message: 'Details saved. Scan the official registration QR code to pay and submit for Admin approval.',
        },
      };
    },

    async payRegistration(id, { payment_method = 'UPI QR', payer_reference = '' }) {
      const { data: p } = await sb.from('participants').select('*').eq('id', id).maybeSingle();
      if (!p) return { status: 404, error: 'Registration record not found.' };
      const [{ data: season }, { data: category }] = await Promise.all([
        sb.from('seasons').select('*').eq('id', p.season_id).single(),
        sb.from('categories').select('*').eq('id', p.category_id).single(),
      ]);
      if (p.payment_status === 'paid' && p.approval_status === 'approved') {
        return {
          status: 200,
          data: {
            participant: { ...p, category_name: category.name, season_title: season.title, season_number: season.season_number },
            confirmation_state: 'confirmed',
            message: 'Payment approved! Your Rayagada Talented Awards registration is confirmed.',
          },
        };
      }
      const cleanRef = String(payer_reference || '').trim();
      if (!cleanRef || cleanRef.length < 4) {
        return {
          status: 400,
          error: 'Please pay using the official QR code and enter your valid UPI Transaction ID / UTR number.',
        };
      }
      const txnId = `${cleanRef} · REF-${Date.now().toString(36).toUpperCase()}`;
      const { data: updated, error } = await sb
        .from('participants')
        .update({
          payment_status: 'pending',
          approval_status: 'pending',
          payment_amount: season.registration_fee,
          payment_txn_id: txnId,
          payment_method: payment_method || 'UPI QR',
        })
        .eq('id', id)
        .select()
        .single();
      if (error) return { status: 500, error: error.message };
      return {
        status: 200,
        data: {
          participant: { ...updated, category_name: category.name, season_title: season.title, season_number: season.season_number },
          confirmation_state: 'pending_approval',
          message: 'Wait a second — payment submitted! Waiting for Administrator approval to confirm your registration.',
        },
      };
    },

    async getRegistrationStatus(code) {
      const clean = String(code || '').trim().toUpperCase();
      if (!clean) return { status: 400, error: 'Registration code is required.' };
      const { data: p } = await sb
        .from('participants')
        .select('*')
        .eq('registration_code', clean)
        .maybeSingle();
      if (!p) return { status: 404, error: 'Registration record not found.' };
      const [{ data: season }, { data: category }] = await Promise.all([
        sb.from('seasons').select('title, season_number').eq('id', p.season_id).single(),
        sb.from('categories').select('name').eq('id', p.category_id).single(),
      ]);
      const confirmation_state =
        p.payment_status === 'paid' && p.approval_status === 'approved'
          ? 'confirmed'
          : p.payment_status === 'failed' || p.approval_status === 'rejected'
            ? 'rejected'
            : p.payment_txn_id
              ? 'pending_approval'
              : 'unpaid';
      return {
        status: 200,
        data: {
          confirmation_state,
          participant: {
            id: p.id,
            season_id: p.season_id,
            category_id: p.category_id,
            registration_code: p.registration_code,
            full_name: p.full_name,
            email: maskEmail(p.email),
            whatsapp: maskPhone(p.whatsapp),
            passport_photo_path: p.passport_photo_path,
            payment_status: p.payment_status,
            payment_amount: p.payment_amount,
            payment_txn_id: maskTxnId(p.payment_txn_id),
            payment_method: p.payment_method,
            approval_status: p.approval_status,
            created_at: p.created_at,
            category_name: category?.name || '',
            season_title: season?.title || '',
            season_number: season?.season_number || '',
          },
        },
      };
    },

    async getSeasonNominees(seasonId, categoryId) {
      let query = sb
        .from('participants')
        .select('id, season_id, category_id, registration_code, full_name, work_link, work_file_path, passport_photo_path, created_at')
        .eq('season_id', seasonId)
        .eq('payment_status', 'paid')
        .eq('approval_status', 'approved');
      if (categoryId) query = query.eq('category_id', categoryId);

      const [{ data: parts }, { data: cats }, { data: votes }] = await Promise.all([
        query,
        sb.from('categories').select('*'),
        sb.from('votes').select('participant_id').eq('season_id', seasonId),
      ]);
      const catMap = new Map((cats || []).map((c) => [c.id, c]));
      const voteCounts = new Map();
      for (const v of votes || []) {
        voteCounts.set(v.participant_id, (voteCounts.get(v.participant_id) || 0) + 1);
      }

      const nominees = (parts || [])
        .map((p) => {
          const cat = catMap.get(p.category_id);
          return {
            ...p,
            category_name: cat?.name || '',
            group_name: cat?.group_name || '',
            sort_order: cat?.sort_order || 999,
            vote_count: voteCounts.get(p.id) || 0,
          };
        })
        .sort((a, b) => a.sort_order - b.sort_order || b.vote_count - a.vote_count || a.full_name.localeCompare(b.full_name));

      return { nominees };
    },

    async requestVoterOtp(full_name, phone) {
      const normalized = normalizePhone(phone);
      if (!isValidPhone(normalized)) return { status: 400, error: 'Please enter a valid 10-digit or +91 phone number.' };
      const { data: existing } = await sb.from('voters').select('*').eq('phone', normalized).maybeSingle();
      if (!existing && !String(full_name || '').trim()) {
        return { status: 400, error: 'Full name is required for new voter registration.' };
      }
      const { code, expiresAt } = await createOtp(normalized, 'voter_phone');
      console.log(`[SUPABASE VOTER OTP] Phone: ${normalized} | Code: ${code}`);
      const smsRes = await notifier.notifyVoterOtp(normalized, code);
      if (smsRes?.status !== 'sent') {
        return {
          status: 503,
          error: 'Unable to deliver SMS OTP right now. Please ensure mobile SMS service is active and try again shortly.',
        };
      }
      return {
        status: 200,
        data: {
          ok: true,
          phone: normalized,
          is_existing_voter: Boolean(existing),
          expires_at: expiresAt,
          sms_dispatched: true,
          auth_provider: 'supabase_db_mobile_otp',
        },
      };
    },

    async verifyVoterOtp(full_name, phone, otp) {
      const normalized = normalizePhone(phone);
      if (!isValidPhone(normalized)) return { status: 400, error: 'Invalid phone number.' };
      const check = await verifyOtp(normalized, 'voter_phone', otp);
      if (!check.ok) return { status: 400, error: check.error };

      let { data: voter } = await sb.from('voters').select('*').eq('phone', normalized).maybeSingle();
      if (!voter) {
        const { data: inserted, error: insErr } = await sb
          .from('voters')
          .insert({
            full_name: String(full_name || '').trim() || 'Verified Voter',
            phone: normalized,
            phone_verified: 1,
          })
          .select()
          .single();
        if (insErr) throw new Error(insErr.message);
        voter = inserted;
      } else if (String(full_name || '').trim() && voter.full_name !== full_name.trim()) {
        const { data: updated, error: updErr } = await sb
          .from('voters')
          .update({ full_name: full_name.trim(), phone_verified: 1 })
          .eq('id', voter.id)
          .select()
          .single();
        if (updErr) throw new Error(updErr.message);
        voter = updated;
      }
      const session = await createSession('voter', voter.id, normalized);
      return {
        status: 200,
        data: {
          token: session.token,
          voter,
          auth_provider: 'supabase_db_mobile_otp',
          message: 'Phone number verified & saved in Supabase! Your voter profile is active.',
        },
      };
    },

    async getVoterMe(session) {
      if (!session || session.role !== 'voter' || !session.subject_id) return { voter: null, history: [] };
      const { data: voter } = await sb.from('voters').select('*').eq('id', session.subject_id).maybeSingle();
      if (!voter) return { voter: null, history: [] };
      const [{ data: votes }, { data: seasons }, { data: cats }, { data: parts }] = await Promise.all([
        sb.from('votes').select('*').eq('voter_id', voter.id).order('created_at', { ascending: false }),
        sb.from('seasons').select('id, season_number, title'),
        sb.from('categories').select('id, name'),
        sb.from('participants').select('id, full_name, registration_code'),
      ]);
      const sMap = new Map((seasons || []).map((s) => [s.id, s]));
      const cMap = new Map((cats || []).map((c) => [c.id, c]));
      const pMap = new Map((parts || []).map((p) => [p.id, p]));
      const history = (votes || []).map((v) => ({
        ...v,
        season_number: sMap.get(v.season_id)?.season_number,
        season_title: sMap.get(v.season_id)?.title,
        category_name: cMap.get(v.category_id)?.name,
        candidate_name: pMap.get(v.participant_id)?.full_name,
        registration_code: pMap.get(v.participant_id)?.registration_code,
      }));
      return { voter, history };
    },

    async getVoterById(id) {
      const { data } = await sb.from('voters').select('*').eq('id', id).maybeSingle();
      return data;
    },

    async logoutSession(token) {
      if (token) await sb.from('sessions').delete().eq('token', token);
      return { ok: true };
    },

    async castVote(voter, seasonId, participantId) {
      const { data: season } = await sb.from('seasons').select('*').eq('id', Number(seasonId)).maybeSingle();
      if (!season) return { status: 404, error: 'Season not found.' };
      if (season.status === 'completed' || season.results_published || getWindowState(season.vote_start, season.vote_end) !== 'open') {
        return { status: 403, error: 'Public voting is currently closed for this season.' };
      }
      const { data: participant } = await sb
        .from('participants')
        .select('*')
        .eq('id', Number(participantId))
        .eq('season_id', season.id)
        .eq('payment_status', 'paid')
        .eq('approval_status', 'approved')
        .maybeSingle();
      if (!participant) return { status: 404, error: 'Eligible candidate not found for this season.' };

      const { data: category } = await sb.from('categories').select('name').eq('id', participant.category_id).single();
      const { error } = await sb.from('votes').insert({
        season_id: season.id,
        voter_id: voter.id,
        category_id: participant.category_id,
        participant_id: participant.id,
      });
      if (error) {
        if (error.code === '23505') {
          return {
            status: 409,
            error: `You have already voted in "${category.name}" for this season. One vote per category is allowed.`,
          };
        }
        return { status: 500, error: error.message };
      }
      return {
        status: 201,
        data: {
          ok: true,
          category_id: participant.category_id,
          category_name: category.name,
          participant_id: participant.id,
          candidate_name: participant.full_name,
          message: `Vote recorded for ${participant.full_name} in ${category.name}!`,
        },
      };
    },

    async updateVoterProfile(voter, { full_name }) {
      const cleanName = String(full_name || '').trim();
      if (cleanName.length < 2) return { status: 400, error: 'Full name must be at least 2 characters.' };
      const { data: updated, error } = await sb
        .from('voters')
        .update({ full_name: cleanName })
        .eq('id', voter.id)
        .select()
        .single();
      if (error) return { status: 500, error: error.message };
      return { status: 200, data: { voter: updated, message: 'Voter profile updated successfully.' } };
    },

    async submitRating({ reviewer_name, contact, stars, comment }) {
      const cleanName = String(reviewer_name || '').trim();
      const cleanContact = String(contact || '').trim().toLowerCase();
      const cleanComment = String(comment || '').trim();
      const numStars = Number(stars);
      if (cleanName.length < 2) return { status: 400, error: 'Please enter your name.' };
      if (!cleanContact || cleanContact.length < 5) {
        return { status: 400, error: 'Please enter a valid mobile number or email to prevent duplicate ratings.' };
      }
      if (!Number.isInteger(numStars) || numStars < 1 || numStars > 5) {
        return { status: 400, error: 'Rating must be between 1 and 5 stars.' };
      }
      const contactKey = /^\+?\d[\d\s-]{8,}$/.test(cleanContact)
        ? normalizePhone(cleanContact)
        : cleanContact;
      const content = await getSiteContent();
      const duplicate = (content.ratings || []).find((r) => r.contact_key === contactKey);
      if (duplicate) {
        return { status: 409, error: 'You have already submitted a rating with this phone/email.' };
      }
      const item = {
        id: `rat-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        reviewer_name: cleanName,
        contact_key: contactKey,
        stars: numStars,
        comment: cleanComment.slice(0, 500),
        created_at: new Date().toISOString(),
      };
      const next = { ...content, ratings: [item, ...(content.ratings || [])] };
      await saveSiteContent(next);
      return {
        status: 201,
        data: {
          ok: true,
          ratings_summary: summarizeRatings(next.ratings),
          message: 'Thank you for rating Rayagada Talented Awards!',
        },
      };
    },

    async getGallery(seasonId, includeAll = false) {
      let query = sb.from('gallery_images').select('*').order('created_at', { ascending: false }).order('id', { ascending: false });
      if (seasonId) query = query.eq('season_id', seasonId);
      const [{ data: images }, { data: seasons }, galMeta] = await Promise.all([
        query,
        sb.from('seasons').select('id, season_number, title'),
        getGalleryMeta(),
      ]);
      const sMap = new Map((seasons || []).map((s) => [s.id, s]));
      const mapped = (images || []).map((g) => {
        const metaInfo = galMeta[String(g.id)] || {};
        return {
          ...g,
          approval_status: metaInfo.approval_status || 'approved',
          uploaded_by: metaInfo.uploaded_by || 'Administrator',
          season_number: sMap.get(g.season_id)?.season_number || null,
          season_title: sMap.get(g.season_id)?.title || null,
        };
      });
      return {
        images: includeAll ? mapped : mapped.filter((x) => x.approval_status === 'approved'),
      };
    },

    async submitPublicGalleryImage(fields, file) {
      if (!file) return { status: 400, error: 'Image file is required.' };
      const title = String(fields.title || '').trim();
      const uploader = String(fields.uploaded_by || '').trim();
      if (!title || !uploader) {
        return { status: 400, error: 'Photo title and your name are required.' };
      }
      const imagePath = await uploadFile(file, 'gallery');
      const { data: item, error } = await sb
        .from('gallery_images')
        .insert({
          season_id: fields.season_id ? Number(fields.season_id) : null,
          title,
          caption: String(fields.caption || '').trim(),
          tag: String(fields.tag || 'Community').trim(),
          image_path: imagePath,
        })
        .select()
        .single();
      if (error) return { status: 400, error: error.message };
      const galMeta = await getGalleryMeta();
      galMeta[String(item.id)] = {
        approval_status: 'pending',
        uploaded_by: uploader,
      };
      await saveGalleryMeta(galMeta);
      return {
        status: 201,
        data: {
          ok: true,
          image: { ...item, approval_status: 'pending', uploaded_by: uploader },
          message: 'Photo uploaded! It will appear in the public gallery after Admin approval.',
        },
      };
    },

    async createContactMessage({ name, email, phone = '', subject = '', message }) {
      const { error } = await sb.from('contact_messages').insert({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      if (error) throw new Error(error.message);
      void notifier.notifyContactInquiry({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      return { ok: true, message: 'Thank you! Your message has been sent to Maa Majhighariani Entertainment Trust.' };
    },

    async loginAdmin(email, password) {
      const clean = String(email || '').trim().toLowerCase();
      const rawPassword = String(password || '');
      if (!clean || !rawPassword) {
        return { status: 400, error: 'Admin email and password are required.' };
      }
      if (clean !== ADMIN_EMAIL) {
        return {
          status: 403,
          error: `Unauthorized email. Only the fixed administrator (${ADMIN_EMAIL}) can access Admin Login.`,
        };
      }
      await ensureAdminAuthUser();
      const { data: authData, error: authErr } = await sbAuth.auth.signInWithPassword({
        email: clean,
        password: rawPassword,
      });
      if (authErr || !authData?.user || !safeEqual(rawPassword, ADMIN_PASSWORD)) {
        return { status: 401, error: 'Invalid administrator email or password.' };
      }
      const session = await createSession('admin', null, clean);
      return {
        status: 200,
        data: {
          token: session.token,
          admin: { email: clean, auth_provider: 'supabase_password' },
          message: 'Administrator authenticated successfully via Supabase Auth.',
        },
      };
    },

    async requestAdminOtp(email, redirectTo = '') {
      const clean = String(email || '').trim().toLowerCase();
      if (!clean) return { status: 400, error: 'Admin email is required.' };
      if (clean !== ADMIN_EMAIL) {
        return { status: 403, error: `Unauthorized email. Only the registered administrator (${ADMIN_EMAIL}) can access Admin Login.` };
      }
      const safeRedirect = redirectTo && isSafeRedirectUrl(redirectTo) ? redirectTo : undefined;
      const { error } = await sbAuth.auth.signInWithOtp({
        email: clean,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: safeRedirect,
          data: { role: 'admin' },
        },
      });
      if (error) {
        return { status: 400, error: `Supabase Email OTP error: ${error.message}` };
      }
      return {
        status: 200,
        data: { ok: true, email: clean, auth_provider: 'supabase_email_otp' },
      };
    },

    async verifyAdminOtp(email, otp) {
      const clean = String(email || '').trim().toLowerCase();
      if (clean !== ADMIN_EMAIL) return { status: 403, error: 'Unauthorized admin email.' };
      const cleanOtp = String(otp || '').trim();
      if (!cleanOtp) return { status: 400, error: 'Please enter the OTP code from your email.' };

      const { data: authData, error: authErr } = await sbAuth.auth.verifyOtp({
        email: clean,
        token: cleanOtp,
        type: 'email',
      });
      if (authErr || !authData?.user) {
        return { status: 400, error: authErr?.message || 'Invalid or expired Supabase Email OTP.' };
      }
      if (String(authData.user.email || '').toLowerCase() !== ADMIN_EMAIL) {
        return { status: 403, error: 'Unauthorized admin email.' };
      }
      const session = await createSession('admin', null, clean);
      return {
        status: 200,
        data: {
          token: session.token,
          admin: { email: clean, auth_provider: 'supabase_email_otp' },
          message: 'Admin authenticated successfully via Supabase Auth.',
        },
      };
    },

    async exchangeAdminSupabaseToken(accessToken) {
      const jwt = String(accessToken || '').trim();
      if (!jwt) return { status: 400, error: 'Missing Supabase access token.' };
      const { data: userData, error } = await sbAuth.auth.getUser(jwt);
      if (error || !userData?.user?.email) {
        return { status: 401, error: error?.message || 'Invalid or expired Supabase session link.' };
      }
      const clean = String(userData.user.email).trim().toLowerCase();
      if (clean !== ADMIN_EMAIL) {
        return { status: 403, error: `Unauthorized email (${clean}). Only ${ADMIN_EMAIL} can access Admin Login.` };
      }
      const session = await createSession('admin', null, clean);
      return {
        status: 200,
        data: {
          token: session.token,
          admin: { email: clean, auth_provider: 'supabase_email_link' },
          message: 'Admin authenticated successfully via Supabase Email link.',
        },
      };
    },

    async getAdminOverview() {
      const [{ data: seasons }, { data: parts }, { data: cats }, { data: votes }, { data: messages }, { data: voters }, siteContent] =
        await Promise.all([
          sb.from('seasons').select('*').order('season_number', { ascending: false }),
          sb.from('participants').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }),
          sb.from('categories').select('*').order('sort_order', { ascending: true }),
          sb.from('votes').select('participant_id'),
          sb.from('contact_messages').select('*').order('created_at', { ascending: false }),
          sb.from('voters').select('id, full_name, phone, phone_verified, created_at').order('created_at', { ascending: false }),
          getSiteContent(),
        ]);
      const sMap = new Map((seasons || []).map((s) => [s.id, s]));
      const cMap = new Map((cats || []).map((c) => [c.id, c.name]));
      const vMap = new Map();
      for (const v of votes || []) vMap.set(v.participant_id, (vMap.get(v.participant_id) || 0) + 1);

      return {
        seasons: (seasons || []).map(enrichSeason),
        categories: cats || [],
        participants: (parts || []).map((p) => ({
          ...p,
          category_name: cMap.get(p.category_id) || '',
          season_number: sMap.get(p.season_id)?.season_number,
          season_title: sMap.get(p.season_id)?.title,
          vote_count: vMap.get(p.id) || 0,
        })),
        voters: voters || [],
        voters_count: (voters || []).length,
        messages: messages || [],
        announcements: siteContent.announcements || [],
        ratings: siteContent.ratings || [],
        ratings_summary: summarizeRatings(siteContent.ratings || []),
        website_content: siteContent.website_content || DEFAULT_SITE_CONTENT.website_content,
      };
    },

    async toggleVoterVerified(id, phone_verified) {
      const val = phone_verified ? 1 : 0;
      const { data: updated, error } = await sb
        .from('voters')
        .update({ phone_verified: val })
        .eq('id', id)
        .select()
        .single();
      if (error) return { status: 400, error: error.message };
      return { status: 200, data: { ok: true, voter: updated } };
    },

    async createCategory({ name, group_name }) {
      const cleanName = String(name || '').trim();
      const cleanGroup = String(group_name || '').trim() || 'Special Categories';
      if (!cleanName) return { status: 400, error: 'Category name is required.' };
      const { data: existing } = await sb.from('categories').select('sort_order').order('sort_order', { ascending: false }).limit(1);
      const nextSort = (existing?.[0]?.sort_order || 42) + 1;
      const { data: created, error } = await sb
        .from('categories')
        .insert({ name: cleanName, group_name: cleanGroup, sort_order: nextSort })
        .select()
        .single();
      if (error) return { status: 400, error: error.message };
      return { status: 201, data: { ok: true, category: created, message: `Category "${cleanName}" added.` } };
    },

    async deleteCategory(id) {
      const { count } = await sb.from('participants').select('id', { count: 'exact' }).eq('category_id', id).limit(1);
      if ((count || 0) > 0) {
        return { status: 409, error: 'Cannot delete a category that already has participant registrations.' };
      }
      const { error } = await sb.from('categories').delete().eq('id', id);
      if (error) return { status: 400, error: error.message };
      return { status: 200, data: { ok: true, message: 'Category removed.' } };
    },

    async addAnnouncement({ title, message, tag = 'Official', broadcast = false }) {
      const t = String(title || '').trim();
      const m = String(message || '').trim();
      if (!t || !m) return { status: 400, error: 'Announcement title and message are required.' };
      const content = await getSiteContent();
      const item = {
        id: `ann-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        title: t,
        message: m,
        tag: String(tag || 'Official').trim(),
        created_at: new Date().toISOString(),
      };
      const next = { ...content, announcements: [item, ...(content.announcements || [])] };
      await saveSiteContent(next);
      let broadcastStats = null;
      if (broadcast) {
        const [{ data: parts }, { data: voters }] = await Promise.all([
          sb.from('participants').select('email, whatsapp'),
          sb.from('voters').select('phone'),
        ]);
        broadcastStats = await notifier.notifyAnnouncementPublished(item, {
          broadcastEmails: (parts || []).map((p) => p.email),
          broadcastPhones: [...(parts || []).map((p) => p.whatsapp), ...(voters || []).map((v) => v.phone)],
        });
      } else {
        await notifier.notifyAnnouncementPublished(item);
      }
      return { status: 201, data: { ok: true, announcement: item, broadcast: broadcastStats, message: 'Announcement published.' } };
    },

    async deleteAnnouncement(id) {
      const content = await getSiteContent();
      const next = {
        ...content,
        announcements: (content.announcements || []).filter((a) => a.id !== id),
      };
      await saveSiteContent(next);
      return { status: 200, data: { ok: true, message: 'Announcement deleted.' } };
    },

    async deleteRating(id) {
      const content = await getSiteContent();
      const next = {
        ...content,
        ratings: (content.ratings || []).filter((r) => r.id !== id),
      };
      await saveSiteContent(next);
      return { status: 200, data: { ok: true, message: 'Rating removed.' } };
    },

    async updateWebsiteContent(fields) {
      const content = await getSiteContent();
      const cur = content.website_content || DEFAULT_SITE_CONTENT.website_content;
      const nextContent = {
        hero_subtitle: String(fields.hero_subtitle ?? cur.hero_subtitle).trim(),
        season_banner_note: String(fields.season_banner_note ?? cur.season_banner_note).trim(),
        contact_phone: String(fields.contact_phone ?? cur.contact_phone).trim(),
        contact_email: String(fields.contact_email ?? cur.contact_email).trim(),
        contact_address: String(fields.contact_address ?? cur.contact_address).trim(),
      };
      const saved = await saveSiteContent({ ...content, website_content: nextContent });
      return { status: 200, data: { ok: true, website_content: saved.website_content, message: 'Website content updated.' } };
    },

    async updateGalleryItem(id, { title, caption, tag, season_id, approval_status }) {
      const { data: existing } = await sb.from('gallery_images').select('*').eq('id', id).maybeSingle();
      if (!existing) return { status: 404, error: 'Gallery item not found.' };
      const { data: updated, error } = await sb
        .from('gallery_images')
        .update({
          title: title !== undefined ? String(title).trim() : existing.title,
          caption: caption !== undefined ? String(caption).trim() : existing.caption,
          tag: tag !== undefined ? String(tag).trim() : existing.tag,
          season_id: season_id !== undefined ? (season_id ? Number(season_id) : null) : existing.season_id,
        })
        .eq('id', id)
        .select()
        .single();
      if (error) return { status: 400, error: error.message };
      if (approval_status && ['approved', 'pending', 'rejected'].includes(approval_status)) {
        const galMeta = await getGalleryMeta();
        galMeta[String(id)] = {
          ...(galMeta[String(id)] || {}),
          approval_status,
        };
        await saveGalleryMeta(galMeta);
      }
      return { status: 200, data: { ok: true, image: updated, message: 'Gallery photo updated.' } };
    },

    async createSeason(body) {
      const isCurrent = Boolean(body.is_current ?? true);
      if (isCurrent) {
        await sb.from('seasons').update({ is_current: 0 }).neq('id', 0);
      }
      const { data: created, error } = await sb
        .from('seasons')
        .insert({
          season_number: Number(body.season_number),
          title: body.title.trim(),
          subtitle: (body.subtitle || '').trim(),
          status: body.status || 'upcoming',
          event_date: body.event_date,
          venue: body.venue.trim(),
          description: (body.description || '').trim(),
          registration_fee: Number(body.registration_fee || 399),
          reg_start: body.reg_start,
          reg_end: body.reg_end,
          vote_start: body.vote_start || body.reg_start,
          vote_end: body.vote_end || body.reg_end,
          is_current: isCurrent ? 1 : 0,
        })
        .select()
        .single();
      if (error) return { status: 400, error: error.message };
      await ensureSeatsForSeason(created.id);
      return { status: 201, data: { season: enrichSeason(created), message: 'New season created successfully.' } };
    },

    async updateSeason(id, body) {
      const { data: existing } = await sb.from('seasons').select('*').eq('id', id).maybeSingle();
      if (!existing) return { status: 404, error: 'Season not found.' };
      const isCurrent = body.is_current !== undefined ? Boolean(body.is_current) : Boolean(existing.is_current);
      if (isCurrent) {
        await sb.from('seasons').update({ is_current: 0 }).neq('id', id);
      }
      const nextStatus = body.status ?? existing.status;
      const { data: updated, error } = await sb
        .from('seasons')
        .update({
          title: (body.title ?? existing.title).trim(),
          subtitle: (body.subtitle ?? existing.subtitle).trim(),
          status: nextStatus,
          event_date: body.event_date ?? existing.event_date,
          venue: (body.venue ?? existing.venue).trim(),
          description: (body.description ?? existing.description).trim(),
          registration_fee: Number(body.registration_fee ?? existing.registration_fee),
          reg_start: body.reg_start ?? existing.reg_start,
          reg_end: body.reg_end ?? existing.reg_end,
          vote_start: body.vote_start ?? existing.vote_start,
          vote_end: body.vote_end ?? existing.vote_end,
          is_current: isCurrent ? 1 : 0,
          results_published: nextStatus === 'completed' ? existing.results_published : 0,
        })
        .eq('id', id)
        .select()
        .single();
      if (error) return { status: 400, error: error.message };
      return { status: 200, data: { season: enrichSeason(updated), message: 'Season updated successfully.' } };
    },

    async updateParticipantStatus(id, approval_status) {
      await sb.from('participants').update({ approval_status }).eq('id', id);
      return { ok: true, approval_status };
    },

    async reviewParticipantPayment(id, approve) {
      const { data: p } = await sb.from('participants').select('*').eq('id', id).maybeSingle();
      if (!p) return { status: 404, error: 'Participant not found.' };
      const patch = approve
        ? {
            payment_status: 'paid',
            approval_status: 'approved',
            payment_txn_id: p.payment_txn_id || `ADMIN-APPROVED-${Date.now().toString(36).toUpperCase()}`,
          }
        : {
            payment_status: 'failed',
            approval_status: 'rejected',
          };
      const { data: updated, error } = await sb
        .from('participants')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) return { status: 500, error: error.message };
      void notifier.notifyParticipantReviewed(updated, approve);
      return {
        status: 200,
        data: {
          ok: true,
          participant: updated,
          message: approve
            ? `Payment approved & registration confirmed for ${updated.full_name} (${updated.registration_code}).`
            : `Payment rejected for ${updated.full_name}.`,
        },
      };
    },

    async getPaymentQr() {
      return await getPaymentQrConfig();
    },

    async uploadPaymentQr({ qr_type, upi_id }, file) {
      const current = await getPaymentQrConfig();
      const next = { ...current };
      if (upi_id !== undefined) {
        next.upi_id = String(upi_id || '').trim() || 'mmetrgda@upi';
      }
      if (file) {
        const url = await uploadFile(file, 'qr');
        if (qr_type === 'registration') next.registration_qr_url = url;
        else if (qr_type === 'seat_booking') next.seat_booking_qr_url = url;
        else return { status: 400, error: 'Invalid qr_type (use registration or seat_booking).' };
      }
      const saved = await savePaymentQrConfig(next);
      return {
        status: 200,
        data: {
          ok: true,
          payment_qr: saved,
          message: file ? 'Official QR code image uploaded and published!' : 'Payment UPI details updated.',
        },
      };
    },

    async clearPaymentQr(qr_type) {
      const current = await getPaymentQrConfig();
      const next = { ...current };
      if (qr_type === 'registration') next.registration_qr_url = '';
      else if (qr_type === 'seat_booking') next.seat_booking_qr_url = '';
      else return { status: 400, error: 'Invalid qr_type.' };
      const saved = await savePaymentQrConfig(next);
      return { status: 200, data: { ok: true, payment_qr: saved, message: 'QR code removed.' } };
    },

    async finalizeSeasonWinners(seasonId) {
      const { data: season } = await sb.from('seasons').select('*').eq('id', seasonId).maybeSingle();
      if (!season) return { status: 404, error: 'Season not found.' };
      const [{ data: cats }, { data: parts }, { data: votes }] = await Promise.all([
        sb.from('categories').select('*').order('sort_order'),
        sb.from('participants').select('*').eq('season_id', seasonId).eq('payment_status', 'paid').eq('approval_status', 'approved'),
        sb.from('votes').select('participant_id').eq('season_id', seasonId),
      ]);
      const vMap = new Map();
      for (const v of votes || []) vMap.set(v.participant_id, (vMap.get(v.participant_id) || 0) + 1);

      const upsertRows = [];
      for (const cat of cats || []) {
        const contenders = (parts || [])
          .filter((p) => p.category_id === cat.id)
          .map((p) => ({ ...p, vote_count: vMap.get(p.id) || 0 }))
          .sort((a, b) => b.vote_count - a.vote_count || new Date(a.created_at) - new Date(b.created_at));
        if (contenders.length > 0) {
          const top = contenders[0];
          upsertRows.push({
            season_id: seasonId,
            category_id: cat.id,
            participant_id: top.id,
            winner_name: top.full_name,
            winner_photo_path: top.passport_photo_path || '',
            vote_count: top.vote_count,
          });
        }
      }
      if (upsertRows.length > 0) {
        await sb.from('season_winners').upsert(upsertRows, { onConflict: 'season_id,category_id' });
      }
      await sb.from('seasons').update({ results_published: 1, status: 'completed' }).eq('id', seasonId);
      return {
        status: 200,
        data: {
          ok: true,
          winners_count: upsertRows.length,
          message: `Season ${season.season_number} results finalized! Winners selected by highest votes across ${upsertRows.length} active categories.`,
        },
      };
    },

    async addGalleryImage(fields, file) {
      const imagePath = await uploadFile(file, 'gallery');
      const { data: item, error } = await sb
        .from('gallery_images')
        .insert({
          season_id: fields.season_id ? Number(fields.season_id) : null,
          title: fields.title.trim(),
          caption: (fields.caption || '').trim(),
          tag: (fields.tag || 'Event').trim(),
          image_path: imagePath,
        })
        .select()
        .single();
      if (error) return { status: 400, error: error.message };
      return { status: 201, data: { image: item, message: 'Gallery photo uploaded.' } };
    },

    async deleteGalleryImage(id) {
      const { data: existing } = await sb.from('gallery_images').select('*').eq('id', id).maybeSingle();
      if (!existing) return { status: 404, error: 'Gallery item not found.' };
      await sb.from('gallery_images').delete().eq('id', id);
      const galMeta = await getGalleryMeta();
      if (galMeta[String(id)]) {
        delete galMeta[String(id)];
        await saveGalleryMeta(galMeta).catch(() => {});
      }
      const marker = `/storage/v1/object/public/${BUCKET}/`;
      if (existing.image_path?.includes(marker)) {
        const key = existing.image_path.split(marker)[1];
        if (key) await sb.storage.from(BUCKET).remove([key]);
      }
      return { status: 200, data: { ok: true } };
    },

    async getSeasonSeats(seasonId, holderId = '') {
      const { data: rawSeason } = await sb.from('seasons').select('*').eq('id', seasonId).maybeSingle();
      if (!rawSeason) return null;
      await ensureSeatsForSeason(seasonId);
      const [{ data: sections }, { data: seats }, stageConfig] = await Promise.all([
        sb.from('seat_sections').select('*').eq('season_id', seasonId).order('sort_order'),
        sb.from('seats').select('*').eq('season_id', seasonId).order('sort_order'),
        getStageConfig(),
      ]);
      const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);
      const secMap = new Map((sections || []).map((s) => [s.code, s]));
      const baseSeats = (seats || []).map((s) => ({
        ...s,
        section_label: secMap.get(s.section_code)?.label || s.section_code,
        price: secMap.get(s.section_code)?.price ?? 199,
      }));
      const enrichedSeats = enrichSeatsWithLocks(baseSeats, seasonId, holderId, unavailableSet);
      const available = enrichedSeats.filter((s) => s.effective_status === 'available' || s.effective_status === 'held_by_me').length;
      const reserved = enrichedSeats.filter((s) => s.effective_status === 'reserved').length;
      const unavailable = enrichedSeats.filter((s) => s.effective_status === 'unavailable').length;
      const booked = enrichedSeats.filter((s) => s.effective_status === 'booked').length;
      return {
        season: enrichSeason(rawSeason),
        sections: sections || [],
        seats: enrichedSeats,
        stage_config: stageConfig,
        summary: {
          total: enrichedSeats.length,
          available,
          booked,
          reserved,
          unavailable,
        },
      };
    },

    async lockSeasonSeats(seasonId, { seat_codes = [], holder_id = '' } = {}) {
      const { data: season } = await sb.from('seasons').select('*').eq('id', seasonId).maybeSingle();
      if (!season) return { status: 404, error: 'Season not found.' };
      if (season.status === 'completed' || getWindowState(season.reg_start, season.reg_end) !== 'open') {
        return { status: 403, error: 'Auditorium seat booking is currently closed.' };
      }
      await ensureSeatsForSeason(seasonId);
      const [{ data: seats }, stageConfig] = await Promise.all([
        sb.from('seats').select('seat_code, status').eq('season_id', seasonId),
        getStageConfig(),
      ]);
      const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);
      const blocked = new Set(
        (seats || [])
          .filter((s) => s.status !== 'available' || unavailableSet.has(s.seat_code))
          .map((s) => s.seat_code)
      );
      const res = syncSeatHolds({
        seasonId,
        seatCodes: seat_codes,
        holderId: holder_id,
        unavailableOrBookedSet: blocked,
      });
      if (!res.ok) return { status: res.status || 409, error: res.error };
      return { status: 200, data: res };
    },

    async updateStageConfig(body = {}, posterFile = null) {
      const cur = await getStageConfig();
      let ledPosterUrl = body.clear_poster === 'true' || body.clear_poster === true ? '' : cur.led_poster_url;
      if (posterFile) {
        const up = await uploadFile(posterFile, 'stage');
        if (up) ledPosterUrl = up;
      } else if (body.led_poster_url !== undefined) {
        const cleanUrl = String(body.led_poster_url || '').trim();
        if (!cleanUrl || isSafeHttpUrl(cleanUrl)) ledPosterUrl = cleanUrl;
      }
      const next = await saveStageConfig({
        ...cur,
        event_preset: body.event_preset ?? cur.event_preset,
        event_title: body.event_title ?? cur.event_title,
        event_subtitle: body.event_subtitle ?? cur.event_subtitle,
        event_date_label: body.event_date_label ?? cur.event_date_label,
        decoration_theme: body.decoration_theme ?? cur.decoration_theme,
        lighting_mood: body.lighting_mood ?? cur.lighting_mood,
        led_poster_url: ledPosterUrl,
      });
      return { status: 200, data: { stage_config: next, message: '3D Auditorium stage event updated!' } };
    },

    async bookSeats(seasonId, body) {
      const { data: season } = await sb.from('seasons').select('*').eq('id', seasonId).maybeSingle();
      if (!season) return { status: 404, error: 'Season not found.' };
      if (season.status === 'completed' || getWindowState(season.reg_start, season.reg_end) !== 'open') {
        return { status: 403, error: 'Auditorium seat booking is currently closed. Wait for the next active season.' };
      }

      const uniqueCodes = [...new Set((body.seat_codes || []).map((c) => String(c).trim()))];
      const normalizedWa = normalizePhone(body.whatsapp);
      if (!isValidPhone(normalizedWa)) {
        return { status: 400, error: 'Please enter a valid 10-digit or +91 WhatsApp number.' };
      }
      const ref = String(body.payer_reference || '').trim();
      if (!ref || ref.length < 4) {
        return {
          status: 400,
          error: 'Please pay via the official seat booking QR code and enter your UPI Transaction ID / UTR number.',
        };
      }

      await ensureSeatsForSeason(seasonId);
      const [{ data: selectedRows }, { data: sections }, stageConfig] = await Promise.all([
        sb.from('seats').select('*').eq('season_id', seasonId).in('seat_code', uniqueCodes),
        sb.from('seat_sections').select('*').eq('season_id', seasonId),
        getStageConfig(),
      ]);

      if ((selectedRows || []).length !== uniqueCodes.length) {
        return { status: 404, error: 'One or more selected seats do not exist.' };
      }
      const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);
      const secMap = new Map((sections || []).map((s) => [s.code, s]));
      const unavailable = selectedRows.filter((s) => s.status !== 'available' || unavailableSet.has(s.seat_code));
      if (unavailable.length > 0) {
        const labels = unavailable.map((s) => `${secMap.get(s.section_code)?.label || s.section_code} ${s.row_label}-${s.seat_number}`).join(', ');
        return { status: 409, error: `Seat(s) not available (already booked/disabled): ${labels}. Please choose green available seats.` };
      }

      const lockConflicts = checkBookingLockConflicts(seasonId, uniqueCodes, body.holder_id || '');
      if (lockConflicts.length > 0) {
        return { status: 409, error: `Seat(s) temporarily reserved by another user: ${lockConflicts.join(', ')}. Please select other green seats.` };
      }

      const displaySeats = selectedRows.map((s) => {
        const sec = secMap.get(s.section_code);
        return {
          seat_code: s.seat_code,
          section_label: sec?.label || s.section_code,
          row_label: s.row_label,
          seat_number: s.seat_number,
          price: sec?.price ?? 199,
        };
      });
      const totalAmount = displaySeats.reduce((sum, s) => sum + Number(s.price), 0);
      const bookingCode = `SEAT-S${season.season_number}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const txnId = `${PENDING_TXN_PREFIX}${ref} · REF-${Date.now().toString(36).toUpperCase()}`;

      const { data: booking, error: bErr } = await sb
        .from('seat_bookings')
        .insert({
          season_id: seasonId,
          booking_code: bookingCode,
          booker_name: String(body.booker_name).trim(),
          whatsapp: normalizedWa,
          email: String(body.email || '').trim(),
          seat_codes_json: JSON.stringify(displaySeats),
          seat_count: displaySeats.length,
          total_amount: totalAmount,
          payment_method: body.payment_method || 'UPI QR',
          payment_txn_id: txnId,
          payment_status: 'paid',
        })
        .select()
        .single();
      if (bErr) return { status: 500, error: bErr.message };

      const { data: updatedSeats, error: uErr } = await sb
        .from('seats')
        .update({ status: 'booked', booking_id: booking.id })
        .eq('season_id', seasonId)
        .eq('status', 'available')
        .in('seat_code', uniqueCodes)
        .select();

      if (uErr || (updatedSeats || []).length !== uniqueCodes.length) {
        await sb.from('seats').update({ status: 'available', booking_id: null }).eq('booking_id', booking.id);
        await sb.from('seat_bookings').delete().eq('id', booking.id);
        return { status: 409, error: 'One or more seats were just booked by someone else. Please refresh and pick green seats.' };
      }

      releaseSeatHolds(seasonId, uniqueCodes, body.holder_id || '');
      const formattedBooking = formatSeatBooking(booking, displaySeats);
      void notifier.notifySeatBookingSubmitted({ ...formattedBooking, email: String(body.email || '').trim() }, displaySeats);

      return {
        status: 201,
        data: {
          booking: formattedBooking,
          message: `Wait a second — payment submitted for ${displaySeats.length} seat(s)! Your booking (${bookingCode}) will be confirmed once Admin approves your payment.`,
        },
      };
    },

    async lookupSeatBookings(seasonId, q) {
      const clean = String(q || '').trim();
      if (!clean || clean.length < 4) return { bookings: [] };
      const norm = normalizePhone(clean);
      const isPhoneQuery = clean.replace(/[^\d]/g, '').length >= 8;
      const { data: rows } = await sb
        .from('seat_bookings')
        .select('*')
        .eq('season_id', seasonId)
        .order('created_at', { ascending: false });

      const matched = (rows || []).filter(
        (b) =>
          b.booking_code.toUpperCase() === clean.toUpperCase() ||
          (isPhoneQuery && b.whatsapp === norm)
      );
      return {
        bookings: matched.map((b) => {
          const fmt = formatSeatBooking(b);
          return {
            ...fmt,
            whatsapp: maskPhone(fmt.whatsapp),
            payment_txn_display: maskTxnId(fmt.payment_txn_display),
            payment_txn_id: undefined,
          };
        }),
      };
    },

    async getAdminSeats(seasonId) {
      await ensureSeatsForSeason(seasonId);
      const [{ data: sections }, { data: seats }, { data: bookings }, stageConfig] = await Promise.all([
        sb.from('seat_sections').select('*').eq('season_id', seasonId).order('sort_order'),
        sb.from('seats').select('*').eq('season_id', seasonId).order('sort_order'),
        sb.from('seat_bookings').select('*').eq('season_id', seasonId).order('created_at', { ascending: false }),
        getStageConfig(),
      ]);
      const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);
      const enrichedSeats = enrichSeatsWithLocks(seats || [], seasonId, '', unavailableSet);
      return {
        sections: sections || [],
        seats: enrichedSeats,
        stage_config: stageConfig,
        bookings: (bookings || []).map((b) => formatSeatBooking(b)),
      };
    },

    async updateSectionPrice({ season_id, code, price, apply_all }) {
      if (apply_all) {
        await sb.from('seat_sections').update({ price: Number(price) }).eq('season_id', Number(season_id));
      } else {
        await sb.from('seat_sections').update({ price: Number(price) }).eq('season_id', Number(season_id)).eq('code', String(code || ''));
      }
      return { ok: true, message: 'Auditorium seat pricing updated.' };
    },

    async toggleSeats({ season_id, status, seat_codes, section_code, row_label }) {
      const sid = Number(season_id);
      let targetCodes = Array.isArray(seat_codes) && seat_codes.length > 0 ? seat_codes.map(String) : null;
      if (!targetCodes) {
        let fq = sb.from('seats').select('seat_code').eq('season_id', sid);
        if (section_code && row_label) fq = fq.eq('section_code', section_code).eq('row_label', row_label);
        else if (section_code) fq = fq.eq('section_code', section_code);
        const { data: matched } = await fq;
        targetCodes = (matched || []).map((r) => r.seat_code);
      }

      const stageCfg = await getStageConfig();
      const mapBySeason = { ...(stageCfg.unavailable_by_season || {}) };
      const curSet = new Set(mapBySeason[String(sid)] || []);

      if (status === 'unavailable') {
        for (const c of targetCodes) curSet.add(c);
        mapBySeason[String(sid)] = [...curSet];
        await saveStageConfig({ ...stageCfg, unavailable_by_season: mapBySeason });
        return { ok: true, message: `Marked ${targetCodes.length} seat(s) as unavailable (grey).` };
      }

      for (const c of targetCodes) curSet.delete(c);
      mapBySeason[String(sid)] = [...curSet];
      await saveStageConfig({ ...stageCfg, unavailable_by_season: mapBySeason });

      let q = sb.from('seats').update(status === 'available' ? { status, booking_id: null } : { status }).eq('season_id', sid);
      if (Array.isArray(seat_codes) && seat_codes.length > 0) q = q.in('seat_code', seat_codes);
      else if (section_code && row_label) q = q.eq('section_code', section_code).eq('row_label', row_label);
      else if (section_code) q = q.eq('section_code', section_code);
      await q;
      if (status === 'available') {
        releaseSeatHolds(sid, targetCodes, '');
      }
      return { ok: true, message: `Updated seat availability to ${status}.` };
    },

    async approveSeatBooking(bookingId) {
      const { data: booking } = await sb.from('seat_bookings').select('*').eq('id', bookingId).maybeSingle();
      if (!booking) return { status: 404, error: 'Booking not found.' };
      if (booking.payment_status === 'cancelled') {
        return { status: 400, error: 'Cannot approve a cancelled seat booking.' };
      }
      const rawTxn = String(booking.payment_txn_id || '');
      const cleanTxn = rawTxn.startsWith(PENDING_TXN_PREFIX)
        ? rawTxn.slice(PENDING_TXN_PREFIX.length)
        : rawTxn;
      const { data: updated, error } = await sb
        .from('seat_bookings')
        .update({ payment_status: 'paid', payment_txn_id: cleanTxn || `CONFIRMED-${Date.now().toString(36).toUpperCase()}` })
        .eq('id', bookingId)
        .select()
        .single();
      if (error) return { status: 500, error: error.message };
      const formatted = formatSeatBooking(updated);
      void notifier.notifySeatBookingReviewed(formatted, true);
      return {
        status: 200,
        data: {
          ok: true,
          booking: formatted,
          message: `Seat booking ${updated.booking_code} payment approved & confirmed!`,
        },
      };
    },

    async cancelSeatBooking(bookingId) {
      const { data: booking } = await sb.from('seat_bookings').select('*').eq('id', bookingId).maybeSingle();
      if (!booking) return { status: 404, error: 'Booking not found.' };
      await sb.from('seats').update({ status: 'available', booking_id: null }).eq('booking_id', bookingId);
      await sb.from('seat_bookings').update({ payment_status: 'cancelled' }).eq('id', bookingId);
      void notifier.notifySeatBookingReviewed(formatSeatBooking(booking), false);
      return { status: 200, data: { ok: true, message: `Booking ${booking.booking_code} rejected/cancelled and seats released.` } };
    },

    async getNotificationOverview() {
      return await notifier.getAdminOverview();
    },

    async updateNotificationConfig(body) {
      return await notifier.updateConfig(body || {});
    },

    async clearNotificationLogs() {
      return await notifier.clearLogs();
    },

    async testNotification({ channel, to, message }) {
      if (channel === 'email') {
        const res = await notifier.sendEmail({
          to: to || ADMIN_EMAIL,
          event: 'admin_test_email',
          subject: 'Test Free Email — Rayagada Talented Awards',
          paragraphs: [
            message || 'Success! Your Rayagada Talented Awards Free Email notification channel is working properly.',
          ],
        });
        const overview = await notifier.getAdminOverview();
        return { ok: res.status === 'sent', result: res, overview };
      }
      if (channel === 'sms') {
        const res = await notifier.sendSms({
          to: to || '+919556578513',
          event: 'admin_test_sms',
          message: message || 'Test SMS from Rayagada Talented Awards Admin Portal. Notifications are active!',
        });
        const overview = await notifier.getAdminOverview();
        return { ok: res.status === 'sent' || res.status === 'logged', result: res, overview };
      }
      return { error: 'Invalid test channel. Use email or sms.' };
    },
  };
}
