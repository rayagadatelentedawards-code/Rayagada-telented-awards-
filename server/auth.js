import crypto from 'node:crypto';
import { db } from './db.js';
import { safeEqual } from './security.js';

export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'rayagadatelentedawards@gmail.com').trim().toLowerCase();
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Rayagada@2024';
export const DEMO_MODE = process.env.DEMO_MODE !== 'false';

// Admin datetime-local inputs have no offset; interpret them in India Standard Time (+05:30)
export function parseIstTimestamp(str) {
  if (!str) return NaN;
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    return new Date(`${s}${s.length === 16 ? ':00' : ''}+05:30`).getTime();
  }
  return new Date(s).getTime();
}

export function getWindowState(startStr, endStr) {
  const now = Date.now();
  const start = parseIstTimestamp(startStr);
  const end = parseIstTimestamp(endStr);
  if (Number.isNaN(start) || Number.isNaN(end)) return 'closed';
  if (now < start) return 'upcoming';
  if (now > end) return 'closed';
  return 'open';
}

export function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) {
    return digits;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export function isValidPhone(normalized) {
  return /^\+\d{10,15}$/.test(normalized);
}

export function createOtp(target, targetType) {
  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  // Invalidate previous unused OTPs for the same target
  db.prepare(
    'UPDATE otp_codes SET used = 1 WHERE target = ? AND target_type = ? AND used = 0'
  ).run(target, targetType);

  db.prepare(
    'INSERT INTO otp_codes (target, target_type, code, expires_at) VALUES (?, ?, ?, ?)'
  ).run(target, targetType, code, expiresAt);

  return { code, expiresAt };
}

export function verifyOtp(target, targetType, code) {
  const row = db
    .prepare(
      `SELECT * FROM otp_codes
       WHERE target = ? AND target_type = ? AND used = 0
       ORDER BY id DESC LIMIT 1`
    )
    .get(target, targetType);

  if (!row) {
    return { ok: false, error: 'Invalid or expired OTP code.' };
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(row.id);
    return { ok: false, error: 'OTP has expired. Please request a new one.' };
  }
  if (!safeEqual(row.code, String(code || '').trim())) {
    return { ok: false, error: 'Invalid OTP code.' };
  }

  db.prepare('UPDATE otp_codes SET used = 1 WHERE id = ?').run(row.id);
  return { ok: true };
}

export function createSession(role, subjectId, identifier) {
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(new Date().toISOString());
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare(
    'INSERT INTO sessions (token, role, subject_id, identifier, expires_at) VALUES (?, ?, ?, ?, ?)'
  ).run(token, role, subjectId, identifier, expiresAt);
  return { token, expiresAt };
}

export function getSessionFromRequest(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;

  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return session;
}

export function requireAdmin(req, res, next) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'admin') {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  req.admin = session;
  next();
}

export function requireVoter(req, res, next) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'voter' || !session.subject_id) {
    return res.status(401).json({ error: 'Phone-verified voter profile required.' });
  }
  const voter = db.prepare('SELECT * FROM voters WHERE id = ?').get(session.subject_id);
  if (!voter || !voter.phone_verified) {
    return res.status(401).json({ error: 'Verified voter account not found.' });
  }
  req.voter = voter;
  req.session = session;
  next();
}
