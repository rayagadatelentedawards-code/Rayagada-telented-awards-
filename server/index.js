import './env.js';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { db, initSchema } from './db.js';
import { seedDatabase } from './seed.js';
import { ensureSeatsForSeason } from './seatsSeed.js';
import {
  enrichSeatsWithLocks,
  syncSeatHolds,
  checkBookingLockConflicts,
  releaseSeatHolds,
} from './seatLocks.js';
import { DEFAULT_STAGE_CONFIG, normalizeStageConfig } from './auditoriumStageConfig.js';
import { createSupabaseStore } from './supabaseStore.js';
import { createSupabaseRouter } from './supabaseRouter.js';
import { normalizeImageUpload } from './imageNormalize.js';
import { createNotificationManager } from './notify.js';
import {
  securityHeaders,
  originGuard,
  createRateLimiter,
  createBruteForceGuard,
  getClientIp,
  safeEqual,
  validateUploadedFile,
  isSafeHttpUrl,
  sanitizeText,
  maskEmail,
  maskPhone,
  maskTxnId,
  getSecurityEvents,
  recordSecurityEvent,
} from './security.js';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  DEMO_MODE,
  createOtp,
  verifyOtp,
  createSession,
  getSessionFromRequest,
  normalizePhone,
  isValidPhone,
  getWindowState,
  requireAdmin,
  requireVoter,
} from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');

for (const sub of ['passports', 'works', 'gallery', 'qr']) {
  fs.mkdirSync(path.join(UPLOADS_DIR, sub), { recursive: true });
}

initSchema();
seedDatabase();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(originGuard);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

const globalApiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 240, name: 'global_api' });
const sqliteAdminLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 12, name: 'admin_auth' });
const sqliteVoterLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15, name: 'voter_otp' });
const sqliteAdminGuard = createBruteForceGuard({ maxFailures: 5, lockMs: 15 * 60 * 1000 });
const sqliteVoterGuard = createBruteForceGuard({ maxFailures: 6, lockMs: 10 * 60 * 1000 });
app.use('/api', globalApiLimiter);

app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    setHeaders(res, filePath) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      const ext = path.extname(filePath).toLowerCase();
      if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
        res.setHeader('Content-Disposition', 'attachment');
      }
    },
  })
);
app.use('/assets', express.static(path.join(ROOT_DIR, 'public', 'assets'), { maxAge: '7d' }));

