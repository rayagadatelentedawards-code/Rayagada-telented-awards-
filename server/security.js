import crypto from 'node:crypto';
import path from 'node:path';

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']);
const ALLOWED_WORK_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif',
  '.pdf', '.mp3', '.wav', '.m4a', '.aac', '.mp4', '.mov',
]);
const BLOCKED_DANGEROUS_EXTS = new Set([
  '.svg', '.svgz', '.html', '.htm', '.xhtml', '.xml', '.js', '.mjs', '.cjs',
  '.php', '.phtml', '.py', '.rb', '.pl', '.sh', '.bash', '.exe', '.dll',
  '.bat', '.cmd', '.ps1', '.jsp', '.asp', '.aspx', '.jar',
]);

// Security event ring buffer for admin visibility (last 100 security alerts)
const securityEvents = [];

export function recordSecurityEvent(type, detail = '', ip = '') {
  securityEvents.unshift({
    id: `sec-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    type,
    detail: String(detail || '').slice(0, 220),
    ip: String(ip || '').slice(0, 64),
    created_at: new Date().toISOString(),
  });
  if (securityEvents.length > 100) securityEvents.length = 100;
}

export function getSecurityEvents() {
  return securityEvents.slice(0, 50);
}

/**
 * Constant-time equality using SHA-256 normalization so string lengths never leak.
 */
export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a ?? '')).digest();
  const hb = crypto.createHash('sha256').update(String(b ?? '')).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * In-memory sliding-window rate limiter. Automatically prunes stale entries.
 */
export function createRateLimiter({ windowMs, max, message, name = 'api' }) {
  const hits = new Map();
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [k, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length) hits.set(k, fresh);
      else hits.delete(k);
    }
  }, Math.max(windowMs, 60_000));
  timer.unref?.();

  return (req, res, next) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    const ip = getClientIp(req);
    const list = (hits.get(ip) || []).filter((t) => t > cutoff);
    if (list.length >= max) {
      const retrySec = Math.max(1, Math.ceil((list[0] + windowMs - now) / 1000));
      recordSecurityEvent(`rate_limit_${name}`, `Blocked ${req.method} ${req.path} after ${max} requests`, ip);
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        error: message || `Too many requests. Please wait ${retrySec} seconds and try again.`,
      });
    }
    list.push(now);
    hits.set(ip, list);
    return next();
  };
}

/**
 * Tracks failed login/OTP attempts per key and temporarily locks after maxFailures.
 */
export function createBruteForceGuard({ maxFailures = 5, lockMs = 15 * 60 * 1000 } = {}) {
  const state = new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of state.entries()) {
      if (v.lockedUntil < now && now - v.lastAttempt > lockMs) {
        state.delete(k);
      }
    }
  }, 5 * 60_000);
  timer.unref?.();

  return {
    check(key) {
      const entry = state.get(key);
      if (!entry) return { blocked: false };
      if (entry.lockedUntil > Date.now()) {
        const mins = Math.max(1, Math.ceil((entry.lockedUntil - Date.now()) / 60_000));
        return {
          blocked: true,
          error: `Too many failed attempts. Account/IP temporarily locked for ${mins} minute(s).`,
        };
      }
      return { blocked: false };
    },
    recordFailure(key, ip = '', reason = 'auth_failure') {
      const now = Date.now();
      const prev = state.get(key) || { count: 0, lockedUntil: 0, lastAttempt: 0 };
      const count = now - prev.lastAttempt > lockMs ? 1 : prev.count + 1;
      const lockedUntil = count >= maxFailures ? now + lockMs : 0;
      state.set(key, { count, lockedUntil, lastAttempt: now });
      if (lockedUntil) {
        recordSecurityEvent('brute_force_lockout', `${reason} locked key=${key} (${count} failures)`, ip);
      }
      return { locked: Boolean(lockedUntil), remaining: Math.max(0, maxFailures - count) };
    },
    clear(key) {
      state.delete(key);
    },
  };
}

/**
 * Security HTTP headers for every server response.
 */
export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self' https: data: blob:",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' https: data: blob:",
      "media-src 'self' https: data: blob:",
      "connect-src 'self' https://*.supabase.co https://rayagada-talented-awards.onrender.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
    ].join('; ')
  );
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

/**
 * Rejects cross-site state-changing API requests (CSRF mitigation).
 */
export function originGuard(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  if (!req.path.startsWith('/api/')) return next();

  const origin = req.headers.origin;
  if (!origin) return next(); // Native mobile clients / server curl / same-origin requests without Origin

  try {
    const u = new URL(origin);
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0].toLowerCase();
    const oHost = u.hostname.toLowerCase();
    const allowed =
      oHost === host ||
      oHost === 'rayagada-talented-awards.onrender.com' ||
      oHost === 'app.rayagadaawards.local' ||
      oHost === 'localhost' ||
      oHost === '127.0.0.1';
    if (!allowed) {
      recordSecurityEvent('csrf_origin_blocked', `Blocked ${req.method} ${req.path} from origin ${origin}`, getClientIp(req));
      return res.status(403).json({ error: 'Cross-origin request blocked by security policy.' });
    }
  } catch {
    return res.status(403).json({ error: 'Invalid request origin.' });
  }
  return next();
}

export function sanitizeText(val, maxLen = 500) {
  return String(val ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function isSafeHttpUrl(url) {
  const s = String(url || '').trim();
  if (!s) return true;
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isPrivateOrLoopbackHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase();
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h === '::1' || h === '0:0:0:0:0:0:0:1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) {
    return true;
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const parts = h.split('.').map(Number);
    if (parts[0] === 127 || parts[0] === 10 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  }
  return false;
}

export function isSafeWebhookUrl(url) {
  const s = String(url || '').trim();
  if (!s) return true;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return false;
    if (isPrivateOrLoopbackHost(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isSafeRedirectUrl(url, hostHeader = '') {
  const s = String(url || '').trim();
  if (!s) return true;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    const curHost = String(hostHeader || '').split(':')[0].toLowerCase();
    return (
      h === curHost ||
      h === 'rayagada-talented-awards.onrender.com' ||
      h === 'localhost' ||
      h === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function hasValidImageSignature(buf) {
  if (!buf || buf.length < 4) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // GIF: GIF8
  if (buf.slice(0, 4).toString('ascii') === 'GIF8') return true;
  // WEBP: RIFF....WEBP
  if (buf.length >= 12 && buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return true;
  // HEIC / HEIF / ISOBMFF: ....ftyp
  if (buf.length >= 12 && buf.slice(4, 8).toString('ascii') === 'ftyp') return true;
  // BMP: BM
  if (buf[0] === 0x42 && buf[1] === 0x4d) return true;
  return false;
}

export function validateUploadedFile(file, bufferOverride = null) {
  if (!file) return { ok: true };
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase();

  if (BLOCKED_DANGEROUS_EXTS.has(ext) || mime.includes('svg') || mime.includes('html') || mime.includes('javascript')) {
    return { ok: false, error: 'Blocked unsafe file type. Scripts, HTML, and SVG files are not permitted.' };
  }

  const isWorkField = file.fieldname === 'work_file';
  const allowedExts = isWorkField ? ALLOWED_WORK_EXTS : ALLOWED_IMAGE_EXTS;
  if (ext && !allowedExts.has(ext)) {
    return {
      ok: false,
      error: isWorkField
        ? 'Allowed work files: JPG, PNG, WEBP, HEIC, PDF, MP3, WAV, M4A, MP4, MOV.'
        : 'Only JPG, PNG, WEBP, or HEIC images are allowed.',
    };
  }
  if (!isWorkField && mime && !mime.startsWith('image/')) {
    return { ok: false, error: 'Only valid image uploads are allowed.' };
  }

  const buf = bufferOverride || file.buffer;
  if (buf && buf.length > 0) {
    const head = buf.slice(0, 512).toString('utf8').trimStart().toLowerCase();
    if (
      head.startsWith('<!doctype') ||
      head.startsWith('<html') ||
      head.startsWith('<svg') ||
      head.startsWith('<?xml') ||
      head.startsWith('<?php') ||
      head.startsWith('<script')
    ) {
      return { ok: false, error: 'Rejected file content containing markup/scripts.' };
    }
    if (!isWorkField && !hasValidImageSignature(buf)) {
      return { ok: false, error: 'Invalid or corrupted image file signature.' };
    }
  }
  return { ok: true };
}

export function maskEmail(email) {
  const s = String(email || '').trim();
  const idx = s.indexOf('@');
  if (idx <= 1) return s ? '***' : '';
  return `${s[0]}***${s.slice(idx - 1)}`;
}

export function maskPhone(phone) {
  const s = String(phone || '').trim();
  if (s.length <= 4) return '****';
  return `${s.slice(0, 3)}*****${s.slice(-3)}`;
}

export function maskTxnId(txn) {
  const s = String(txn || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••';
  return `${s.slice(0, 3)}••••${s.slice(-4)}`;
}
