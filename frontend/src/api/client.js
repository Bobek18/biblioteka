/** Тонкий клієнт REST API з автоматичною передачею JWT */
const TOKEN_KEY = 'library_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/api${url}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Помилка ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const qs = (params = {}) => {
  const p = Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== null);
  return p.length ? `?${new URLSearchParams(p)}` : '';
};

export const api = {
  login: (email, password) => request('POST', '/auth/login', { email, password }),
  register: (data) => request('POST', '/auth/register', data),
  me: () => request('GET', '/auth/me'),

  books: (params) => request('GET', `/books${qs(params)}`),
  book: (id) => request('GET', `/books/${id}`),
  createBook: (d) => request('POST', '/books', d),
  updateBook: (id, d) => request('PUT', `/books/${id}`, d),
  deleteBook: (id) => request('DELETE', `/books/${id}`),
  addCopy: (id, d) => request('POST', `/books/${id}/copies`, d),
  updateCopy: (id, d) => request('PUT', `/copies/${id}`, d),
  genres: () => request('GET', '/genres'),
  createGenre: (name) => request('POST', '/genres', { name }),

  readers: (params) => request('GET', `/readers${qs(params)}`),
  reader: (id) => request('GET', `/readers/${id}`),
  createReader: (d) => request('POST', '/readers', d),
  updateReader: (id, d) => request('PUT', `/readers/${id}`, d),
  deleteReader: (id) => request('DELETE', `/readers/${id}`),
  categories: () => request('GET', '/categories'),
  updateCategory: (code, d) => request('PUT', `/categories/${code}`, d),

  loans: (params) => request('GET', `/loans${qs(params)}`),
  quote: (d) => request('POST', '/loans/quote', d),
  issue: (d) => request('POST', '/loans', d),
  extend: (id, days) => request('POST', `/loans/${id}/extend`, { days }),
  previewReturn: (id, d) => request('POST', `/loans/${id}/return/preview`, d),
  returnBook: (id, d) => request('POST', `/loans/${id}/return`, d),
  markLost: (id, d) => request('POST', `/loans/${id}/lost`, d),

  reports: () => request('GET', '/reports'),
  report: (code, params) => request('GET', `/reports/${code}${qs(params)}`),
  dashboard: () => request('GET', '/dashboard'),
  settings: () => request('GET', '/settings'),
  saveSettings: (d) => request('PUT', '/settings', d),

  myLoans: () => request('GET', '/me/loans'),
  myNotifications: () => request('GET', '/me/notifications'),
  readNotifications: () => request('POST', '/me/notifications/read'),
  myQuote: (d) => request('POST', '/me/quote', d),
};
