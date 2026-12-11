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

export function formatDateTime(str) {
  if (!str) return '—';
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(str) {
  if (!str) return '—';
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