app.get('/download-apk', (_req, res) => {
  const apkPath = path.join(ROOT_DIR, 'public', 'downloads', 'RayagadaTalentedAwards-v2.0.apk');
  if (!fs.existsSync(apkPath)) {
    return res.status(404).send('Android APK package not found.');
  }
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="RayagadaTalentedAwards-v2.0.apk"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(apkPath, { dotfiles: 'allow' });
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'passport_photo') {
      cb(null, path.join(UPLOADS_DIR, 'passports'));
    } else if (file.fieldname === 'work_file') {
      cb(null, path.join(UPLOADS_DIR, 'works'));
    } else if (file.fieldname === 'gallery_image') {
      cb(null, path.join(UPLOADS_DIR, 'gallery'));
    } else if (file.fieldname === 'qr_image' || file.fieldname === 'stage_poster') {
      cb(null, path.join(UPLOADS_DIR, 'qr'));
    } else {
      cb(null, UPLOADS_DIR);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max
  fileFilter(req, file, cb) {
    const check = validateUploadedFile(file);
    if (!check.ok) {
      recordSecurityEvent('blocked_upload', `${file.originalname || file.fieldname}: ${check.error}`, getClientIp(req));
      const err = new Error(check.error);
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

const supabaseEnabled = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
let sbStore = null;
if (supabaseEnabled) {
  sbStore = createSupabaseStore();
  sbStore.initAndSeed().catch((err) => {
    console.warn('[SUPABASE] Schema not ready yet (falling back to SQLite):', err?.message || err);
  });
  app.use(createSupabaseRouter(sbStore, upload));
}

function isWithinWindow(startStr, endStr) {
  return getWindowState(startStr, endStr) === 'open';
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

// ==========================================
// PUBLIC INFO, SEASONS & CATEGORIES
// ==========================================

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    database: 'sqlite',
    supabase_configured: supabaseEnabled,
    supabase_schema_pending: supabaseEnabled,
    show: 'Rayagada Talented Awards',
    organizer: 'Maa Majhighariani Entertainment Trust',
  });
});

app.get('/api/auth/supabase-status', (_req, res) => {
  res.json({
    supabase_enabled: false,
    email_otp_enabled: true,
    phone_otp_enabled: true,
    admin_email: ADMIN_EMAIL,
  });
});

const PENDING_TXN_PREFIX = 'PENDING_APPROVAL|';

function getSqlitePaymentQr() {
  const row = db.prepare("SELECT value FROM site_settings WHERE key = 'payment_qr'").get();
  const defaults = { registration_qr_url: '', seat_booking_qr_url: '', upi_id: 'mmetrgda@upi', updated_at: null };
  if (!row) return defaults;
  try {
    return { ...defaults, ...JSON.parse(row.value) };
  } catch {
    return defaults;
  }
}

function saveSqlitePaymentQr(next) {
  const payload = {
    registration_qr_url: next.registration_qr_url || '',
    seat_booking_qr_url: next.seat_booking_qr_url || '',
    upi_id: String(next.upi_id || 'mmetrgda@upi').trim(),
    updated_at: new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('payment_qr', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(JSON.stringify(payload));
  return payload;
}

function getSqliteStageConfig() {
  const row = db.prepare("SELECT value FROM site_settings WHERE key = 'auditorium_stage_config'").get();
  if (!row) return normalizeStageConfig(DEFAULT_STAGE_CONFIG);
  try {
    return normalizeStageConfig(JSON.parse(row.value));
  } catch {
    return normalizeStageConfig(DEFAULT_STAGE_CONFIG);
  }
}

function saveSqliteStageConfig(next) {
  const payload = normalizeStageConfig({ ...next, updated_at: new Date().toISOString() });
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('auditorium_stage_config', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(JSON.stringify(payload));
  return payload;
}

const notifier = createNotificationManager({
  async loadSettings() {
    const row = db.prepare("SELECT value FROM site_settings WHERE key = 'notifications_config'").get();
    return row ? JSON.parse(row.value) : null;
  },
  async saveSettings(cfg) {
    db.prepare(
      `INSERT INTO site_settings (key, value) VALUES ('notifications_config', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(JSON.stringify(cfg));
  },
});

function formatSqliteSeatBooking(b) {
  const seats = JSON.parse(b.seat_codes_json || '[]');
  const rawTxn = String(b.payment_txn_id || '');
  const isPending = b.payment_status !== 'cancelled' && rawTxn.startsWith(PENDING_TXN_PREFIX);
  const txnDisplay = isPending ? rawTxn.slice(PENDING_TXN_PREFIX.length) : rawTxn;
  const approval_state =
    b.payment_status === 'cancelled'
      ? 'cancelled'
      : isPending
        ? 'pending_approval'
        : 'confirmed';
  return { ...b, seats, approval_state, payment_txn_display: txnDisplay };
}

const DEFAULT_SQLITE_CONTENT = {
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

function getSqliteSiteContent() {
  const row = db.prepare("SELECT value FROM site_settings WHERE key = 'site_content'").get();
  if (!row) return JSON.parse(JSON.stringify(DEFAULT_SQLITE_CONTENT));
  try {
    const parsed = JSON.parse(row.value);
    return {
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : DEFAULT_SQLITE_CONTENT.announcements,
      ratings: Array.isArray(parsed.ratings) ? parsed.ratings : [],
      website_content: { ...DEFAULT_SQLITE_CONTENT.website_content, ...(parsed.website_content || {}) },
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_SQLITE_CONTENT));
  }
}

function saveSqliteSiteContent(next) {
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('site_content', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(JSON.stringify(next));
  return next;
}

function getSqliteGalleryMeta() {
  const row = db.prepare("SELECT value FROM site_settings WHERE key = 'gallery_meta'").get();
  if (!row) return {};
  try {
    return JSON.parse(row.value) || {};
  } catch {
    return {};
  }
}

function saveSqliteGalleryMeta(next) {
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('gallery_meta', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(JSON.stringify(next || {}));
  return next;
}

function summarizeSqliteRatings(ratings = []) {
  const count = ratings.length;
  const sum = ratings.reduce((acc, r) => acc + Number(r.stars || 0), 0);
  const average = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
  return {
    average,
    count,
    items: ratings.slice(0, 30).map(({ contact_key, ...rest }) => rest),
  };
}

app.get('/api/meta', async (_req, res) => {
  const seasons = db
    .prepare('SELECT * FROM seasons ORDER BY season_number DESC')
    .all()
    .map(enrichSeason);
  const currentSeason = seasons.find((s) => s.is_current === 1) || seasons[0] || null;
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();

  const stats = {
    total_categories: categories.length,
    total_seasons: seasons.length,
    current_participants: currentSeason
      ? db
          .prepare(
            "SELECT COUNT(*) AS count FROM participants WHERE season_id = ? AND payment_status = 'paid' AND approval_status = 'approved'"
          )
          .get(currentSeason.id).count
      : 0,
    current_votes: currentSeason
      ? db.prepare('SELECT COUNT(*) AS count FROM votes WHERE season_id = ?').get(currentSeason.id).count
      : 0,
  };

  const siteContent = getSqliteSiteContent();
  const wc = siteContent.website_content;
  const featured_nominees = currentSeason
    ? db
        .prepare(
          `SELECT p.id, p.full_name, p.category_id, p.registration_code, p.passport_photo_path, c.name AS category_name
           FROM participants p
           JOIN categories c ON c.id = p.category_id
           WHERE p.season_id = ? AND p.payment_status = 'paid' AND p.approval_status = 'approved'
           LIMIT 6`
        )
        .all(currentSeason.id)
    : [];

  res.json({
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
    announcements: siteContent.announcements,
    ratings_summary: summarizeSqliteRatings(siteContent.ratings),
    notifications_status: await notifier.getPublicStatus(),
    featured_nominees,
    seasons,
    currentSeason,
    categories,
    payment_qr: getSqlitePaymentQr(),
    stage_config: getSqliteStageConfig(),
    stats,
  });
});

app.get('/api/payment-qr', (_req, res) => {
  res.json(getSqlitePaymentQr());
});

app.get('/api/seasons/:id/results', (req, res) => {
  const seasonId = Number(req.params.id);
  const season = enrichSeason(db.prepare('SELECT * FROM seasons WHERE id = ?').get(seasonId));
  if (!season) return res.status(404).json({ error: 'Season not found.' });

  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
  const winners = db
    .prepare('SELECT * FROM season_winners WHERE season_id = ?')
    .all(seasonId);
  const winnerMap = new Map(winners.map((w) => [w.category_id, w]));

  const leaderboardRows = db
    .prepare(
      `SELECT p.id, p.category_id, p.full_name, p.passport_photo_path, p.work_link, p.work_file_path,
              p.registration_code, COUNT(v.id) AS vote_count
       FROM participants p
       LEFT JOIN votes v ON v.participant_id = p.id AND v.season_id = p.season_id
       WHERE p.season_id = ? AND p.payment_status = 'paid' AND p.approval_status = 'approved'
       GROUP BY p.id
       ORDER BY vote_count DESC, p.id ASC`
    )
    .all(seasonId);

  const byCategory = {};
  for (const row of leaderboardRows) {
    if (!byCategory[row.category_id]) byCategory[row.category_id] = [];
    byCategory[row.category_id].push(row);
  }

  const results = categories.map((cat) => {
    const officialWinner = winnerMap.get(cat.id) || null;
    const nominees = byCategory[cat.id] || [];
    return {
      category_id: cat.id,
      category_name: cat.name,
      group_name: cat.group_name,
      official_winner: officialWinner,
      nominees,
      leader: nominees[0] || null,
    };
  });

  res.json({ season, results });
});

// ==========================================
// PARTICIPANT REGISTRATION (NO LOGIN NEEDED)
// ==========================================

app.post(
  '/api/registrations',
  upload.fields([
    { name: 'passport_photo', maxCount: 1 },
    { name: 'work_file', maxCount: 1 },
  ]),
  (req, res) => {
    try {
      const {
        season_id,
        category_id,
        full_name,
        email,
        whatsapp,
        full_address,
        work_link = '',
      } = req.body;

      if (work_link && !isSafeHttpUrl(work_link)) {
        return res.status(400).json({ error: 'Work/performance link must start with http:// or https://.' });
      }

      const season = db.prepare('SELECT * FROM seasons WHERE id = ?').get(Number(season_id));
      if (!season) {
        return res.status(404).json({ error: 'Selected season not found.' });
      }
      if (season.status === 'completed' || !isWithinWindow(season.reg_start, season.reg_end)) {
        return res.status(403).json({
          error: 'Online registration is currently closed for this season.',
        });
      }

      const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(category_id));
      if (!category) {
        return res.status(400).json({ error: 'Please select a valid talent category.' });
      }

      if (!full_name?.trim() || !email?.trim() || !whatsapp?.trim() || !full_address?.trim()) {
        return res.status(400).json({
          error: 'Full name, email, WhatsApp number, and full address are required.',
        });
      }

      const passportFile = req.files?.passport_photo?.[0];
      const workFile = req.files?.work_file?.[0];

      if (!passportFile) {
        return res.status(400).json({ error: 'Passport-size photograph is required.' });
      }
      if (!work_link.trim() && !workFile) {
        return res.status(400).json({
          error: 'Please provide either a work/performance link or upload a performance file.',
        });
      }

      const passportPath = `/uploads/passports/${passportFile.filename}`;
      const workFilePath = workFile ? `/uploads/works/${workFile.filename}` : '';
      const regCode = `RTA-S${season.season_number}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const result = db
        .prepare(
          `INSERT INTO participants (
            season_id, category_id, registration_code, full_name, email, whatsapp,
            full_address, work_link, work_file_path, passport_photo_path,
            payment_status, payment_amount, approval_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 'pending')`
        )
        .run(
          season.id,
          category.id,
          regCode,
          full_name.trim(),
          email.trim(),
          whatsapp.trim(),
          full_address.trim(),
          work_link.trim(),
          workFilePath,
          passportPath,
          season.registration_fee
        );

      const participant = db
        .prepare(
          `SELECT p.*, c.name AS category_name, s.title AS season_title, s.season_number
           FROM participants p
           JOIN categories c ON c.id = p.category_id
           JOIN seasons s ON s.id = p.season_id
           WHERE p.id = ?`
        )
        .get(Number(result.lastInsertRowid));

      void notifier.notifyRegistrationSubmitted(participant);

      res.status(201).json({
        participant,
        fee_required: season.registration_fee,
        message: 'Details saved. Complete the fixed registration fee payment to finalize registration.',
      });
    } catch (err) {
      res.status(500).json({ error: err.message || 'Registration failed.' });
    }
  }
);

app.post('/api/registrations/:id/pay', (req, res) => {
  const id = Number(req.params.id);
  const { payment_method = 'UPI QR', payer_reference = '' } = req.body || {};

  const participant = db
    .prepare(
      `SELECT p.*, s.registration_fee, s.reg_start, s.reg_end, s.status AS season_status,
              c.name AS category_name, s.title AS season_title
       FROM participants p
       JOIN seasons s ON s.id = p.season_id
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`
    )
    .get(id);

  if (!participant) {
    return res.status(404).json({ error: 'Registration record not found.' });
  }
  if (participant.payment_status === 'paid' && participant.approval_status === 'approved') {
    return res.json({ participant, confirmation_state: 'confirmed', message: 'Payment approved! Registration is confirmed.' });
  }
  const cleanRef = String(payer_reference || '').trim();
  if (!cleanRef || cleanRef.length < 4) {
    return res.status(400).json({ error: 'Please pay via the official QR code and enter your valid UPI Transaction ID / UTR number.' });
  }

  const txnId = `${cleanRef} · REF-${Date.now().toString(36).toUpperCase()}`;
  db.prepare(
    `UPDATE participants
     SET payment_status = 'pending',
         approval_status = 'pending',
         payment_amount = ?,
         payment_txn_id = ?,
         payment_method = ?
     WHERE id = ?`
  ).run(participant.registration_fee, txnId, payment_method || 'UPI QR', id);

  const updated = db
    .prepare(
      `SELECT p.*, c.name AS category_name, s.title AS season_title, s.season_number
       FROM participants p
       JOIN categories c ON c.id = p.category_id
       JOIN seasons s ON s.id = p.season_id
       WHERE p.id = ?`
    )
    .get(id);

  res.json({
    participant: updated,
    confirmation_state: 'pending_approval',
    message: 'Wait a second — payment submitted! Waiting for Administrator approval to confirm your registration.',
  });
});

app.get('/api/registrations/status', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ error: 'Registration code is required.' });
  const p = db
    .prepare(
      `SELECT p.*, c.name AS category_name, s.title AS season_title, s.season_number
       FROM participants p
       JOIN categories c ON c.id = p.category_id
       JOIN seasons s ON s.id = p.season_id
       WHERE UPPER(p.registration_code) = ?`
    )
    .get(code);
  if (!p) return res.status(404).json({ error: 'Registration record not found.' });
  const confirmation_state =
    p.payment_status === 'paid' && p.approval_status === 'approved'
      ? 'confirmed'
      : p.payment_status === 'failed' || p.approval_status === 'rejected'
        ? 'rejected'
        : p.payment_txn_id
          ? 'pending_approval'
          : 'unpaid';
  res.json({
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
      category_name: p.category_name,
      season_title: p.season_title,
      season_number: p.season_number,
    },
  });
});

// Public nominee listing for a season
app.get('/api/seasons/:id/nominees', (req, res) => {
  const seasonId = Number(req.params.id);
  const categoryId = req.query.category_id ? Number(req.query.category_id) : null;

  let sql = `
    SELECT p.id, p.season_id, p.category_id, p.registration_code, p.full_name,
           p.work_link, p.work_file_path, p.passport_photo_path, p.created_at,
           c.name AS category_name, c.group_name,
           COUNT(v.id) AS vote_count
    FROM participants p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN votes v ON v.participant_id = p.id AND v.season_id = p.season_id
    WHERE p.season_id = ? AND p.payment_status = 'paid' AND p.approval_status = 'approved'
  `;
  const params = [seasonId];
  if (categoryId) {
    sql += ' AND p.category_id = ?';
    params.push(categoryId);
  }
  sql += ' GROUP BY p.id ORDER BY c.sort_order ASC, vote_count DESC, p.full_name ASC';

  const nominees = db.prepare(sql).all(...params);
  res.json({ nominees });
});

// ==========================================
// VOTER PHONE OTP & PROFILE / VOTING SYSTEM
// ==========================================

app.post('/api/voter/request-otp', sqliteVoterLimiter, async (req, res) => {
  const { full_name, phone } = req.body || {};
  const normalized = normalizePhone(phone);
  if (!isValidPhone(normalized)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit or +91 phone number.' });
  }

  const existing = db.prepare('SELECT * FROM voters WHERE phone = ?').get(normalized);
  if (!existing && !String(full_name || '').trim()) {
    return res.status(400).json({ error: 'Full name is required for new voter registration.' });
  }

  const { code, expiresAt } = createOtp(normalized, 'voter_phone');
  console.log(`[VOTER OTP] Phone: ${normalized} | Code: ${code}`);
  const smsRes = await notifier.notifyVoterOtp(normalized, code);
  if (smsRes?.status !== 'sent') {
    return res.status(503).json({
      error: 'Unable to deliver SMS OTP right now. Please ensure mobile SMS service is active and try again shortly.',
    });
  }

  res.json({
    ok: true,
    phone: normalized,
    is_existing_voter: Boolean(existing),
    expires_at: expiresAt,
    sms_dispatched: true,
    message: `Verification OTP sent via SMS to ${normalized}.`,
  });
});

app.post('/api/voter/verify-otp', sqliteVoterLimiter, (req, res) => {
  const ip = getClientIp(req);
  const { full_name, phone, otp } = req.body || {};
  const normalized = normalizePhone(phone);
  if (!isValidPhone(normalized)) {
    return res.status(400).json({ error: 'Invalid phone number.' });
  }

  const guardKey = `voter:${ip}:${normalized}`;
  const lock = sqliteVoterGuard.check(guardKey);
  if (lock.blocked) return res.status(429).json({ error: lock.error });

  const check = verifyOtp(normalized, 'voter_phone', otp);
  if (!check.ok) {
    sqliteVoterGuard.recordFailure(guardKey, ip, 'sqlite_voter_otp_fail');
    return res.status(400).json({ error: check.error });
  }
  sqliteVoterGuard.clear(guardKey);

  let voter = db.prepare('SELECT * FROM voters WHERE phone = ?').get(normalized);
  if (!voter) {
    const nameToSave = String(full_name || '').trim() || 'Verified Voter';
    const inserted = db
      .prepare('INSERT INTO voters (full_name, phone, phone_verified) VALUES (?, ?, 1)')
      .run(nameToSave, normalized);
    voter = db.prepare('SELECT * FROM voters WHERE id = ?').get(Number(inserted.lastInsertRowid));
  } else if (String(full_name || '').trim() && voter.full_name !== full_name.trim()) {
    db.prepare('UPDATE voters SET full_name = ?, phone_verified = 1 WHERE id = ?').run(
      full_name.trim(),
      voter.id
    );
    voter = db.prepare('SELECT * FROM voters WHERE id = ?').get(voter.id);
  }

  const session = createSession('voter', voter.id, normalized);
  res.json({
    token: session.token,
    voter,
    message: 'Phone number verified! Your voter profile is active.',
  });
});

app.get('/api/voter/me', (req, res) => {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'voter' || !session.subject_id) {
    return res.json({ voter: null, history: [] });
  }
  const voter = db.prepare('SELECT * FROM voters WHERE id = ?').get(session.subject_id);
  if (!voter) {
    return res.json({ voter: null, history: [] });
  }

  const history = db
    .prepare(
      `SELECT v.id, v.season_id, v.category_id, v.participant_id, v.created_at,
              s.season_number, s.title AS season_title,
              c.name AS category_name,
              p.full_name AS candidate_name, p.registration_code
       FROM votes v
       JOIN seasons s ON s.id = v.season_id
       JOIN categories c ON c.id = v.category_id
       JOIN participants p ON p.id = v.participant_id
       WHERE v.voter_id = ?
       ORDER BY v.created_at DESC`
    )
    .all(voter.id);

  res.json({ voter, history });
});

