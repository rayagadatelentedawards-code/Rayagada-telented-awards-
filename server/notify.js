import crypto from 'node:crypto';
import { ADMIN_EMAIL, normalizePhone } from './auth.js';
import { isSafeWebhookUrl } from './security.js';

const SMSGATE_DEFAULT_URL = 'https://api.sms-gate.app/3rdparty/v1/messages';
const TERMII_DEFAULT_BASE_URL = 'https://v4.api.termii.com';
const SECRET_FIELDS = [
  'brevo_api_key',
  'resend_api_key',
  'gmail_webhook_url',
  'termii_api_key',
  'smsgate_password',
  'httpsms_api_key',
  'sms_webhook_url',
  'fast2sms_api_key',
];

function getNotifyKey() {
  const seed = process.env.NOTIFY_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.ADMIN_PASSWORD || 'rta-notify-local';
  return crypto.createHash('sha256').update(String(seed)).digest();
}

function encryptSecret(plain) {
  const s = String(plain || '').trim();
  if (!s) return '';
  if (s.startsWith('enc:v1:')) return s;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getNotifyKey(), iv);
  const enc = Buffer.concat([cipher.update(s, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptSecret(val) {
  const s = String(val || '').trim();
  if (!s || !s.startsWith('enc:v1:')) return s;
  try {
    const [, , ivHex, tagHex, encHex] = s.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getNotifyKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export const DEFAULT_NOTIFICATION_CONFIG = {
  email_mode: process.env.GMAIL_WEBHOOK_URL
    ? 'gmail_webhook'
    : process.env.BREVO_API_KEY
      ? 'brevo'
      : process.env.RESEND_API_KEY
        ? 'resend'
        : 'none',
  sms_mode: process.env.TERMII_API_KEY
    ? 'termii'
    : process.env.SMSGATE_USERNAME && process.env.SMSGATE_PASSWORD
      ? 'smsgate'
      : process.env.HTTPSMS_API_KEY
        ? 'httpsms'
        : process.env.SMS_WEBHOOK_URL
          ? 'webhook'
          : process.env.FAST2SMS_API_KEY
            ? 'fast2sms'
            : 'manual_links',
  sender_name: 'Rayagada Talented Awards · MMET',
  sender_email: process.env.SMTP_FROM || 'mmetrgda@gmail.com',
  admin_notify_email: process.env.NOTIFY_ADMIN_EMAIL || ADMIN_EMAIL || 'rayagadatelentedawards@gmail.com',
  admin_notify_phone: process.env.NOTIFY_ADMIN_PHONE || '+919556578513',
  brevo_api_key: process.env.BREVO_API_KEY || '',
  resend_api_key: process.env.RESEND_API_KEY || '',
  gmail_webhook_url: process.env.GMAIL_WEBHOOK_URL || '',
  termii_api_key: process.env.TERMII_API_KEY || '',
  termii_base_url: String(process.env.TERMII_BASE_URL || TERMII_DEFAULT_BASE_URL).replace(/\/+$/, ''),
  termii_sender_id: process.env.TERMII_SENDER_ID || 'N-Alert',
  termii_channel: process.env.TERMII_CHANNEL || 'dnd',
  smsgate_username: process.env.SMSGATE_USERNAME || '',
  smsgate_password: process.env.SMSGATE_PASSWORD || '',
  smsgate_server_url: process.env.SMSGATE_URL || SMSGATE_DEFAULT_URL,
  httpsms_api_key: process.env.HTTPSMS_API_KEY || '',
  httpsms_from_phone: process.env.HTTPSMS_FROM_PHONE || '',
  sms_webhook_url: process.env.SMS_WEBHOOK_URL || '',
  fast2sms_api_key: process.env.FAST2SMS_API_KEY || '',
  triggers: {
    on_registration: true,
    on_approval: true,
    on_seat_booking: true,
    on_voter_otp: true,
    on_announcement: true,
    on_contact: true,
  },
  logs: [],
};

function maskSecret(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

function isMaskedValue(val) {
  return String(val || '').includes('••••');
}

export function buildSmsAndWhatsappLinks(phone, message) {
  const norm = normalizePhone(phone);
  const digits = norm.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(String(message || ''));
  return {
    sms_url: norm ? `sms:${norm}?body=${encoded}` : '',
    whatsapp_url: digits ? `https://wa.me/${digits}?text=${encoded}` : '',
  };
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function wrapEmailHtml(subject, paragraphs = []) {
  const body = paragraphs
    .map((p) => `<p style="margin:0 0 12px;color:#e9ddf4;font-size:14px;line-height:1.6;">${escapeHtml(p)}</p>`)
    .join('');
  return `
  <div style="font-family:Arial,sans-serif;background:#140820;padding:24px;color:#faf5ec;">
    <div style="max-width:580px;margin:0 auto;background:#230d38;border:1px solid #e6b145;border-radius:16px;padding:24px;">
      <div style="font-size:12px;letter-spacing:1.5px;color:#f7d277;font-weight:bold;text-transform:uppercase;margin-bottom:6px;">
        Maa Majhighariani Entertainment Trust · Rayagada
      </div>
      <h2 style="margin:0 0 14px;color:#ffffff;font-size:20px;">${escapeHtml(subject)}</h2>
      ${body}
      <hr style="border:none;border-top:1px solid rgba(247,210,119,0.25);margin:18px 0;" />
      <div style="font-size:12px;color:#cbbad8;">
        Rayagada Talented Awards Official Portal · Contact: +91 95565 78513 · mmetrgda@gmail.com
      </div>
    </div>
  </div>`;
}

export function createNotificationManager({ loadSettings, saveSettings }) {
  let cachedConfig = null;

  async function getConfig() {
    if (cachedConfig) return cachedConfig;
    try {
      const saved = await loadSettings();
      const decrypted = { ...(saved || {}) };
      for (const k of SECRET_FIELDS) {
        if (decrypted[k]) decrypted[k] = decryptSecret(decrypted[k]);
      }
      cachedConfig = {
        ...DEFAULT_NOTIFICATION_CONFIG,
        ...decrypted,
        triggers: {
          ...DEFAULT_NOTIFICATION_CONFIG.triggers,
          ...(saved?.triggers || {}),
        },
        logs: Array.isArray(saved?.logs) ? saved.logs.slice(0, 60) : [],
      };
    } catch {
      cachedConfig = {
        ...DEFAULT_NOTIFICATION_CONFIG,
        triggers: { ...DEFAULT_NOTIFICATION_CONFIG.triggers },
        logs: [],
      };
    }
    return cachedConfig;
  }

  async function persist(nextCfg) {
    cachedConfig = {
      ...nextCfg,
      logs: Array.isArray(nextCfg.logs) ? nextCfg.logs.slice(0, 60) : [],
    };
    const toStore = { ...cachedConfig };
    for (const k of SECRET_FIELDS) {
      if (toStore[k]) toStore[k] = encryptSecret(toStore[k]);
    }
    await saveSettings(toStore);
    return cachedConfig;
  }

  async function appendLog(entry) {
    try {
      const cfg = await getConfig();
      const row = {
        id: `ntf-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
        created_at: new Date().toISOString(),
        ...entry,
      };
      const logs = [row, ...(cfg.logs || [])].slice(0, 60);
      await persist({ ...cfg, logs });
      return row;
    } catch {
      return null;
    }
  }

  function isEmailConfigured(cfg) {
    if (cfg.email_mode === 'brevo') return Boolean(cfg.brevo_api_key);
    if (cfg.email_mode === 'resend') return Boolean(cfg.resend_api_key);
    if (cfg.email_mode === 'gmail_webhook') return Boolean(cfg.gmail_webhook_url);
    return false;
  }

  function isSmsConfigured(cfg) {
    if (cfg.sms_mode === 'termii') return Boolean(cfg.termii_api_key && cfg.termii_base_url);
    if (cfg.sms_mode === 'smsgate') return Boolean(cfg.smsgate_username && cfg.smsgate_password);
    if (cfg.sms_mode === 'httpsms') return Boolean(cfg.httpsms_api_key && cfg.httpsms_from_phone);
    if (cfg.sms_mode === 'webhook') return Boolean(cfg.sms_webhook_url);
    if (cfg.sms_mode === 'fast2sms') return Boolean(cfg.fast2sms_api_key);
    return false;
  }

  async function getPublicStatus() {
    const cfg = await getConfig();
    return {
      email_enabled: isEmailConfigured(cfg),
      sms_enabled: isSmsConfigured(cfg),
      email_provider: cfg.email_mode,
      sms_provider: cfg.sms_mode,
      app_push_enabled: true,
    };
  }

  async function getAdminOverview() {
    const cfg = await getConfig();
    return {
      config: {
        email_mode: cfg.email_mode,
        sms_mode: cfg.sms_mode,
        sender_name: cfg.sender_name,
        sender_email: cfg.sender_email,
        admin_notify_email: cfg.admin_notify_email,
        admin_notify_phone: cfg.admin_notify_phone,
        brevo_api_key: maskSecret(cfg.brevo_api_key),
        resend_api_key: maskSecret(cfg.resend_api_key),
        gmail_webhook_url: cfg.gmail_webhook_url ? maskSecret(cfg.gmail_webhook_url) : '',
        termii_api_key: maskSecret(cfg.termii_api_key),
        termii_base_url: cfg.termii_base_url || TERMII_DEFAULT_BASE_URL,
        termii_sender_id: cfg.termii_sender_id || 'N-Alert',
        termii_channel: cfg.termii_channel || 'dnd',
        smsgate_username: cfg.smsgate_username,
        smsgate_password: maskSecret(cfg.smsgate_password),
        smsgate_server_url: cfg.smsgate_server_url || SMSGATE_DEFAULT_URL,
        httpsms_api_key: maskSecret(cfg.httpsms_api_key),
        httpsms_from_phone: cfg.httpsms_from_phone,
        sms_webhook_url: cfg.sms_webhook_url ? maskSecret(cfg.sms_webhook_url) : '',
        fast2sms_api_key: maskSecret(cfg.fast2sms_api_key),
        has_brevo_key: Boolean(cfg.brevo_api_key),
        has_resend_key: Boolean(cfg.resend_api_key),
        has_gmail_webhook: Boolean(cfg.gmail_webhook_url),
        has_termii_key: Boolean(cfg.termii_api_key),
        has_smsgate_creds: Boolean(cfg.smsgate_username && cfg.smsgate_password),
        has_httpsms_key: Boolean(cfg.httpsms_api_key),
        has_sms_webhook: Boolean(cfg.sms_webhook_url),
        has_fast2sms_key: Boolean(cfg.fast2sms_api_key),
        triggers: cfg.triggers,
      },
      email_ready: isEmailConfigured(cfg),
      sms_ready: isSmsConfigured(cfg),
      logs: cfg.logs || [],
    };
  }

  async function updateConfig(body = {}) {
    const cur = await getConfig();
    const secretField = (key) => {
      if (body[key] === undefined) return cur[key];
      const v = String(body[key] || '').trim();
      if (isMaskedValue(v)) return cur[key];
      return v;
    };

    const nextGmailHook = secretField('gmail_webhook_url');
    const nextSmsHook = secretField('sms_webhook_url');
    const nextSmsgateUrl =
      body.smsgate_server_url !== undefined
        ? String(body.smsgate_server_url || '').trim() || SMSGATE_DEFAULT_URL
        : cur.smsgate_server_url || SMSGATE_DEFAULT_URL;
    const nextTermiiBaseUrl =
      body.termii_base_url !== undefined
        ? String(body.termii_base_url || '').trim().replace(/\/+$/, '') || TERMII_DEFAULT_BASE_URL
        : String(cur.termii_base_url || TERMII_DEFAULT_BASE_URL).replace(/\/+$/, '');
    if (nextGmailHook && !isSafeWebhookUrl(nextGmailHook)) {
      throw new Error('Gmail webhook URL must use HTTPS and a public host.');
    }
    if (nextSmsHook && !isSafeWebhookUrl(nextSmsHook)) {
      throw new Error('SMS webhook URL must use HTTPS and a public host.');
    }
    if (nextSmsgateUrl && !isSafeWebhookUrl(nextSmsgateUrl)) {
      throw new Error('SMSGate server URL must use HTTPS and a public host.');
    }
    if (nextTermiiBaseUrl && !isSafeWebhookUrl(nextTermiiBaseUrl)) {
      throw new Error('Termii Base URL must use HTTPS and a public host.');
    }

    const next = {
      ...cur,
      email_mode: ['none', 'brevo', 'gmail_webhook', 'resend'].includes(body.email_mode) ? body.email_mode : cur.email_mode,
      sms_mode: ['manual_links', 'termii', 'smsgate', 'httpsms', 'webhook', 'fast2sms'].includes(body.sms_mode)
        ? body.sms_mode
        : cur.sms_mode,
      sender_name: body.sender_name !== undefined ? String(body.sender_name || '').trim() || cur.sender_name : cur.sender_name,
      sender_email: body.sender_email !== undefined ? String(body.sender_email || '').trim() || cur.sender_email : cur.sender_email,
      admin_notify_email:
        body.admin_notify_email !== undefined ? String(body.admin_notify_email || '').trim() || cur.admin_notify_email : cur.admin_notify_email,
      admin_notify_phone:
        body.admin_notify_phone !== undefined ? normalizePhone(body.admin_notify_phone) || cur.admin_notify_phone : cur.admin_notify_phone,
      brevo_api_key: secretField('brevo_api_key'),
      resend_api_key: secretField('resend_api_key'),
      gmail_webhook_url: nextGmailHook,
      termii_api_key: secretField('termii_api_key'),
      termii_base_url: nextTermiiBaseUrl,
      termii_sender_id:
        body.termii_sender_id !== undefined
          ? String(body.termii_sender_id || '').trim().slice(0, 11) || 'N-Alert'
          : cur.termii_sender_id || 'N-Alert',
      termii_channel: ['dnd', 'generic', 'whatsapp'].includes(body.termii_channel)
        ? body.termii_channel
        : cur.termii_channel || 'dnd',
      smsgate_username: body.smsgate_username !== undefined ? String(body.smsgate_username || '').trim() : cur.smsgate_username,
      smsgate_password: secretField('smsgate_password'),
      smsgate_server_url: nextSmsgateUrl,
      httpsms_api_key: secretField('httpsms_api_key'),
      httpsms_from_phone:
        body.httpsms_from_phone !== undefined ? normalizePhone(body.httpsms_from_phone) : cur.httpsms_from_phone,
      sms_webhook_url: nextSmsHook,
      fast2sms_api_key: secretField('fast2sms_api_key'),
      triggers: {
        ...cur.triggers,
        ...(body.triggers && typeof body.triggers === 'object' ? body.triggers : {}),
      },
    };
    await persist(next);
    return await getAdminOverview();
  }

  async function clearLogs() {
    const cur = await getConfig();
    await persist({ ...cur, logs: [] });
    return { ok: true };
  }

  async function sendEmail({ to, subject, text, paragraphs = [], event = 'general' }) {
    const cleanTo = String(to || '').trim();
    if (!cleanTo || !cleanTo.includes('@')) return { status: 'skipped', reason: 'No valid email' };
    const cfg = await getConfig();
    const html = wrapEmailHtml(subject, paragraphs.length ? paragraphs : [text]);
    const textBody = paragraphs.length ? paragraphs.join('\n\n') : String(text || '');

    if (!isEmailConfigured(cfg)) {
      console.log(`[FREE EMAIL LOG | ${event}] To: ${cleanTo} | Subject: ${subject}`);
      await appendLog({
        channel: 'email',
        event,
        recipient: cleanTo,
        subject,
        preview: textBody.slice(0, 140),
        status: 'logged',
        provider: 'not_configured',
      });
      return { status: 'logged' };
    }

    try {
      let ok = false;
      let errMsg = '';
      if (cfg.email_mode === 'brevo') {
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': cfg.brevo_api_key,
          },
          body: JSON.stringify({
            sender: { name: cfg.sender_name, email: cfg.sender_email },
            to: [{ email: cleanTo }],
            subject,
            htmlContent: html,
            textContent: textBody,
          }),
          signal: AbortSignal.timeout(7000),
        });
        ok = res.ok;
        if (!ok) errMsg = await res.text().catch(() => `HTTP ${res.status}`);
      } else if (cfg.email_mode === 'resend') {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.resend_api_key}`,
          },
          body: JSON.stringify({
            from: `${cfg.sender_name} <${cfg.sender_email}>`,
            to: [cleanTo],
            subject,
            html,
            text: textBody,
          }),
          signal: AbortSignal.timeout(7000),
        });
        ok = res.ok;
        if (!ok) errMsg = await res.text().catch(() => `HTTP ${res.status}`);
      } else if (cfg.email_mode === 'gmail_webhook') {
        if (!isSafeWebhookUrl(cfg.gmail_webhook_url)) throw new Error('Blocked unsafe Gmail webhook URL.');
        const res = await fetch(cfg.gmail_webhook_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: cleanTo,
            subject,
            text: textBody,
            html,
            senderName: cfg.sender_name,
          }),
          signal: AbortSignal.timeout(9000),
        });
        ok = res.ok;
        if (!ok) errMsg = await res.text().catch(() => `HTTP ${res.status}`);
      }

      await appendLog({
        channel: 'email',
        event,
        recipient: cleanTo,
        subject,
        preview: textBody.slice(0, 140),
        status: ok ? 'sent' : 'failed',
        provider: cfg.email_mode,
        error: ok ? undefined : String(errMsg).slice(0, 180),
      });
      return { status: ok ? 'sent' : 'failed', error: errMsg || undefined };
    } catch (err) {
      const msg = err?.message || 'Email request error';
      await appendLog({
        channel: 'email',
        event,
        recipient: cleanTo,
        subject,
        preview: textBody.slice(0, 140),
        status: 'failed',
        provider: cfg.email_mode,
        error: msg,
      });
      return { status: 'failed', error: msg };
    }
  }

  async function sendSms({ to, message, event = 'general' }) {
    const cleanTo = normalizePhone(to);
    if (!cleanTo || !/^\+\d{10,15}$/.test(cleanTo)) return { status: 'skipped', reason: 'Invalid phone' };
    const cfg = await getConfig();
    const cleanMsg = String(message || '').trim();

    if (!isSmsConfigured(cfg)) {
      console.log(`[FREE SMS LOG | ${event}] To: ${cleanTo} | Msg: ${cleanMsg}`);
      await appendLog({
        channel: 'sms',
        event,
        recipient: cleanTo,
        subject: `SMS · ${event}`,
        preview: cleanMsg.slice(0, 140),
        status: 'logged',
        provider: 'manual_links',
      });
      return { status: 'logged', links: buildSmsAndWhatsappLinks(cleanTo, cleanMsg) };
    }

    try {
      let ok = false;
      let errMsg = '';
      if (cfg.sms_mode === 'httpsms') {
        const res = await fetch('https://api.httpsms.com/v1/messages/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': cfg.httpsms_api_key,
          },
          body: JSON.stringify({
            from: cfg.httpsms_from_phone,
            to: cleanTo,
            content: cleanMsg,
          }),
          signal: AbortSignal.timeout(7000),
        });
        ok = res.ok;
        if (!ok) errMsg = await res.text().catch(() => `HTTP ${res.status}`);
      } else if (cfg.sms_mode === 'webhook') {
        if (!isSafeWebhookUrl(cfg.sms_webhook_url)) throw new Error('Blocked unsafe SMS webhook URL.');
        const res = await fetch(cfg.sms_webhook_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: cleanTo, message: cleanMsg, event }),
          signal: AbortSignal.timeout(7000),
        });
        ok = res.ok;
        if (!ok) errMsg = await res.text().catch(() => `HTTP ${res.status}`);
      } else if (cfg.sms_mode === 'termii') {
        const baseUrl = String(cfg.termii_base_url || TERMII_DEFAULT_BASE_URL).replace(/\/+$/, '');
        const endpoint = baseUrl.endsWith('/api/sms/send') ? baseUrl : `${baseUrl}/api/sms/send`;
        if (!isSafeWebhookUrl(endpoint)) {
          throw new Error('Blocked unsafe Termii Base URL');
        }
        const intlDigits = cleanTo.replace(/[^\d]/g, '');
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            api_key: cfg.termii_api_key,
            to: intlDigits,
            from: String(cfg.termii_sender_id || 'N-Alert').trim() || 'N-Alert',
            sms: cleanMsg,
            type: 'plain',
            channel: cfg.termii_channel || 'dnd',
          }),
          signal: AbortSignal.timeout(8000),
        });
        const data = await res.json().catch(() => ({}));
        ok = res.ok && (data.code === 'ok' || Boolean(data.message_id));
        if (!ok) {
          errMsg = data?.message || data?.error || `HTTP ${res.status}`;
        }
      } else if (cfg.sms_mode === 'smsgate') {
        const targetUrl = String(cfg.smsgate_server_url || SMSGATE_DEFAULT_URL).replace(/\/+$/, '');
        if (!isSafeWebhookUrl(targetUrl)) {
          throw new Error('Blocked unsafe SMSGate server URL');
        }
        const basicAuth = Buffer.from(`${cfg.smsgate_username}:${cfg.smsgate_password}`, 'utf8').toString('base64');
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${basicAuth}`,
          },
          body: JSON.stringify({
            textMessage: { text: cleanMsg },
            phoneNumbers: [cleanTo],
          }),
          signal: AbortSignal.timeout(8000),
        });
        const queued = await res.json().catch(() => ({}));
        if (!res.ok) {
          ok = false;
          errMsg = queued?.message || queued?.error || `HTTP ${res.status}`;
        } else if (queued?.id) {
          // Wait briefly and verify SMSGate's real phone delivery status (never leave OTP users stranded if device is offline or lacks SEND_SMS permission)
          let finalState = queued.state || 'Pending';
          for (const waitMs of [1000, 1000, 1200]) {
            await new Promise((r) => setTimeout(r, waitMs));
            const checkRes = await fetch(`${targetUrl}/${encodeURIComponent(queued.id)}`, {
              headers: { Authorization: `Basic ${basicAuth}` },
              signal: AbortSignal.timeout(5000),
            }).catch(() => null);
            if (!checkRes?.ok) continue;
            const st = await checkRes.json().catch(() => null);
            if (st?.state) finalState = st.state;
            const recErr = st?.recipients?.find((r) => r?.error)?.error;
            if (finalState === 'Failed' || st?.recipients?.some((r) => r?.state === 'Failed')) {
              ok = false;
              errMsg = recErr || st?.reason || 'SMSGate Android device failed to send SMS';
              break;
            }
            if (finalState !== 'Pending') {
              ok = true;
              break;
            }
          }
          if (finalState === 'Pending') {
            ok = false;
            errMsg = 'SMSGate phone did not pick up SMS yet (check SMS Gateway app & SEND_SMS permission)';
          }
        } else {
          ok = true;
        }
      } else if (cfg.sms_mode === 'fast2sms') {
        const local10 = cleanTo.replace(/^\+91/, '').replace(/[^\d]/g, '').slice(-10);
        const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            authorization: cfg.fast2sms_api_key,
          },
          body: JSON.stringify({
            route: 'q',
            message: cleanMsg,
            numbers: local10,
          }),
          signal: AbortSignal.timeout(7000),
        });
        ok = res.ok;
        if (!ok) errMsg = await res.text().catch(() => `HTTP ${res.status}`);
      }

      await appendLog({
        channel: 'sms',
        event,
        recipient: cleanTo,
        subject: `SMS · ${event}`,
        preview: cleanMsg.slice(0, 140),
        status: ok ? 'sent' : 'failed',
        provider: cfg.sms_mode,
        error: ok ? undefined : String(errMsg).slice(0, 180),
      });
      return { status: ok ? 'sent' : 'failed', error: errMsg || undefined, links: buildSmsAndWhatsappLinks(cleanTo, cleanMsg) };
    } catch (err) {
      const msg = err?.message || 'SMS request error';
      await appendLog({
        channel: 'sms',
        event,
        recipient: cleanTo,
        subject: `SMS · ${event}`,
        preview: cleanMsg.slice(0, 140),
        status: 'failed',
        provider: cfg.sms_mode,
        error: msg,
      });
      return { status: 'failed', error: msg, links: buildSmsAndWhatsappLinks(cleanTo, cleanMsg) };
    }
  }

  // Event Notification Dispatchers (never throw into caller flows)
  async function notifyRegistrationSubmitted(p) {
    try {
      const cfg = await getConfig();
      if (!cfg.triggers.on_registration) return;
      const smsMsg = `Rayagada Talented Awards: Hi ${p.full_name}, registration ${p.registration_code} for ${p.category_name || 'Awards'} (Season ${p.season_number || ''}) received. Please complete QR payment & wait for Admin approval.`;
      await Promise.allSettled([
        sendEmail({
          to: p.email,
          event: 'registration_submitted',
          subject: `Registration Received · ${p.registration_code}`,
          paragraphs: [
            `Hello ${p.full_name},`,
            `We have received your registration for ${p.category_name || 'Rayagada Talented Awards'} (Season ${p.season_number || ''}). Your Registration Code is ${p.registration_code}.`,
            `Once you submit your QR payment reference, our Admin team will verify and confirm your nomination.`,
          ],
        }),
        sendEmail({
          to: cfg.admin_notify_email,
          event: 'admin_new_registration',
          subject: `New Registration: ${p.full_name} (${p.registration_code})`,
          paragraphs: [
            `A new participant registered on Rayagada Talented Awards.`,
            `Name: ${p.full_name} | Code: ${p.registration_code} | Category: ${p.category_name || ''} | WhatsApp: ${p.whatsapp}`,
          ],
        }),
        sendSms({ to: p.whatsapp, message: smsMsg, event: 'registration_submitted' }),
      ]);
    } catch {
      // non-blocking
    }
  }

  async function notifyParticipantReviewed(p, approved, categoryName = '') {
    try {
      const cfg = await getConfig();
      if (!cfg.triggers.on_approval) return;
      const statusText = approved ? 'APPROVED & CONFIRMED' : 'NOT APPROVED / REJECTED';
      const smsMsg = approved
        ? `Congratulations ${p.full_name}! Your Rayagada Talented Awards registration (${p.registration_code}${categoryName ? `, ${categoryName}` : ''}) is APPROVED & CONFIRMED!`
        : `Rayagada Talented Awards Update: Payment/registration (${p.registration_code}) for ${p.full_name} could not be verified. Contact MMET +91 95565 78513.`;
      await Promise.allSettled([
        sendEmail({
          to: p.email,
          event: approved ? 'registration_approved' : 'registration_rejected',
          subject: `Registration ${statusText} · ${p.registration_code}`,
          paragraphs: [
            `Hello ${p.full_name},`,
            approved
              ? `Congratulations! Your payment has been verified by Maa Majhighariani Entertainment Trust and your registration (${p.registration_code}) is officially CONFIRMED.`
              : `Your registration/payment submission (${p.registration_code}) was marked as rejected/unverified. Please contact the trust office (+91 95565 78513) for assistance.`,
          ],
        }),
        sendSms({ to: p.whatsapp, message: smsMsg, event: approved ? 'registration_approved' : 'registration_rejected' }),
      ]);
    } catch {
      // non-blocking
    }
  }

  async function notifySeatBookingSubmitted(booking, seats = []) {
    try {
      const cfg = await getConfig();
      if (!cfg.triggers.on_seat_booking) return;
      const seatList = seats.map((s) => `${s.section_label} ${s.row_label}-${s.seat_number}`).join(', ');
      const smsMsg = `Rayagada Awards Seats (${booking.booking_code}): Hi ${booking.booker_name}, payment for ${seatList} (₹${booking.total_amount}) submitted. Awaiting Admin approval.`;
      await Promise.allSettled([
        sendSms({ to: booking.whatsapp, message: smsMsg, event: 'seat_booking_pending' }),
        booking.email
          ? sendEmail({
              to: booking.email,
              event: 'seat_booking_pending',
              subject: `Seat Booking Submitted · ${booking.booking_code}`,
              paragraphs: [
                `Hello ${booking.booker_name},`,
                `We received your auditorium seat booking (${booking.booking_code}) for: ${seatList} (Total ₹${booking.total_amount}).`,
                `Your seats are reserved pending Admin payment verification.`,
              ],
            })
          : Promise.resolve(),
        sendEmail({
          to: cfg.admin_notify_email,
          event: 'admin_new_seat_booking',
          subject: `New Seat Booking: ${booking.booker_name} (${booking.booking_code})`,
          paragraphs: [
            `New auditorium seat booking awaiting your approval in the Admin Console.`,
            `Name: ${booking.booker_name} | WhatsApp: ${booking.whatsapp} | Seats: ${seatList} | Amount: ₹${booking.total_amount}`,
          ],
        }),
      ]);
    } catch {
      // non-blocking
    }
  }

  async function notifySeatBookingReviewed(booking, confirmed) {
    try {
      const cfg = await getConfig();
      if (!cfg.triggers.on_seat_booking) return;
      const smsMsg = confirmed
        ? `Confirmed! Hi ${booking.booker_name}, your Rayagada Talented Awards auditorium seat booking (${booking.booking_code}, ₹${booking.total_amount}) is APPROVED & CONFIRMED!`
        : `Seat Booking Cancelled (${booking.booking_code}): Hi ${booking.booker_name}, your auditorium seat reservation was cancelled and seats released. Contact +91 95565 78513.`;
      await Promise.allSettled([
        sendSms({ to: booking.whatsapp, message: smsMsg, event: confirmed ? 'seat_booking_confirmed' : 'seat_booking_cancelled' }),
        booking.email
          ? sendEmail({
              to: booking.email,
              event: confirmed ? 'seat_booking_confirmed' : 'seat_booking_cancelled',
              subject: confirmed ? `Auditorium Seats Confirmed · ${booking.booking_code}` : `Seat Booking Cancelled · ${booking.booking_code}`,
              paragraphs: [
                `Hello ${booking.booker_name},`,
                confirmed
                  ? `Your auditorium seat booking (${booking.booking_code}) has been approved and confirmed by the MMET Admin.`
                  : `Your seat booking (${booking.booking_code}) has been rejected/cancelled and those seats were released.`,
              ],
            })
          : Promise.resolve(),
      ]);
    } catch {
      // non-blocking
    }
  }

  async function notifyVoterOtp(phone, code) {
    try {
      const cfg = await getConfig();
      if (!cfg.triggers.on_voter_otp) return { status: 'skipped' };
      const smsMsg = `Your Rayagada Talented Awards Voter OTP is ${code}. Valid for 10 minutes. Do not share this code.`;
      return await sendSms({ to: phone, message: smsMsg, event: 'voter_otp' });
    } catch {
      return { status: 'failed' };
    }
  }

  async function notifyContactInquiry({ name, email, phone, subject, message }) {
    try {
      const cfg = await getConfig();
      if (!cfg.triggers.on_contact) return;
      await Promise.allSettled([
        sendEmail({
          to: cfg.admin_notify_email,
          event: 'contact_inquiry',
          subject: `Contact Inquiry: ${subject || 'Website Message'} from ${name}`,
          paragraphs: [
            `New contact form inquiry submitted on Rayagada Talented Awards:`,
            `From: ${name} (${email}${phone ? `, Phone: ${phone}` : ''})`,
            `Message: ${message}`,
          ],
        }),
        sendEmail({
          to: email,
          event: 'contact_autoreply',
          subject: 'We received your message — Rayagada Talented Awards',
          paragraphs: [
            `Hello ${name},`,
            `Thank you for contacting Maa Majhighariani Entertainment Trust regarding "${subject || 'Rayagada Talented Awards'}". Our team will respond shortly.`,
          ],
        }),
      ]);
    } catch {
      // non-blocking
    }
  }

  async function notifyAnnouncementPublished(ann, { broadcastEmails = [], broadcastPhones = [] } = {}) {
    try {
      const cfg = await getConfig();
      if (!cfg.triggers.on_announcement) return { sent_emails: 0, sent_sms: 0 };
      await appendLog({
        channel: 'in_app',
        event: 'announcement_published',
        recipient: 'All Website & Android App Visitors',
        subject: ann.title,
        preview: String(ann.message || '').slice(0, 140),
        status: 'sent',
        provider: 'live_bell_and_push',
      });

      const uniqEmails = [...new Set(broadcastEmails.map((e) => String(e || '').trim().toLowerCase()).filter((e) => e.includes('@')))].slice(0, 40);
      const uniqPhones = [...new Set(broadcastPhones.map((p) => normalizePhone(p)).filter((p) => /^\+\d{10,15}$/.test(p)))].slice(0, 40);

      let sentEmails = 0;
      let sentSms = 0;
      if (uniqEmails.length && isEmailConfigured(cfg)) {
        const res = await Promise.allSettled(
          uniqEmails.map((em) =>
            sendEmail({
              to: em,
              event: 'announcement_broadcast',
              subject: `${ann.title} — Rayagada Talented Awards`,
              paragraphs: [ann.message, `Tag: ${ann.tag || 'Official Update'}`],
            })
          )
        );
        sentEmails = res.filter((r) => r.status === 'fulfilled' && r.value?.status === 'sent').length;
      }
      if (uniqPhones.length && isSmsConfigured(cfg)) {
        const smsText = `Rayagada Awards Update: ${ann.title} - ${ann.message}`.slice(0, 155);
        const res = await Promise.allSettled(
          uniqPhones.map((ph) => sendSms({ to: ph, message: smsText, event: 'announcement_broadcast' }))
        );
        sentSms = res.filter((r) => r.status === 'fulfilled' && r.value?.status === 'sent').length;
      }
      return { sent_emails: sentEmails, sent_sms: sentSms };
    } catch {
      return { sent_emails: 0, sent_sms: 0 };
    }
  }

  return {
    getPublicStatus,
    getAdminOverview,
    updateConfig,
    clearLogs,
    sendEmail,
    sendSms,
    notifyRegistrationSubmitted,
    notifyParticipantReviewed,
    notifySeatBookingSubmitted,
    notifySeatBookingReviewed,
    notifyVoterOtp,
    notifyContactInquiry,
    notifyAnnouncementPublished,
  };
}
