/**
 * API client — fetch wrapper for all /api/* endpoints.
 */

const BASE_URL = '/api';

async function request(endpoint, body) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `API error ${res.status}`);
  }
  return res.json();
}

export const api = {
  prices:       (body) => request('/prices', body),
  backtest:     (body) => request('/backtest', body),
  risk:         (body) => request('/risk', body),
  optimize:     (body) => request('/optimize', body),
  stress:       (body) => request('/stress', body),
  correlations: (body) => request('/correlations', body),
  indicators:   (body) => request('/indicators', body),
};