app.post('/api/voter/logout', (req, res) => {
  const session = getSessionFromRequest(req);
  if (session) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(session.token);
  }
  res.json({ ok: true });
});

app.post('/api/votes', requireVoter, (req, res) => {
  const { season_id, participant_id } = req.body || {};
  const season = db.prepare('SELECT * FROM seasons WHERE id = ?').get(Number(season_id));
  if (!season) {
    return res.status(404).json({ error: 'Season not found.' });
  }
  if (
    season.status === 'completed' ||
    season.results_published ||
    !isWithinWindow(season.vote_start, season.vote_end)
  ) {
    return res.status(403).json({
      error: 'Public voting is currently closed for this season.',
    });
  }

  const participant = db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM participants p
       JOIN categories c ON c.id = p.category_id
       WHERE p.id = ? AND p.season_id = ? AND p.payment_status = 'paid' AND p.approval_status = 'approved'`
    )
    .get(Number(participant_id), season.id);

  if (!participant) {
    return res.status(404).json({ error: 'Eligible candidate not found for this season.' });
  }

  const existingVote = db
    .prepare('SELECT * FROM votes WHERE season_id = ? AND voter_id = ? AND category_id = ?')
    .get(season.id, req.voter.id, participant.category_id);

  if (existingVote) {
    return res.status(409).json({
      error: `You have already voted in "${participant.category_name}" for this season. One vote per category is allowed.`,
    });
  }

  db.prepare(
    'INSERT INTO votes (season_id, voter_id, category_id, participant_id) VALUES (?, ?, ?, ?)'
  ).run(season.id, req.voter.id, participant.category_id, participant.id);

  res.status(201).json({
    ok: true,
    category_id: participant.category_id,
    category_name: participant.category_name,
    participant_id: participant.id,
    candidate_name: participant.full_name,
    message: `Vote recorded for ${participant.full_name} in ${participant.category_name}!`,
  });
});

// ==========================================
// GALLERY & CONTACT
// ==========================================

app.patch('/api/voter/profile', requireVoter, (req, res) => {
  const cleanName = String(req.body?.full_name || '').trim();
  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
  }
  db.prepare('UPDATE voters SET full_name = ? WHERE id = ?').run(cleanName, req.voter.id);
  const updated = db.prepare('SELECT * FROM voters WHERE id = ?').get(req.voter.id);
  res.json({ voter: updated, message: 'Voter profile updated successfully.' });
});

app.get('/api/gallery', (req, res) => {
  const seasonId = req.query.season_id ? Number(req.query.season_id) : null;
  let sql = `
    SELECT g.*, s.season_number, s.title AS season_title
    FROM gallery_images g
    LEFT JOIN seasons s ON s.id = g.season_id
  `;
  const params = [];
  if (seasonId) {
    sql += ' WHERE g.season_id = ?';
    params.push(seasonId);
  }
  sql += ' ORDER BY g.created_at DESC, g.id DESC';
  const galMeta = getSqliteGalleryMeta();
  const images = db
    .prepare(sql)
    .all(...params)
    .map((g) => ({
      ...g,
      approval_status: galMeta[String(g.id)]?.approval_status || 'approved',
      uploaded_by: galMeta[String(g.id)]?.uploaded_by || 'Administrator',
    }))
    .filter((g) => g.approval_status === 'approved');
  res.json({ images });
});

app.post('/api/gallery/submit', upload.single('gallery_image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Image file is required.' });
    const title = String(req.body?.title || '').trim();
    const uploader = String(req.body?.uploaded_by || '').trim();
    if (!title || !uploader) return res.status(400).json({ error: 'Photo title and your name are required.' });
    const imagePath = await normalizeDiskFile(req.file, 'gallery');
    const inserted = db
      .prepare('INSERT INTO gallery_images (season_id, title, caption, tag, image_path) VALUES (?, ?, ?, ?, ?)')
      .run(req.body.season_id ? Number(req.body.season_id) : null, title, String(req.body?.caption || '').trim(), String(req.body?.tag || 'Community').trim(), imagePath);
    const id = Number(inserted.lastInsertRowid);
    const galMeta = getSqliteGalleryMeta();
    galMeta[String(id)] = { approval_status: 'pending', uploaded_by: uploader };
    saveSqliteGalleryMeta(galMeta);
    const item = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id);
    res.status(201).json({ ok: true, image: { ...item, ...galMeta[String(id)] }, message: 'Photo uploaded! It will appear in the gallery after Admin approval.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ratings', (req, res) => {
  const { reviewer_name, contact, stars, comment } = req.body || {};
  const cleanName = String(reviewer_name || '').trim();
  const cleanContact = String(contact || '').trim().toLowerCase();
  const cleanComment = String(comment || '').trim();
  const numStars = Number(stars);
  if (cleanName.length < 2) return res.status(400).json({ error: 'Please enter your name.' });
  if (!cleanContact || cleanContact.length < 5) return res.status(400).json({ error: 'Valid phone or email is required.' });
  if (!Number.isInteger(numStars) || numStars < 1 || numStars > 5) return res.status(400).json({ error: 'Rating must be 1 to 5 stars.' });
  if (cleanComment.length < 4) return res.status(400).json({ error: 'Please write brief feedback.' });
  const contactKey = /^\+?\d[\d\s-]{8,}$/.test(cleanContact) ? normalizePhone(cleanContact) : cleanContact;
  const content = getSqliteSiteContent();
  if (content.ratings.some((r) => r.contact_key === contactKey)) {
    return res.status(409).json({ error: 'You have already submitted a rating with this phone/email.' });
  }
  const item = {
    id: `rat-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    reviewer_name: cleanName,
    contact_key: contactKey,
    stars: numStars,
    comment: cleanComment.slice(0, 500),
    created_at: new Date().toISOString(),
  };
  content.ratings.unshift(item);
  saveSqliteSiteContent(content);
  res.status(201).json({ ok: true, ratings_summary: summarizeSqliteRatings(content.ratings), message: 'Thank you for rating Rayagada Talented Awards!' });
});

