import React, { useEffect, useState } from 'react';
import {
  Mail,
  MessageSquare,
  Send,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Trash2,
  Copy,
  BellRing,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest, formatDateTime } from '../api.js';

const APPS_SCRIPT_CODE = `function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  GmailApp.sendEmail(d.to, d.subject, d.text || '', {
    htmlBody: d.html || '',
    name: d.senderName || 'Rayagada Talented Awards'
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export default function AdminNotificationsTab({ onNotice }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({
    email_mode: 'none',
    sms_mode: 'manual_links',
    sender_name: 'Rayagada Talented Awards · MMET',
    sender_email: 'mmetrgda@gmail.com',
    admin_notify_email: 'rayagadatelentedawards@gmail.com',
    admin_notify_phone: '+919556578513',
    brevo_api_key: '',
    resend_api_key: '',
    gmail_webhook_url: '',
    termii_api_key: '',
    termii_base_url: 'https://v4.api.termii.com',
    termii_sender_id: 'N-Alert',
    termii_channel: 'dnd',
    smsgate_username: '',
    smsgate_password: '',
    smsgate_server_url: 'https://api.sms-gate.app/3rdparty/v1/messages',
    httpsms_api_key: '',
    httpsms_from_phone: '',
    sms_webhook_url: '',
    fast2sms_api_key: '',
    triggers: {
      on_registration: true,
      on_approval: true,
      on_seat_booking: true,
      on_voter_otp: true,
      on_announcement: true,
      on_contact: true,
    },
  });
  const [testEmailTo, setTestEmailTo] = useState('rayagadatelentedawards@gmail.com');
  const [testSmsTo, setTestSmsTo] = useState('+919556578513');
  const [busy, setBusy] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [secEvents, setSecEvents] = useState([]);

  const loadConfig = async () => {
    try {
      const [res, sec] = await Promise.all([
        apiRequest('/api/admin/notifications', { auth: 'admin' }),
        apiRequest('/api/admin/security-events', { auth: 'admin' }).catch(() => ({ events: [] })),
      ]);
      setData(res);
      setSecEvents(sec?.events || []);
      if (res?.config) {
        setForm((prev) => ({
          ...prev,
          ...res.config,
          triggers: { ...prev.triggers, ...(res.config.triggers || {}) },
        }));
      }
    } catch (err) {
      onNotice?.({ type: 'error', text: err.message });
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/api/admin/notifications', {
        method: 'PATCH',
        auth: 'admin',
        body: form,
      });
      setData(res);
      onNotice?.({ type: 'success', text: 'Free Email & SMS Notification settings saved!' });
    } catch (err) {
      onNotice?.({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async (channel) => {
    setBusy(true);
    try {
      const res = await apiRequest('/api/admin/notifications/test', {
        method: 'POST',
        auth: 'admin',
        body: {
          channel,
          to: channel === 'email' ? testEmailTo : testSmsTo,
        },
      });
      if (res.overview) setData(res.overview);
      const st = res?.result?.status;
      onNotice?.({
        type: st === 'failed' ? 'error' : 'success',
        text:
          st === 'sent'
            ? `Test ${channel.toUpperCase()} delivered cleanly!`
            : st === 'logged'
              ? `Logged locally (${channel.toUpperCase()} provider not connected yet — paste a free webhook/API key above to dispatch externally).`
              : `Test ${channel.toUpperCase()} failed: ${res?.result?.error || 'Check key/URL'}`,
      });
    } catch (err) {
      onNotice?.({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Status Banner */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: '1.22rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <BellRing size={18} color="var(--gold)" /> Free Email &amp; SMS Notification Setup
          </h2>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Configure ₹0 automated Email &amp; Android SIM SMS gateways, event triggers, and inspect live delivery logs.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className={`badge ${data?.email_ready ? 'badge-green' : 'badge-amber'}`}>
            <Mail size={12} /> Free Email: {data?.email_ready ? `${form.email_mode} Active` : 'Setup Pending'}
          </span>
          <span className={`badge ${data?.sms_ready ? 'badge-green' : 'badge-gold'}`}>
            <MessageSquare size={12} /> SMS: {data?.sms_ready ? `${form.sms_mode} Active` : '1-Tap SIM Ready'}
          </span>
        </div>
      </div>

      {/* Main Config Form */}
      <form onSubmit={handleSave} className="grid-2" style={{ alignItems: 'start' }}>
        {/* Free Email Setup */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Mail size={17} color="var(--gold)" /> 1. Free Email Provider
          </h3>

          <div className="form-field">
            <label className="form-label">Select Free Email Channel</label>
            <select
              className="select"
              value={form.email_mode}
              onChange={(e) => setForm({ ...form, email_mode: e.target.value })}
            >
              <option value="none">Log Only (No External Emails Yet)</option>
              <option value="gmail_webhook">Free Gmail Webhook (Google Apps Script — ₹0 / Daily Quota)</option>
              <option value="brevo">Brevo Free Tier (300 Free Emails/Day API Key)</option>
              <option value="resend">Resend Free Tier (100 Free Emails/Day API Key)</option>
            </select>
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label className="form-label">Sender Name</label>
              <input
                className="input"
                value={form.sender_name}
                onChange={(e) => setForm({ ...form, sender_name: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label className="form-label">Sender Email</label>
              <input
                className="input"
                type="email"
                value={form.sender_email}
                onChange={(e) => setForm({ ...form, sender_email: e.target.value })}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Admin Alert Email (Receives Contact &amp; New Entry Alerts)</label>
            <input
              className="input"
              type="email"
              value={form.admin_notify_email}
              onChange={(e) => setForm({ ...form, admin_notify_email: e.target.value })}
            />
          </div>

          {form.email_mode === 'gmail_webhook' && (
            <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--gold-bright)' }}>1-Minute Free Gmail Setup:</strong> Open{' '}
                <code style={{ color: 'var(--gold-bright)' }}>script.google.com</code>, paste this snippet, click{' '}
                <strong>Deploy &gt; New deployment &gt; Web app (Anyone)</strong>, and paste the Web App URL below:
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 10,
                  borderRadius: 10,
                  background: '#10041c',
                  fontSize: '0.72rem',
                  overflowX: 'auto',
                  color: '#e9d5ff',
                }}
              >
                {APPS_SCRIPT_CODE}
              </pre>
              <button type="button" className="btn btn-outline btn-sm" style={{ alignSelf: 'flex-start' }} onClick={handleCopyScript}>
                <Copy size={13} /> {copiedScript ? 'Copied Script!' : 'Copy Google Apps Script Code'}
              </button>
              <div className="form-field">
                <label className="form-label">Gmail Apps Script Web App URL</label>
                <input
                  className="input"
                  value={form.gmail_webhook_url}
                  onChange={(e) => setForm({ ...form, gmail_webhook_url: e.target.value })}
                  placeholder="https://script.google.com/macros/s/.../exec"
                />
              </div>
            </div>
          )}

          {form.email_mode === 'brevo' && (
            <div className="form-field">
              <label className="form-label">Brevo Free API Key (SMTP &amp; API &gt; API Keys)</label>
              <input
                className="input"
                value={form.brevo_api_key}
                onChange={(e) => setForm({ ...form, brevo_api_key: e.target.value })}
                placeholder="xkeysib-..."
              />
            </div>
          )}

          {form.email_mode === 'resend' && (
            <div className="form-field">
              <label className="form-label">Resend Free API Key</label>
              <input
                className="input"
                value={form.resend_api_key}
                onChange={(e) => setForm({ ...form, resend_api_key: e.target.value })}
                placeholder="re_..."
              />
            </div>
          )}

          <div className="card-soft" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 180 }}
              value={testEmailTo}
              onChange={(e) => setTestEmailTo(e.target.value)}
              placeholder="Recipient email for test"
            />
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => handleTest('email')}>
              <Send size={13} /> Send Test Email
            </button>
          </div>
        </div>

        {/* Free SMS Setup + Event Toggles */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquare size={17} color="var(--gold)" /> 2. Free SMS Notification Setup
          </h3>

          <div className="form-field">
            <label className="form-label">Select Free SMS Method</label>
            <select
              className="select"
              value={form.sms_mode}
              onChange={(e) => setForm({ ...form, sms_mode: e.target.value })}
            >
              <option value="manual_links">Built-in 1-Tap Free SIM SMS &amp; WhatsApp Buttons (₹0 Zero Setup)</option>
              <option value="termii">Termii Cloud SMS API — v4.api.termii.com (API Key + Sender ID)</option>
              <option value="smsgate">SMSGate Free Android SIM Gateway — api.sms-gate.app (₹0 Auto SIM SMS)</option>
              <option value="httpsms">httpSMS Free Android Phone SIM Gateway (Automated SIM SMS)</option>
              <option value="webhook">Custom Android SMS Gateway Webhook URL</option>
              <option value="fast2sms">Fast2SMS API Key</option>
            </select>
          </div>

          {form.sms_mode === 'termii' && (
            <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Connected via <strong style={{ color: 'var(--gold-bright)' }}>Termii v4 API</strong> (`POST /api/sms/send`).
                Note: For Indian `+91` delivery, ensure an approved Sender ID and DLT template are active on your Termii dashboard.
              </div>
              <div className="form-field">
                <label className="form-label">Termii API Key</label>
                <input
                  className="input"
                  type="password"
                  value={form.termii_api_key || ''}
                  onChange={(e) => setForm({ ...form, termii_api_key: e.target.value })}
                  placeholder="Paste Termii API key (tlv_...)"
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                <div className="form-field">
                  <label className="form-label">Termii Base URL</label>
                  <input
                    className="input"
                    value={form.termii_base_url || 'https://v4.api.termii.com'}
                    onChange={(e) => setForm({ ...form, termii_base_url: e.target.value })}
                    placeholder="https://v4.api.termii.com"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Sender ID (3-11 chars)</label>
                  <input
                    className="input"
                    value={form.termii_sender_id || 'N-Alert'}
                    onChange={(e) => setForm({ ...form, termii_sender_id: e.target.value })}
                    placeholder="N-Alert or approved ID"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Delivery Channel</label>
                  <select
                    className="select"
                    value={form.termii_channel || 'dnd'}
                    onChange={(e) => setForm({ ...form, termii_channel: e.target.value })}
                  >
                    <option value="dnd">dnd (OTP / Transactional Alerts)</option>
                    <option value="generic">generic (Promotional Route)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {form.sms_mode === 'smsgate' && (
            <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--gold-bright)' }}>₹0 India (+91) Auto SMS via your Android SIM:</strong>{' '}
                Install the free open-source <strong>SMS Gateway for Android</strong> app (<code>sms-gate.app</code> / GitHub{' '}
                <code>capcom6/android-sms-gateway</code>), switch on <strong>Cloud Server</strong> in the app, and paste the app&apos;s
                generated Username &amp; Password below. Zero per-SMS cost outside your regular SIM unlimited SMS pack!
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                <div className="form-field">
                  <label className="form-label">SMSGate Username</label>
                  <input
                    className="input"
                    value={form.smsgate_username || ''}
                    onChange={(e) => setForm({ ...form, smsgate_username: e.target.value })}
                    placeholder="e.g. X7B9K2"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">SMSGate Password</label>
                  <input
                    className="input"
                    type="password"
                    value={form.smsgate_password || ''}
                    onChange={(e) => setForm({ ...form, smsgate_password: e.target.value })}
                    placeholder="Paste app password"
                  />
                </div>
              </div>
              <div className="form-field">
                <label className="form-label">SMSGate Cloud Endpoint URL (Default works out of the box)</label>
                <input
                  className="input"
                  value={form.smsgate_server_url || 'https://api.sms-gate.app/3rdparty/v1/messages'}
                  onChange={(e) => setForm({ ...form, smsgate_server_url: e.target.value })}
                  placeholder="https://api.sms-gate.app/3rdparty/v1/messages"
                />
              </div>
            </div>
          )}

          {form.sms_mode === 'httpsms' && (
            <div className="card-soft" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Install the free <strong>httpSMS</strong> Android app on your phone using your own SIM SMS pack, sign in at{' '}
                <code style={{ color: 'var(--gold-bright)' }}>httpsms.com</code>, and paste your free API key &amp; phone number below for ₹0 automated SMS OTP &amp; alerts:
              </div>
              <div className="form-field">
                <label className="form-label">httpSMS API Key</label>
                <input
                  className="input"
                  value={form.httpsms_api_key}
                  onChange={(e) => setForm({ ...form, httpsms_api_key: e.target.value })}
                  placeholder="Paste httpSMS API key"
                />
              </div>
              <div className="form-field">
                <label className="form-label">Sender Android SIM Phone (+91...)</label>
                <input
                  className="input"
                  value={form.httpsms_from_phone}
                  onChange={(e) => setForm({ ...form, httpsms_from_phone: e.target.value })}
                  placeholder="+919556578513"
                />
              </div>
            </div>
          )}

          {form.sms_mode === 'webhook' && (
            <div className="form-field">
              <label className="form-label">SMS Gateway Webhook URL (POST JSON {'{ to, message }'})</label>
              <input
                className="input"
                value={form.sms_webhook_url}
                onChange={(e) => setForm({ ...form, sms_webhook_url: e.target.value })}
                placeholder="https://..."
              />
            </div>
          )}

          {form.sms_mode === 'fast2sms' && (
            <div className="form-field">
              <label className="form-label">Fast2SMS API Key</label>
              <input
                className="input"
                value={form.fast2sms_api_key}
                onChange={(e) => setForm({ ...form, fast2sms_api_key: e.target.value })}
                placeholder="Fast2SMS authorization key"
              />
            </div>
          )}

          <div>
            <div className="form-label" style={{ marginBottom: 8 }}>Notification Event Triggers</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
              {[
                ['on_registration', 'Talent Registration Received'],
                ['on_approval', 'Admin Payment Approval/Reject'],
                ['on_seat_booking', 'Auditorium Seat Booking & Confirm'],
                ['on_voter_otp', 'Voter Phone OTP SMS'],
                ['on_announcement', 'New Announcement Alerts'],
                ['on_contact', 'Contact Inquiry Auto-Email'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  className="card-soft"
                  style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', cursor: 'pointer', fontSize: '0.82rem' }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(form.triggers?.[key])}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        triggers: { ...form.triggers, [key]: e.target.checked },
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="card-soft" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 160 }}
              value={testSmsTo}
              onChange={(e) => setTestSmsTo(e.target.value)}
              placeholder="+919556578513"
            />
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => handleTest('sms')}>
              <Send size={13} /> Send Test SMS
            </button>
          </div>

          <button type="submit" className="btn btn-gold" disabled={busy}>
            <Save size={15} /> {busy ? 'Saving Settings...' : 'Save Free Email & SMS Settings'}
          </button>
        </div>
      </form>

      {/* Delivery Log Table */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>Recent Email, SMS &amp; App Notification Logs ({data?.logs?.length || 0})</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadConfig}>
              <RefreshCw size={13} /> Refresh
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={async () => {
                await apiRequest('/api/admin/notifications/logs', { method: 'DELETE', auth: 'admin' });
                await loadConfig();
              }}
            >
              <Trash2 size={13} color="#fda4af" /> Clear
            </button>
          </div>
        </div>

        {!data?.logs?.length ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            No notifications logged yet. Registrations, OTPs, seat bookings, approvals, and announcements appear here automatically.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Channel</th>
                  <th>Recipient</th>
                  <th>Subject / Preview</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {data.logs.map((log) => (
                  <tr key={log.id}>
                    <td>
                      <span className="badge badge-purple" style={{ fontSize: '0.66rem' }}>
                        {log.channel} · {log.provider}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>{log.recipient}</td>
                    <td style={{ fontSize: '0.82rem', maxWidth: 320 }}>
                      <strong style={{ display: 'block', color: 'var(--gold-bright)' }}>{log.subject}</strong>
                      <span style={{ color: 'var(--text-muted)' }}>{log.preview}</span>
                      {log.error && (
                        <div style={{ color: '#fda4af', fontSize: '0.75rem', marginTop: 2 }}>{log.error}</div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          log.status === 'sent'
                            ? 'badge-green'
                            : log.status === 'failed'
                              ? 'badge-crimson'
                              : 'badge-amber'
                        }`}
                      >
                        {log.status === 'sent' ? <CheckCircle2 size={11} /> : log.status === 'failed' ? <AlertCircle size={11} /> : null}
                        {log.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                      {formatDateTime(log.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Security Shield Monitor */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} color="#6ee7b7" /> Tight Security Shield &amp; Blocked Attacks
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Active protections: Brute-force 15-min lockout, Rate limits, Strict CSP/CORS Origin Guard, Unsafe HTML/SVG Upload Blocker, SSRF Webhook Filter, and Masked Public Lookups.
            </p>
          </div>
          <span className="badge badge-green">Active</span>
        </div>
        {!secEvents.length ? (
          <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.86rem' }}>
            Zero suspicious attack attempts blocked in the current server uptime window.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {secEvents.slice(0, 15).map((ev) => (
              <div key={ev.id} className="card-soft" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: '10px 12px', fontSize: '0.82rem' }}>
                <div>
                  <span className="badge badge-crimson" style={{ marginRight: 8, fontSize: '0.65rem' }}>{ev.type}</span>
                  <span>{ev.detail}</span>
                </div>
                <span style={{ color: 'var(--text-dim)', fontSize: '0.75rem' }}>
                  IP: {ev.ip} · {formatDateTime(ev.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
