const API_BASE = '/api';

async function request(url, options = {}) {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(err.error || 'Request failed');
  }

  return response.json();
}

// Stats
export const getStats = () => request('/stats');

// Jobs
export const getJobs = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request(`/jobs?${qs}`);
};
export const getJob = (id) => request(`/jobs/${id}`);
export const deleteJob = (id) => request(`/jobs/${id}`, { method: 'DELETE' });

// Applications
export const getApplications = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request(`/applications?${qs}`);
};
export const createApplication = (data) =>
  request('/applications', { method: 'POST', body: JSON.stringify(data) });
export const updateApplication = (id, data) =>
  request(`/applications/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
export const deleteApplication = (id) =>
  request(`/applications/${id}`, { method: 'DELETE' });

// Scraper
export const runScraper = (data) =>
  request('/scraper/run-sync', { method: 'POST', body: JSON.stringify(data) });
export const getScraperStatus = () => request('/scraper/status');
export const getScraperSources = () => request('/scraper/sources');

// Email
export const sendEmail = (data) =>
  request('/email/send', { method: 'POST', body: JSON.stringify(data) });
export const verifyEmail = () => request('/email/verify');
export const getTemplates = () => request('/email/templates');
export const createTemplate = (data) =>
  request('/email/templates', { method: 'POST', body: JSON.stringify(data) });
export const updateTemplate = (id, data) =>
  request(`/email/templates/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const getCvInfo = () => request('/email/cv');

export const uploadCv = async (file) => {
  const formData = new FormData();
  formData.append('cv', file);
  const response = await fetch(`${API_BASE}/email/upload-cv`, {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(err.error || 'Upload failed');
  }
  return response.json();
};

// Settings
export const getSettings = () => request('/settings');
export const updateSettings = (data) =>
  request('/settings', { method: 'PUT', body: JSON.stringify(data) });
export const getProfiles = () => request('/settings/profiles');
export const createProfile = (data) =>
  request('/settings/profiles', { method: 'POST', body: JSON.stringify(data) });
export const deleteProfile = (id) =>
  request(`/settings/profiles/${id}`, { method: 'DELETE' });
