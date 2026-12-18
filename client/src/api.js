const API = '/api';

function getToken() {
  return localStorage.getItem('hr_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('hr_token', token);
  else localStorage.removeItem('hr_token');
}

export function isLoggedIn() {
  return !!getToken();
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

// Public
export const getJobs = (status = 'open') => request(`/jobs?status=${status}`);
export const searchJobs = (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return request(`/search${q ? `?${q}` : ''}`);
};
export const searchFreelanceJobs = (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return request(`/freelance/search${q ? `?${q}` : ''}`);
};
export const askJobAssistant = (message) =>
  request('/chat', { method: 'POST', body: JSON.stringify({ message }) });
export const getJob = (id) => request(`/jobs/${id}`);
export const applyToJob = (id, body) =>
  request(`/jobs/${id}/apply`, { method: 'POST', body: JSON.stringify(body) });

// Admin
export const login = (username, password) =>
  request('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });

export const getAdminJobs = () => request('/admin/jobs');
export const createJob = (body) =>
  request('/admin/jobs', { method: 'POST', body: JSON.stringify(body) });
export const updateJob = (id, body) =>
  request(`/admin/jobs/${id}`, { method: 'PUT', body: JSON.stringify(body) });
export const deleteJob = (id) =>
  request(`/admin/jobs/${id}`, { method: 'DELETE' });

export const getApplications = (params = {}) => {
  const q = new URLSearchParams(params).toString();
  return request(`/admin/applications${q ? `?${q}` : ''}`);
};
export const updateApplication = (id, body) =>
  request(`/admin/applications/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
