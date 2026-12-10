/**
 * Lightweight API client with HTTP-only cookie support and CSRF headers.
 */

const rawApiUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = rawApiUrl ? `${rawApiUrl}/api/v1` : '/api/v1';

/**
 * Execute an API fetch request.
 *
 * @param {string} endpoint
 * @param {RequestInit} [options]
 * @returns {Promise<any>}
 */
export async function apiRequest(endpoint, options = {}) {
  const url = endpoint.startsWith('/')
    ? `${API_BASE}${endpoint}`
    : `${API_BASE}/${endpoint}`;

  const defaultHeaders = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest', // Satisfies backend CSRF protection
  };

  if (options.body && typeof options.body === 'string') {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    ...options,
    credentials: 'include', // Sends HTTP-only auth cookies
    headers: {
      ...defaultHeaders,
      ...(options.headers || {}),
    },
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const baseMessage =
      data?.error?.message ||
      data?.message ||
      `Request failed with status ${response.status}`;
    const detailMessages = Array.isArray(data?.error?.details)
      ? data.error.details
          .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
          .filter(Boolean)
          .join('; ')
      : '';
    const errorMessage = detailMessages
      ? `${baseMessage} (${detailMessages})`
      : baseMessage;
    const error = new Error(errorMessage);
    error.status = response.status;
    error.code = data?.error?.code;
    error.details = data?.error?.details;
    throw error;
  }

  return data;
}
