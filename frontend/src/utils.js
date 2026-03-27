/**
 * Shared utilities — Plotly theme, toasts, formatters.
 * Beyond Words Studio — cinematic amber/midnight chart theme.
 */

/** Default Plotly layout — cinematic midnight */
export function plotlyLayout(title, overrides = {}) {
  return {
    title: title ? {
      text: title,
      font: { family: 'Plus Jakarta Sans', size: 14, color: '#c8c4bc' },
      x: 0, xanchor: 'left',
    } : undefined,
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Plus Jakarta Sans', color: '#8a8578', size: 11 },
    margin: { t: title ? 44 : 20, r: 24, b: 48, l: 58 },
    xaxis: {
      gridcolor: 'rgba(255,255,255,0.025)',
      zerolinecolor: 'rgba(255,255,255,0.04)',
      tickfont: { size: 10, color: '#5a5548' },
      ...(overrides.xaxis || {}),
    },
    yaxis: {
      gridcolor: 'rgba(255,255,255,0.025)',
      zerolinecolor: 'rgba(255,255,255,0.04)',
      tickfont: { size: 10, color: '#5a5548' },
      ...(overrides.yaxis || {}),
    },
    legend: {
      font: { color: '#8a8578', size: 11 },
      bgcolor: 'rgba(0,0,0,0)',
      borderwidth: 0,
      orientation: 'h',
      y: -0.16,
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
  const icon = type === 'error' ? '✕' : '✓';
  el.innerHTML = `<span class="toast-icon">${icon}</span><span>${message}</span>`;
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
export function loadingHtml(text = 'Weaving data narrative…') {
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
