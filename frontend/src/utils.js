/**
 * Shared utilities — Plotly theme, toasts, formatters.
 * Institutional charcoal/teal chart theme.
 */

/** Default Plotly layout — dark institutional */
export function plotlyLayout(title, overrides = {}) {
  return {
    title: title ? { text: title, font: { family: 'Inter', size: 14, color: '#b0b8c9' }, x: 0, xanchor: 'left' } : undefined,
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter', color: '#6c7a92', size: 11 },
    margin: { t: title ? 40 : 20, r: 24, b: 44, l: 56 },
    xaxis: {
      gridcolor: 'rgba(255,255,255,0.03)',
      zerolinecolor: 'rgba(255,255,255,0.05)',
      tickfont: { size: 10 },
      ...(overrides.xaxis || {}),
    },
    yaxis: {
      gridcolor: 'rgba(255,255,255,0.03)',
      zerolinecolor: 'rgba(255,255,255,0.05)',
      tickfont: { size: 10 },
      ...(overrides.yaxis || {}),
    },
    legend: {
      font: { color: '#6c7a92', size: 11 },
      bgcolor: 'rgba(0,0,0,0)',
      borderwidth: 0,
      orientation: 'h',
      y: -0.15,
    },
    ...overrides,
  };
}

export const plotlyConfig = { responsive: true, displayModeBar: false };

/** Show a toast */
export function showToast(message, type = 'error') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span class="toast-icon">${type === 'error' ? '✕' : '✓'}</span><span>${message}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6000);
}

/** Show an inline error block */
export function errorBlockHtml(message) {
  return `
    <div class="error-block">
      <strong>Request Failed</strong>
      ${message}
    </div>`;
}

/** Format a metric card */
export function metricHtml(label, value, suffix = '%') {
  const num = parseFloat(value);
  const cls = num > 0 ? 'positive' : num < 0 ? 'negative' : 'neutral';
  return `
    <div class="metric-card">
      <div class="metric-label">${label}</div>
      <div class="metric-value ${cls}">${value}${suffix}</div>
    </div>`;
}

/** Loading spinner */
export function loadingHtml(text = 'Processing request…') {
  return `
    <div class="loading-overlay">
      <div class="big-spinner"></div>
      <p>${text}</p>
    </div>`;
}

export function today() {
  return new Date().toISOString().split('T')[0];
}

export function twoYearsAgo() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 2);
  return d.toISOString().split('T')[0];
}