app.post('/api/contact', (req, res) => {
  const { name, email, phone = '', subject = '', message } = req.body || {};
  if (!name?.trim() || !email?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  db.prepare(
    'INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)'
  ).run(name.trim(), email.trim(), phone.trim(), subject.trim(), message.trim());

  void notifier.notifyContactInquiry({
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    subject: subject.trim(),
    message: message.trim(),
  });

  res.status(201).json({
    ok: true,
    message: 'Thank you! Your message has been sent to Maa Majhighariani Entertainment Trust.',
  });
});

// ==========================================
// ADMIN AUTH & CONSOLE APIS
// ==========================================

app.post('/api/admin/login', sqliteAdminLimiter, (req, res) => {
  const ip = getClientIp(req);
  const lock = sqliteAdminGuard.check(`admin:${ip}`);
  if (lock.blocked) return res.status(429).json({ error: lock.error });

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Admin email and password are required.' });
  }
  if (email !== ADMIN_EMAIL) {
    sqliteAdminGuard.recordFailure(`admin:${ip}`, ip, 'sqlite_bad_admin_email');
    return res.status(403).json({
      error: `Unauthorized email. Only the fixed administrator (${ADMIN_EMAIL}) can access Admin Login.`,
    });
  }
  if (!safeEqual(password, ADMIN_PASSWORD)) {
    sqliteAdminGuard.recordFailure(`admin:${ip}`, ip, 'sqlite_bad_admin_password');
    return res.status(401).json({ error: 'Invalid administrator email or password.' });
  }

  sqliteAdminGuard.clear(`admin:${ip}`);
  const session = createSession('admin', null, email);
  res.json({
    token: session.token,
    admin: { email },
    message: 'Admin authenticated successfully.',
  });
});

app.post('/api/admin/request-otp', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ error: 'Admin email is required.' });
  }
  if (email !== ADMIN_EMAIL) {
    return res.status(403).json({
      error: `Unauthorized email. Only the registered administrator (${ADMIN_EMAIL}) can access Admin Login.`,
    });
  }

  const { code, expiresAt } = createOtp(email, 'admin_email');
  console.log(`[ADMIN OTP] Email: ${email} | Code: ${code}`);

  res.json({
    ok: true,
    email,
    expires_at: expiresAt,
    demo_otp: DEMO_MODE ? code : undefined,
    message: DEMO_MODE
      ? `Admin OTP sent to ${email} (Demo Mode OTP: ${code})`
      : `Admin login OTP sent to ${email}.`,
  });
});

app.post('/api/admin/verify-otp', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const otp = String(req.body?.otp || '').trim();

  if (email !== ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Unauthorized admin email.' });
  }

  const check = verifyOtp(email, 'admin_email', otp);
  if (!check.ok) {
    return res.status(400).json({ error: check.error });
  }

  const session = createSession('admin', null, email);
  res.json({
    token: session.token,
    admin: { email },
    message: 'Admin authenticated successfully.',
  });
});

app.get('/api/admin/me', (req, res) => {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'admin') {
    return res.json({ admin: null });
  }
  res.json({ admin: { email: session.identifier } });
});

app.post('/api/admin/logout', (req, res) => {
  const session = getSessionFromRequest(req);
  if (session && session.role === 'admin') {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(session.token);
  }
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const seasons = db.prepare('SELECT * FROM seasons ORDER BY season_number DESC').all().map(enrichSeason);
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
  const participants = db
    .prepare(
      `SELECT p.*, c.name AS category_name, s.season_number, s.title AS season_title,
              (SELECT COUNT(*) FROM votes v WHERE v.participant_id = p.id) AS vote_count
       FROM participants p
       JOIN categories c ON c.id = p.category_id
       JOIN seasons s ON s.id = p.season_id
       ORDER BY p.created_at DESC, p.id DESC`
    )
    .all();
  const voters = db.prepare('SELECT id, full_name, phone, phone_verified, created_at FROM voters ORDER BY created_at DESC').all();
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all();
  const siteContent = getSqliteSiteContent();

  res.json({
    seasons,
    categories,
    participants,
    voters,
    voters_count: voters.length,
    messages,
    announcements: siteContent.announcements,
    ratings: summarizeSqliteRatings(siteContent.ratings),
    website_content: siteContent.website_content,
  });
});

app.patch('/api/admin/voters/:id/verify', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const val = req.body?.phone_verified ? 1 : 0;
  db.prepare('UPDATE voters SET phone_verified = ? WHERE id = ?').run(val, id);
  const updated = db.prepare('SELECT * FROM voters WHERE id = ?').get(id);
  res.json({ ok: true, voter: updated });
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const cleanName = String(req.body?.name || '').trim();
  const cleanGroup = String(req.body?.group_name || '').trim() || 'Special Categories';
  if (!cleanName) return res.status(400).json({ error: 'Category name is required.' });
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 42) AS m FROM categories').get().m;
  try {
    const ins = db.prepare('INSERT INTO categories (name, group_name, sort_order) VALUES (?, ?, ?)').run(cleanName, cleanGroup, maxOrder + 1);
    const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(ins.lastInsertRowid));
    res.status(201).json({ ok: true, category: cat, message: `Category "${cleanName}" added.` });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) AS c FROM participants WHERE category_id = ?').get(id).c;
  if (used > 0) return res.status(409).json({ error: 'Cannot delete a category that already has participant registrations.' });
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ ok: true, message: 'Category removed.' });
});

app.post('/api/admin/announcements', requireAdmin, async (req, res) => {
  const t = String(req.body?.title || '').trim();
  const m = String(req.body?.message || '').trim();
  if (!t || !m) return res.status(400).json({ error: 'Announcement title and message are required.' });
  const content = getSqliteSiteContent();
  const item = { id: `ann-${Date.now().toString(36)}`, title: t, message: m, tag: String(req.body?.tag || 'Official').trim(), created_at: new Date().toISOString() };
  content.announcements.unshift(item);
  saveSqliteSiteContent(content);
  let broadcastStats = null;
  if (req.body?.broadcast) {
    const parts = db.prepare('SELECT email, whatsapp FROM participants').all();
    const voters = db.prepare('SELECT phone FROM voters').all();
    broadcastStats = await notifier.notifyAnnouncementPublished(item, {
      broadcastEmails: parts.map((p) => p.email),
      broadcastPhones: [...parts.map((p) => p.whatsapp), ...voters.map((v) => v.phone)],
    });
  } else {
    await notifier.notifyAnnouncementPublished(item);
  }
  res.status(201).json({ ok: true, announcement: item, broadcast: broadcastStats, message: 'Announcement published.' });
});

app.delete('/api/admin/announcements/:id', requireAdmin, (req, res) => {
  const content = getSqliteSiteContent();
  content.announcements = content.announcements.filter((a) => a.id !== req.params.id);
  saveSqliteSiteContent(content);
  res.json({ ok: true, message: 'Announcement deleted.' });
});

