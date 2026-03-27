/**
 * Shared utility functions for pages.
 */

/** Default Plotly layout for dark theme */
export function plotlyLayout(title, overrides = {}) {
  return {
    title: { text: title, font: { family: 'Inter', size: 16, color: '#f1f5f9' } },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Inter', color: '#94a3b8', size: 12 },
    margin: { t: 50, r: 30, b: 50, l: 60 },
    xaxis: {
      gridcolor: 'rgba(255,255,255,0.06)',
      zerolinecolor: 'rgba(255,255,255,0.08)',
      ...(overrides.xaxis || {}),
    },
    yaxis: {
      gridcolor: 'rgba(255,255,255,0.06)',
      zerolinecolor: 'rgba(255,255,255,0.08)',
      ...(overrides.yaxis || {}),
    },
    legend: { font: { color: '#94a3b8' }, bgcolor: 'rgba(0,0,0,0)' },
    ...overrides,
  };
}

export const plotlyConfig = { responsive: true, displayModeBar: false };

/** Show a toast error */
export function showToast(message) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

/** Format a metric — color positive green, negative red */
export function metricHtml(label, value, suffix = '%') {
  const num = parseFloat(value);
  const cls = num > 0 ? 'positive' : num < 0 ? 'negative' : 'neutral';
  return `
    <div class="metric-card">
      <div class="metric-label">${label}</div>
      <div class="metric-value ${cls}">${value}${suffix}</div>
    </div>`;
}

/** Build a loading state */
export function loadingHtml(text = 'Fetching data...') {
  return `
    <div class="loading-overlay">
      <div class="big-spinner"></div>
      <p>${text}</p>
    </div>`;
}

/** Today's date ISO */
export function today() {
  return new Date().toISOString().split('T')[0];
}

/** Two years ago ISO */
export function twoYearsAgo() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 2);
  return d.toISOString().split('T')[0];
}
