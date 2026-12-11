import { isStandaloneApkMode, handleStandaloneApi } from './demoStore.js';

export const getVoterToken = () => localStorage.getItem('rta_voter_token') || '';
export const setVoterToken = (token) => {
  if (token) localStorage.setItem('rta_voter_token', token);
  else localStorage.removeItem('rta_voter_token');
};

export const getAdminToken = () => localStorage.getItem('rta_admin_token') || '';
export const setAdminToken = (token) => {
  if (token) localStorage.setItem('rta_admin_token', token);
  else localStorage.removeItem('rta_admin_token');
};

export async function apiRequest(url, { method = 'GET', body, auth = 'none', isFormData = false } = {}) {
  if (isStandaloneApkMode()) {
    const token = auth === 'voter' ? getVoterToken() : auth === 'admin' ? getAdminToken() : '';
    return handleStandaloneApi(url, { method, body, token, isFormData });
  }

  const headers = {};
  if (auth === 'voter') {
    const token = getVoterToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } else if (auth === 'admin') {
    const token = getAdminToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let payload = body;
  if (body && !isFormData) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(url, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

// Interpret naive YYYY-MM-DDTHH:mm inputs in India Standard Time (+05:30)
export function parseIstTimestamp(str) {
  if (!str) return NaN;
  const s = String(str).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    return new Date(`${s}${s.length === 16 ? ':00' : ''}+05:30`).getTime();
  }
  return new Date(s).getTime();
}

export function formatDateTime(str) {
  if (!str) return '—';
  const ms = parseIstTimestamp(str);
  if (Number.isNaN(ms)) return str;
  return new Date(ms).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(str) {
  if (!str) return '—';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(str).trim())
    ? new Date(`${str.trim()}T00:00:00+05:30`)
    : new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
