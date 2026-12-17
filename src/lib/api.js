// Thin fetch wrapper. Admin calls send the saved token.
const TOKEN_KEY = 'dk_admin_token';
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
export const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } };

export class ApiError extends Error { constructor(msg, status) { super(msg); this.status = status; } }

async function call(method, url, body, auth) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) headers.Authorization = 'Bearer ' + getToken();
  let res;
  try { res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new ApiError('Cannot reach the server. Check your connection and try again.', 0); }
  const text = await res.text();
  let data = null; try { data = text ? JSON.parse(text) : null; } catch { /* not json */ }
  if (!res.ok) {
    if (res.status === 401 && auth) { setToken(''); window.dispatchEvent(new Event('dk:signout')); }
    throw new ApiError((data && data.error) || 'Request failed (' + res.status + ')', res.status);
  }
  return data;
}
export const api = {
  get: (u) => call('GET', u), post: (u, b) => call('POST', u, b ?? {}), 
};
export const adminApi = {
  get: (u) => call('GET', '/api/admin' + u, undefined, true),
  post: (u, b) => call('POST', '/api/admin' + u, b ?? {}, true),
  patch: (u, b) => call('PATCH', '/api/admin' + u, b ?? {}, true),
  del: (u) => call('DELETE', '/api/admin' + u, undefined, true),
  csv: async (qs) => {
    const r = await fetch('/api/admin/orders.csv?' + qs, { headers: { Authorization: 'Bearer ' + getToken() } });
    if (!r.ok) throw new ApiError('Export failed', r.status);
    return r.blob();
  },
};
export const rs = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
export const imgSrc = (u) => u || '/assets/img/logo.webp';
export const fmtTime = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return ((h % 12) || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'am' : 'pm'); };
export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
export function hoursSummary(h) {
  if (!h) return '';
  const groups = [];
  DAY_KEYS.forEach((d) => {
    const x = h[d], label = x.closed ? 'Closed' : fmtTime(x.open) + ' – ' + fmtTime(x.close), last = groups[groups.length - 1];
    if (last && last.label === label) last.days.push(d); else groups.push({ label, days: [d] });
  });
  return groups.map((g) => (g.days.length === 7 ? 'Every day' : g.days.length === 1 ? DAY_NAMES[g.days[0]].slice(0, 3) : DAY_NAMES[g.days[0]].slice(0, 3) + '–' + DAY_NAMES[g.days[g.days.length - 1]].slice(0, 3)) + ': ' + g.label).join(' · ');
}
