import axios from 'axios';
import { localizeApiPayload } from '../i18n/translate';

/** Backend base URL, configurable at build time via VITE_API_URL. */
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/** Shared axios instance used by every page. */
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json' },
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('tomato_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A 401 means the session is gone: clear it and let the app react.
api.interceptors.response.use(
  (response) => {
    // Localize guidance text without touching canonical labels, IDs or scores.
    if (response?.data && !(typeof Blob !== 'undefined' && response.data instanceof Blob)) {
      response.data = localizeApiPayload(response.config?.url || '', response.data);
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('tomato_token');
      localStorage.removeItem('tomato_user');
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  },
);

/**
 * Resolve an image path from the API into something the browser can load.
 * Relative paths coming from the backend look like "/uploads/3/file.jpg".
 */
export function imageUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;

  const base = API_BASE_URL.replace(/\/+$/, '');
  const relative = path.startsWith('/') ? path : `/${path}`;
  return `${base}${relative}`;
}

export default api;