app.delete('/api/admin/ratings/:id', requireAdmin, (req, res) => {
  const content = getSqliteSiteContent();
  content.ratings = content.ratings.filter((r) => r.id !== req.params.id);
  saveSqliteSiteContent(content);
  res.json({ ok: true, message: 'Rating removed.' });
});

app.patch('/api/admin/website-content', requireAdmin, (req, res) => {
  const content = getSqliteSiteContent();
  const cur = content.website_content;
  content.website_content = {
    hero_subtitle: String(req.body?.hero_subtitle ?? cur.hero_subtitle).trim(),
    season_banner_note: String(req.body?.season_banner_note ?? cur.season_banner_note).trim(),
    contact_phone: String(req.body?.contact_phone ?? cur.contact_phone).trim(),
    contact_email: String(req.body?.contact_email ?? cur.contact_email).trim(),
    contact_address: String(req.body?.contact_address ?? cur.contact_address).trim(),
  };
  saveSqliteSiteContent(content);
  res.json({ ok: true, website_content: content.website_content, message: 'Website content updated.' });
});

app.get('/api/admin/notifications', requireAdmin, async (_req, res) => {
  res.json(await notifier.getAdminOverview());
});

app.patch('/api/admin/notifications', requireAdmin, async (req, res) => {
  try {
    res.json(await notifier.updateConfig(req.body || {}));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/admin/security-events', requireAdmin, (_req, res) => {
  res.json({ events: getSecurityEvents() });
});

app.post('/api/admin/notifications/test', requireAdmin, async (req, res) => {
  const { channel, to, message } = req.body || {};
  if (channel === 'email') {
    const r = await notifier.sendEmail({
      to: to || ADMIN_EMAIL,
      event: 'admin_test_email',
      subject: 'Test Free Email — Rayagada Talented Awards',
      paragraphs: [message || 'Success! Your Rayagada Talented Awards Free Email channel is active.'],
    });
    return res.json({ ok: r.status === 'sent', result: r, overview: await notifier.getAdminOverview() });
  }
  if (channel === 'sms') {
    const r = await notifier.sendSms({
      to: to || '+919556578513',
      event: 'admin_test_sms',
      message: message || 'Test SMS from Rayagada Talented Awards Admin Portal.',
    });
    return res.json({ ok: r.status === 'sent' || r.status === 'logged', result: r, overview: await notifier.getAdminOverview() });
  }
  res.status(400).json({ error: 'Invalid test channel.' });
});

app.delete('/api/admin/notifications/logs', requireAdmin, async (_req, res) => {
  res.json(await notifier.clearLogs());
});

app.post('/api/admin/seasons', requireAdmin, (req, res) => {
  try {
    const {
      season_number,
      title,
      subtitle = '',
      status = 'upcoming',
      event_date,
      venue,
      description = '',
      registration_fee = 399,
      reg_start,
      reg_end,
      vote_start,
      vote_end,
      is_current = true,
    } = req.body;

    if (!season_number || !title?.trim() || !event_date || !venue?.trim() || !reg_start || !reg_end) {
      return res.status(400).json({ error: 'Season number, title, event date, venue, and registration window are required.' });
    }

    if (is_current) {
      db.prepare('UPDATE seasons SET is_current = 0').run();
    }

    const inserted = db
      .prepare(
        `INSERT INTO seasons (
          season_number, title, subtitle, status, event_date, venue, description,
          registration_fee, reg_start, reg_end, vote_start, vote_end, is_current
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        Number(season_number),
        title.trim(),
        subtitle.trim(),
        status,
        event_date,
        venue.trim(),
        description.trim(),
        Number(registration_fee),
        reg_start,
        reg_end,
        vote_start || reg_start,
        vote_end || reg_end,
        is_current ? 1 : 0
      );

    const created = enrichSeason(
      db.prepare('SELECT * FROM seasons WHERE id = ?').get(Number(inserted.lastInsertRowid))
    );
    res.status(201).json({ season: created, message: 'New season created successfully.' });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not create season.' });
  }
});

app.put('/api/admin/seasons/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM seasons WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Season not found.' });

  const {
    title = existing.title,
    subtitle = existing.subtitle,
    status = existing.status,
    event_date = existing.event_date,
    venue = existing.venue,
    description = existing.description,
    registration_fee = existing.registration_fee,
    reg_start = existing.reg_start,
    reg_end = existing.reg_end,
    vote_start = existing.vote_start,
    vote_end = existing.vote_end,
    is_current = Boolean(existing.is_current),
  } = req.body;

  if (is_current) {
    db.prepare('UPDATE seasons SET is_current = 0').run();
  }

  db.prepare(
    `UPDATE seasons
     SET title = ?, subtitle = ?, status = ?, event_date = ?, venue = ?, description = ?,
         registration_fee = ?, reg_start = ?, reg_end = ?, vote_start = ?, vote_end = ?,
         is_current = ?,
         results_published = CASE WHEN ? = 'completed' THEN results_published ELSE 0 END
     WHERE id = ?`
  ).run(
    title.trim(),
    subtitle.trim(),
    status,
    event_date,
    venue.trim(),
    description.trim(),
    Number(registration_fee),
    reg_start,
    reg_end,
    vote_start,
    vote_end,
    is_current ? 1 : 0,
    status,
    id
  );

  const updated = enrichSeason(db.prepare('SELECT * FROM seasons WHERE id = ?').get(id));
  res.json({ season: updated, message: 'Season updated successfully.' });
});

app.patch('/api/admin/participants/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { approval_status } = req.body || {};
  if (!['pending', 'approved', 'rejected'].includes(approval_status)) {
    return res.status(400).json({ error: 'Invalid approval status.' });
  }
  db.prepare('UPDATE participants SET approval_status = ? WHERE id = ?').run(approval_status, id);
  res.json({ ok: true, approval_status });
});

app.post('/api/admin/participants/:id/approve-payment', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM participants WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Participant not found.' });
  const txn = existing.payment_txn_id || `ADMIN-APPROVED-${Date.now().toString(36).toUpperCase()}`;
  db.prepare("UPDATE participants SET payment_status = 'paid', approval_status = 'approved', payment_txn_id = ? WHERE id = ?").run(txn, id);
  const updated = db.prepare('SELECT * FROM participants WHERE id = ?').get(id);
  void notifier.notifyParticipantReviewed(updated, true);
  res.json({ ok: true, participant: updated, message: `Payment approved & registration confirmed for ${updated.full_name}.` });
});

app.post('/api/admin/participants/:id/reject-payment', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM participants WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Participant not found.' });
  db.prepare("UPDATE participants SET payment_status = 'failed', approval_status = 'rejected' WHERE id = ?").run(id);
  const updated = db.prepare('SELECT * FROM participants WHERE id = ?').get(id);
  void notifier.notifyParticipantReviewed(updated, false);
  res.json({ ok: true, participant: updated, message: `Payment rejected for ${updated.full_name}.` });
});

async function normalizeDiskFile(file, subdir) {
  if (!file) return '';
  const rawBuffer = fs.readFileSync(file.path);
  const check = validateUploadedFile(file, rawBuffer);
  if (!check.ok) {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    const err = new Error(check.error);
    err.status = 400;
    throw err;
  }
  const norm = await normalizeImageUpload(rawBuffer, file.mimetype);
  if (norm.converted) {
    const newName = `${path.basename(file.filename, path.extname(file.filename))}.jpg`;
    const newPath = path.join(UPLOADS_DIR, subdir, newName);
    fs.writeFileSync(newPath, norm.buffer);
    if (newPath !== file.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    return `/uploads/${subdir}/${newName}`;
  }
  return `/uploads/${subdir}/${file.filename}`;
}

app.post('/api/admin/payment-qr', requireAdmin, upload.single('qr_image'), async (req, res) => {
  try {
    const current = getSqlitePaymentQr();
    const next = { ...current };
    if (req.body?.upi_id !== undefined) {
      next.upi_id = String(req.body.upi_id || '').trim() || 'mmetrgda@upi';
    }
    if (req.file) {
      const qrType = req.body?.qr_type;
      const url = await normalizeDiskFile(req.file, 'qr');
      if (qrType === 'registration') next.registration_qr_url = url;
      else if (qrType === 'seat_booking') next.seat_booking_qr_url = url;
      else return res.status(400).json({ error: 'Invalid qr_type.' });
    }
    const saved = saveSqlitePaymentQr(next);
    res.json({ ok: true, payment_qr: saved, message: req.file ? 'Official QR code uploaded!' : 'Payment details updated.' });
  } catch (err) {
    res.status(500).json({ error: err.message || 'QR upload failed.' });
  }
});

app.delete('/api/admin/payment-qr/:qrType', requireAdmin, (req, res) => {
  const qrType = req.params.qrType;
  const current = getSqlitePaymentQr();
  const next = { ...current };
  if (qrType === 'registration') next.registration_qr_url = '';
  else if (qrType === 'seat_booking') next.seat_booking_qr_url = '';
  else return res.status(400).json({ error: 'Invalid qr_type.' });
  const saved = saveSqlitePaymentQr(next);
  res.json({ ok: true, payment_qr: saved });
});

app.post('/api/admin/seasons/:id/finalize-winners', requireAdmin, (req, res) => {
  const seasonId = Number(req.params.id);
  const season = db.prepare('SELECT * FROM seasons WHERE id = ?').get(seasonId);
  if (!season) return res.status(404).json({ error: 'Season not found.' });

  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
  const topQuery = db.prepare(`
    SELECT p.id, p.full_name, p.passport_photo_path, COUNT(v.id) AS vote_count
    FROM participants p
    LEFT JOIN votes v ON v.participant_id = p.id AND v.season_id = p.season_id
    WHERE p.season_id = ? AND p.category_id = ? AND p.payment_status = 'paid' AND p.approval_status = 'approved'
    GROUP BY p.id
    ORDER BY vote_count DESC, p.created_at ASC
    LIMIT 1
  `);

  const upsertWinner = db.prepare(`
    INSERT INTO season_winners (season_id, category_id, participant_id, winner_name, winner_photo_path, vote_count)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(season_id, category_id) DO UPDATE SET
      participant_id = excluded.participant_id,
      winner_name = excluded.winner_name,
      winner_photo_path = excluded.winner_photo_path,
      vote_count = excluded.vote_count
  `);

  let winnersCount = 0;
  for (const cat of categories) {
    const top = topQuery.get(seasonId, cat.id);
    if (top) {
      upsertWinner.run(
        seasonId,
        cat.id,
        top.id,
        top.full_name,
        top.passport_photo_path || '',
        top.vote_count
      );
      winnersCount += 1;
    }
  }

  db.prepare("UPDATE seasons SET results_published = 1, status = 'completed' WHERE id = ?").run(
    seasonId
  );

  res.json({
    ok: true,
    winners_count: winnersCount,
    message: `Season ${season.season_number} results finalized! Winners selected by highest votes across ${winnersCount} active categories.`,
  });
});

app.get('/api/admin/gallery', requireAdmin, (req, res) => {
  const galMeta = getSqliteGalleryMeta();
  const images = db
    .prepare(
      `SELECT g.*, s.season_number, s.title AS season_title
       FROM gallery_images g
       LEFT JOIN seasons s ON s.id = g.season_id
       ORDER BY g.created_at DESC, g.id DESC`
    )
    .all()
    .map((g) => ({
      ...g,
      approval_status: galMeta[String(g.id)]?.approval_status || 'approved',
      uploaded_by: galMeta[String(g.id)]?.uploaded_by || 'Administrator',
    }));
  res.json({ images });
});

app.post('/api/admin/gallery', requireAdmin, upload.single('gallery_image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Image file is required.' });
    }
    const { season_id, title, caption = '', tag = 'Event' } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ error: 'Image title is required.' });
    }
    const imagePath = await normalizeDiskFile(req.file, 'gallery');
    const inserted = db
      .prepare(
        'INSERT INTO gallery_images (season_id, title, caption, tag, image_path) VALUES (?, ?, ?, ?, ?)'
      )
      .run(season_id ? Number(season_id) : null, title.trim(), caption.trim(), tag.trim(), imagePath);

    const item = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(Number(inserted.lastInsertRowid));
    res.status(201).json({ image: item, message: 'Gallery photo uploaded.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/admin/gallery/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Gallery item not found.' });
  const { title, caption, tag, season_id, approval_status } = req.body || {};
  db.prepare('UPDATE gallery_images SET title = ?, caption = ?, tag = ?, season_id = ? WHERE id = ?').run(
    title !== undefined ? String(title).trim() : existing.title,
    caption !== undefined ? String(caption).trim() : existing.caption,
    tag !== undefined ? String(tag).trim() : existing.tag,
    season_id !== undefined ? (season_id ? Number(season_id) : null) : existing.season_id,
    id
  );
  if (approval_status && ['approved', 'pending', 'rejected'].includes(approval_status)) {
    const galMeta = getSqliteGalleryMeta();
    galMeta[String(id)] = { ...(galMeta[String(id)] || {}), approval_status };
    saveSqliteGalleryMeta(galMeta);
  }
  const updated = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id);
  res.json({ ok: true, image: updated, message: 'Gallery photo updated.' });
});

app.delete('/api/admin/gallery/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Gallery item not found.' });
  db.prepare('DELETE FROM gallery_images WHERE id = ?').run(id);
  if (existing.image_path.startsWith('/uploads/')) {
    const diskPath = path.join(ROOT_DIR, existing.image_path);
    if (fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }
  }
  res.json({ ok: true });
});

// ==========================================
// AUDITORIUM SEAT BOOKING (BOOKMYSHOW STYLE)
// ==========================================

app.get('/api/seasons/:id/seats', (req, res) => {
  const seasonId = Number(req.params.id);
  const season = enrichSeason(db.prepare('SELECT * FROM seasons WHERE id = ?').get(seasonId));
  if (!season) return res.status(404).json({ error: 'Season not found.' });

  ensureSeatsForSeason(seasonId);
  const stageConfig = getSqliteStageConfig();
  const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);

  const sections = db
    .prepare('SELECT * FROM seat_sections WHERE season_id = ? ORDER BY sort_order ASC')
    .all(seasonId);

  const rawSeats = db
    .prepare(
      `SELECT s.*, sec.label AS section_label, sec.price
       FROM seats s
       JOIN seat_sections sec ON sec.season_id = s.season_id AND sec.code = s.section_code
       WHERE s.season_id = ?
       ORDER BY s.sort_order ASC`
    )
    .all(seasonId);

  const seats = enrichSeatsWithLocks(rawSeats, seasonId, String(req.query.holder_id || ''), unavailableSet);
  const available = seats.filter((s) => s.effective_status === 'available' || s.effective_status === 'held_by_me').length;
  const reserved = seats.filter((s) => s.effective_status === 'reserved').length;
  const unavailable = seats.filter((s) => s.effective_status === 'unavailable').length;
  const booked = seats.filter((s) => s.effective_status === 'booked').length;

  res.json({
    season,
    sections,
    seats,
    stage_config: stageConfig,
    summary: { total: seats.length, available, booked, reserved, unavailable },
  });
});

app.post('/api/seasons/:id/seats/lock', (req, res) => {
  const seasonId = Number(req.params.id);
  const season = db.prepare('SELECT * FROM seasons WHERE id = ?').get(seasonId);
  if (!season) return res.status(404).json({ error: 'Season not found.' });
  if (season.status === 'completed' || getWindowState(season.reg_start, season.reg_end) !== 'open') {
    return res.status(403).json({ error: 'Auditorium seat booking is currently closed.' });
  }
  ensureSeatsForSeason(seasonId);
  const stageConfig = getSqliteStageConfig();
  const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);
  const rows = db.prepare('SELECT seat_code, status FROM seats WHERE season_id = ?').all(seasonId);
  const blocked = new Set(rows.filter((r) => r.status !== 'available' || unavailableSet.has(r.seat_code)).map((r) => r.seat_code));
  const result = syncSeatHolds({
    seasonId,
    seatCodes: req.body?.seat_codes || [],
    holderId: req.body?.holder_id || '',
    unavailableOrBookedSet: blocked,
  });
  if (!result.ok) return res.status(result.status || 409).json({ error: result.error });
  res.json(result);
});

app.post('/api/admin/auditorium-stage', requireAdmin, upload.single('stage_poster'), async (req, res) => {
  const cur = getSqliteStageConfig();
  let ledPosterUrl = req.body?.clear_poster === 'true' || req.body?.clear_poster === true ? '' : cur.led_poster_url;
  if (req.file) {
    await normalizeImageUpload(req.file);
    ledPosterUrl = `/uploads/qr/${req.file.filename}`;
  } else if (req.body?.led_poster_url !== undefined) {
    const cleanUrl = String(req.body.led_poster_url || '').trim();
    if (!cleanUrl || isSafeHttpUrl(cleanUrl)) ledPosterUrl = cleanUrl;
  }
  const saved = saveSqliteStageConfig({
    ...cur,
    event_preset: req.body?.event_preset ?? cur.event_preset,
    event_title: req.body?.event_title ?? cur.event_title,
    event_subtitle: req.body?.event_subtitle ?? cur.event_subtitle,
    event_date_label: req.body?.event_date_label ?? cur.event_date_label,
    decoration_theme: req.body?.decoration_theme ?? cur.decoration_theme,
    lighting_mood: req.body?.lighting_mood ?? cur.lighting_mood,
    led_poster_url: ledPosterUrl,
  });
  res.json({ stage_config: saved, message: '3D Auditorium stage event updated!' });
});

app.post('/api/seasons/:id/seats/book', (req, res) => {
  const seasonId = Number(req.params.id);
  const season = db.prepare('SELECT * FROM seasons WHERE id = ?').get(seasonId);
  if (!season) return res.status(404).json({ error: 'Season not found.' });
  if (season.status === 'completed' || getWindowState(season.reg_start, season.reg_end) !== 'open') {
    return res.status(403).json({ error: 'Auditorium seat booking is currently closed. Wait for the next active season.' });
  }

  const {
    seat_codes,
    booker_name,
    whatsapp,
    email = '',
    payment_method = 'UPI QR',
    payer_reference = '',
  } = req.body || {};

  if (!Array.isArray(seat_codes) || seat_codes.length === 0) {
    return res.status(400).json({ error: 'Please select at least one available seat.' });
  }
  if (seat_codes.length > 10) {
    return res.status(400).json({ error: 'You can book up to 10 seats per transaction.' });
  }
  if (!String(booker_name || '').trim()) {
    return res.status(400).json({ error: 'Full name is required to confirm your seat booking.' });
  }

  const normalizedWa = normalizePhone(whatsapp);
  if (!isValidPhone(normalizedWa)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit or +91 WhatsApp number.' });
  }
  const cleanRef = String(payer_reference || '').trim();
  if (!cleanRef || cleanRef.length < 4) {
    return res.status(400).json({ error: 'Please pay via the official QR code and enter your UPI Transaction ID / UTR number.' });
  }

  ensureSeatsForSeason(seasonId);

  const uniqueCodes = [...new Set(seat_codes.map((c) => String(c).trim()))];
  const placeholders = uniqueCodes.map(() => '?').join(',');

  db.exec('BEGIN IMMEDIATE');
  try {
    const selectedRows = db
      .prepare(
        `SELECT s.*, sec.label AS section_label, sec.price
         FROM seats s
         JOIN seat_sections sec ON sec.season_id = s.season_id AND sec.code = s.section_code
         WHERE s.season_id = ? AND s.seat_code IN (${placeholders})`
      )
      .all(seasonId, ...uniqueCodes);

    if (selectedRows.length !== uniqueCodes.length) {
      db.exec('ROLLBACK');
      return res.status(404).json({ error: 'One or more selected seats do not exist.' });
    }

    const stageConfig = getSqliteStageConfig();
    const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);
    const unavailable = selectedRows.filter((s) => s.status !== 'available' || unavailableSet.has(s.seat_code));
    if (unavailable.length > 0) {
      db.exec('ROLLBACK');
      const labels = unavailable.map((s) => `${s.section_label} ${s.row_label}-${s.seat_number}`).join(', ');
      return res.status(409).json({
        error: `Seat(s) not available (already booked/disabled): ${labels}. Please choose green available seats.`,
      });
    }
    const lockConflicts = checkBookingLockConflicts(seasonId, uniqueCodes, req.body?.holder_id || '');
    if (lockConflicts.length > 0) {
      db.exec('ROLLBACK');
      return res.status(409).json({
        error: `Seat(s) temporarily reserved by another customer: ${lockConflicts.join(', ')}. Please choose another seat.`,
      });
    }

    const totalAmount = selectedRows.reduce((sum, s) => sum + Number(s.price), 0);
    const bookingCode = `SEAT-S${season.season_number}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const txnId = `${PENDING_TXN_PREFIX}${cleanRef} · REF-${Date.now().toString(36).toUpperCase()}`;

    const displaySeats = selectedRows.map((s) => ({
      seat_code: s.seat_code,
      section_label: s.section_label,
      row_label: s.row_label,
      seat_number: s.seat_number,
      price: s.price,
    }));

    const inserted = db
      .prepare(
        `INSERT INTO seat_bookings (
          season_id, booking_code, booker_name, whatsapp, email,
          seat_codes_json, seat_count, total_amount, payment_method, payment_txn_id, payment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid')`
      )
      .run(
        seasonId,
        bookingCode,
        String(booker_name).trim(),
        normalizedWa,
        String(email || '').trim(),
        JSON.stringify(displaySeats),
        displaySeats.length,
        totalAmount,
        payment_method,
        txnId
      );

    const bookingId = Number(inserted.lastInsertRowid);
    db.prepare(
      `UPDATE seats
       SET status = 'booked', booking_id = ?
       WHERE season_id = ? AND seat_code IN (${placeholders}) AND status = 'available'`
    ).run(bookingId, seasonId, ...uniqueCodes);

    db.exec('COMMIT');
    releaseSeatHolds(seasonId, uniqueCodes, req.body?.holder_id || '');

    const booking = db.prepare('SELECT * FROM seat_bookings WHERE id = ?').get(bookingId);
    const formattedBooking = formatSqliteSeatBooking(booking);
    void notifier.notifySeatBookingSubmitted({ ...formattedBooking, email: String(email || '').trim() }, displaySeats);

    res.status(201).json({
      booking: formattedBooking,
      message: `Wait a second — payment submitted for ${displaySeats.length} seat(s)! Your booking (${bookingCode}) will be confirmed once Admin approves your payment.`,
    });
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    res.status(500).json({ error: err.message || 'Could not complete seat booking.' });
  }
});

app.get('/api/seasons/:id/seats/lookup', (req, res) => {
  const seasonId = Number(req.params.id);
  const q = String(req.query.q || '').trim();
  if (!q || q.length < 4) return res.json({ bookings: [] });

  const normalizedPhone = normalizePhone(q);
  const isPhoneQuery = q.replace(/[^\d]/g, '').length >= 8;
  const rows = db
    .prepare(
      `SELECT * FROM seat_bookings
       WHERE season_id = ?
         AND (UPPER(booking_code) = UPPER(?) ${isPhoneQuery ? 'OR whatsapp = ?' : ''})
       ORDER BY created_at DESC`
    )
    .all(...(isPhoneQuery ? [seasonId, q, normalizedPhone] : [seasonId, q]));

  const bookings = rows.map((row) => {
    const fmt = formatSqliteSeatBooking(row);
    return {
      ...fmt,
      whatsapp: maskPhone(fmt.whatsapp),
      payment_txn_display: maskTxnId(fmt.payment_txn_display),
      payment_txn_id: undefined,
    };
  });
  res.json({ bookings });
});

// ADMIN SEAT MANAGEMENT
app.get('/api/admin/seasons/:id/seats', requireAdmin, (req, res) => {
  const seasonId = Number(req.params.id);
  ensureSeatsForSeason(seasonId);
  const stageConfig = getSqliteStageConfig();
  const unavailableSet = new Set(stageConfig.unavailable_by_season?.[String(seasonId)] || []);

  const sections = db
    .prepare('SELECT * FROM seat_sections WHERE season_id = ? ORDER BY sort_order ASC')
    .all(seasonId);
  const rawSeats = db
    .prepare('SELECT * FROM seats WHERE season_id = ? ORDER BY sort_order ASC')
    .all(seasonId);
  const seats = enrichSeatsWithLocks(rawSeats, seasonId, '', unavailableSet);
  const bookings = db
    .prepare('SELECT * FROM seat_bookings WHERE season_id = ? ORDER BY created_at DESC')
    .all(seasonId)
    .map(formatSqliteSeatBooking);

  res.json({ sections, seats, stage_config: stageConfig, bookings });
});

app.post('/api/admin/seat-bookings/:id/approve', requireAdmin, (req, res) => {
  const bookingId = Number(req.params.id);
  const booking = db.prepare('SELECT * FROM seat_bookings WHERE id = ?').get(bookingId);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (booking.payment_status === 'cancelled') {
    return res.status(400).json({ error: 'Cannot approve a cancelled booking.' });
  }
  const rawTxn = String(booking.payment_txn_id || '');
  const cleanTxn = rawTxn.startsWith(PENDING_TXN_PREFIX)
    ? rawTxn.slice(PENDING_TXN_PREFIX.length)
    : rawTxn;
  db.prepare("UPDATE seat_bookings SET payment_status = 'paid', payment_txn_id = ? WHERE id = ?").run(
    cleanTxn || `CONFIRMED-${Date.now().toString(36).toUpperCase()}`,
    bookingId
  );
  const updated = db.prepare('SELECT * FROM seat_bookings WHERE id = ?').get(bookingId);
  const formatted = formatSqliteSeatBooking(updated);
  void notifier.notifySeatBookingReviewed(formatted, true);
  res.json({
    ok: true,
    booking: formatted,
    message: `Seat booking ${updated.booking_code} payment approved & confirmed!`,
  });
});

app.patch('/api/admin/seats/section-price', requireAdmin, (req, res) => {
  const { season_id, code, price, apply_all = false } = req.body || {};
  const seasonId = Number(season_id);
  const numPrice = Number(price);
  if (!seasonId || Number.isNaN(numPrice) || numPrice < 0) {
    return res.status(400).json({ error: 'Valid season and non-negative seat amount required.' });
  }
  if (apply_all) {
    db.prepare('UPDATE seat_sections SET price = ? WHERE season_id = ?').run(numPrice, seasonId);
  } else {
    db.prepare('UPDATE seat_sections SET price = ? WHERE season_id = ? AND code = ?').run(
      numPrice,
      seasonId,
      String(code || '')
    );
  }
  res.json({ ok: true, message: 'Auditorium seat pricing updated.' });
});

app.patch('/api/admin/seats/toggle', requireAdmin, (req, res) => {
  const { season_id, status, seat_codes, section_code, row_label } = req.body || {};
  const seasonId = Number(season_id);
  if (!['available', 'booked', 'unavailable'].includes(status)) {
    return res.status(400).json({ error: 'Status must be available, booked, or unavailable.' });
  }

  let targetCodes = Array.isArray(seat_codes) && seat_codes.length > 0 ? seat_codes.map(String) : [];
  if (targetCodes.length === 0) {
    if (section_code && row_label) {
      targetCodes = db
        .prepare('SELECT seat_code FROM seats WHERE season_id = ? AND section_code = ? AND row_label = ?')
        .all(seasonId, section_code, row_label)
        .map((r) => r.seat_code);
    } else if (section_code) {
      targetCodes = db
        .prepare('SELECT seat_code FROM seats WHERE season_id = ? AND section_code = ?')
        .all(seasonId, section_code)
        .map((r) => r.seat_code);
    } else {
      return res.status(400).json({ error: 'Specify seat_codes or section_code.' });
    }
  }

  const stageCfg = getSqliteStageConfig();
  const mapBySeason = { ...(stageCfg.unavailable_by_season || {}) };
  const curSet = new Set(mapBySeason[String(seasonId)] || []);

  if (status === 'unavailable') {
    for (const c of targetCodes) curSet.add(c);
    mapBySeason[String(seasonId)] = [...curSet];
    saveSqliteStageConfig({ ...stageCfg, unavailable_by_season: mapBySeason });
    return res.json({ ok: true, message: `Marked ${targetCodes.length} seat(s) as unavailable (grey).` });
  }

  for (const c of targetCodes) curSet.delete(c);
  mapBySeason[String(seasonId)] = [...curSet];
  saveSqliteStageConfig({ ...stageCfg, unavailable_by_season: mapBySeason });

  if (Array.isArray(seat_codes) && seat_codes.length > 0) {
    const placeholders = seat_codes.map(() => '?').join(',');
    db.prepare(
      `UPDATE seats SET status = ?, booking_id = CASE WHEN ? = 'available' THEN NULL ELSE booking_id END
       WHERE season_id = ? AND seat_code IN (${placeholders})`
    ).run(status, status, seasonId, ...seat_codes);
  } else if (section_code && row_label) {
    db.prepare(
      `UPDATE seats SET status = ?, booking_id = CASE WHEN ? = 'available' THEN NULL ELSE booking_id END
       WHERE season_id = ? AND section_code = ? AND row_label = ?`
    ).run(status, status, seasonId, section_code, row_label);
  } else if (section_code) {
    db.prepare(
      `UPDATE seats SET status = ?, booking_id = CASE WHEN ? = 'available' THEN NULL ELSE booking_id END
       WHERE season_id = ? AND section_code = ?`
    ).run(status, status, seasonId, section_code);
  }

  if (status === 'available') {
    releaseSeatHolds(seasonId, targetCodes, '');
  }
  res.json({ ok: true, message: `Updated seat availability to ${status}.` });
});

app.post('/api/admin/seat-bookings/:id/cancel', requireAdmin, (req, res) => {
  const bookingId = Number(req.params.id);
  const booking = db.prepare('SELECT * FROM seat_bookings WHERE id = ?').get(bookingId);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare("UPDATE seat_bookings SET payment_status = 'cancelled' WHERE id = ?").run(bookingId);
    db.prepare("UPDATE seats SET status = 'available', booking_id = NULL WHERE booking_id = ?").run(
      bookingId
    );
    db.exec('COMMIT');
    void notifier.notifySeatBookingReviewed(formatSqliteSeatBooking(booking), false);
    res.json({ ok: true, message: `Booking ${booking.booking_code} cancelled and seats released.` });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// Error middleware for Multer / security / upload validation errors
app.use('/api', (err, _req, res, _next) => {
  const status = err?.status || (err?.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
  res.status(status).json({ error: err?.message || 'Request rejected by security policy.' });
});

// Static legal compliance pages for Uptodown / App Store crawlers & Privacy Policy URLs
function renderLegalHtml(mode = 'privacy') {
  const isPrivacy = mode !== 'terms';
  const title = isPrivacy ? 'Privacy Policy — Rayagada Talented Awards' : 'Terms & Conditions — Rayagada Talented Awards';
  const body = isPrivacy
    ? `<h1>Privacy Policy — Rayagada Talented Awards</h1>
<p><strong>Organizer:</strong> Maa Majhighariani Entertainment Trust (MMET), Kasturi Nagar 6th line, Rayagada, Odisha 765001, India · App ID: <code>com.mmet.rayagadaawards</code></p>
<h2>1. Information We Collect</h2>
<ul>
  <li><strong>Participant Registrations:</strong> Name, stage name, category, phone/WhatsApp, optional email, passport photograph, showcase link, and UPI/UTR transaction reference.</li>
  <li><strong>Public Voting OTP:</strong> Mobile number and voter name solely to verify one-time OTP eligibility and prevent duplicate votes.</li>
  <li><strong>Auditorium Seat Bookings:</strong> Booker name, WhatsApp number, optional email, selected seat codes, and UPI payment transaction ID.</li>
  <li><strong>Gallery &amp; Feedback:</strong> User-submitted photos (admin moderated) and event ratings.</li>
</ul>
<h2>2. Data Usage &amp; Protection</h2>
<p>Submitted information is used exclusively for awards administration, fair voting, official SMS/email notifications, and entry pass issuance. We never sell or share personal data with third-party advertisers. All data travels over encrypted HTTPS/TLS.</p>
<h2>3. Data Deletion &amp; Contact</h2>
<p>Users may request data correction or account deletion anytime via email at <a href="mailto:mmetrgda@gmail.com">mmetrgda@gmail.com</a> or phone/WhatsApp at +91 95565 78513.</p>`
    : `<h1>Terms &amp; Conditions — Rayagada Talented Awards</h1>
<p><strong>Organizer:</strong> Maa Majhighariani Entertainment Trust (MMET), Rayagada, Odisha</p>
<h2>1. Participation &amp; Verification</h2>
<p>Registrations across all 42 talent categories require valid contact info and payment verification before appearing in public voting.</p>
<h2>2. Seat Booking &amp; 5-Minute Locks</h2>
<p>Auditorium seat holds last 5 minutes during QR checkout. Bookings confirm once official UPI/UTR payment is approved by Admin.</p>
<h2>3. Fair Voting &amp; Content</h2>
<p>Automated voting, duplicate voter spoofing, spam gallery submissions, or misleading payment references result in removal.</p>
<h2>4. Contact</h2>
<p>Support: <a href="mailto:mmetrgda@gmail.com">mmetrgda@gmail.com</a> | +91 95565 78513</p>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${title}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:820px;margin:40px auto;padding:0 20px;background:#140720;color:#f5eefc;line-height:1.7}h1,h2{color:#f7d277}a{color:#f7d277}code{background:#28103e;padding:2px 6px;border-radius:4px}</style></head><body>${body}<p style="margin-top:28px"><a href="/">← Back to Rayagada Talented Awards</a></p></body></html>`;
}

app.get('/privacy-policy', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('html').send(renderLegalHtml('privacy'));
});

app.get('/terms', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('html').send(renderLegalHtml('terms'));
});

// Serve built frontend in production (or whenever dist exists)
const DIST_DIR = path.join(ROOT_DIR, 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      dotfiles: 'allow',
      setHeaders(res, filePath) {
        const base = path.basename(filePath);
        if (base === 'index.html' || base === 'sw.js' || base === 'manifest.webmanifest') {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (base === 'assetlinks.json') {
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        } else if (base === 'robots.txt' || base === 'sitemap.xml' || base === 'llms.txt') {
          res.setHeader('Cache-Control', 'public, max-age=3600');
        } else if (/-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(base)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (/\.(jpg|jpeg|png|webp|svg|ico|woff2?)$/i.test(base)) {
          res.setHeader('Cache-Control', 'public, max-age=604800');
        }
      },
    })
  );
  app.get('/{*splat}', (req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/uploads') ||
      req.path.startsWith('/assets') ||
      req.path.startsWith('/.well-known') ||
      req.path === '/download-apk' ||
      req.path === '/robots.txt' ||
      req.path === '/sitemap.xml' ||
      req.path === '/llms.txt' ||
      req.path === '/manifest.webmanifest' ||
      req.path === '/privacy-policy' ||
      req.path === '/terms'
    ) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  console.log(`Rayagada Talented Awards server running on http://localhost:${PORT}`);
  console.log(`Admin OTP Email: ${ADMIN_EMAIL} | Demo OTP Mode: ${DEMO_MODE}`);
});
