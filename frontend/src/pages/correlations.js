/**
 * Correlation Analysis — Beyond Words Studio · Visual Storytelling.
 *
 * Charts tell the story:
 *  1. Rich annotated heatmap with custom colorbar
 *  2. Rolling correlation with regime bands (strong/weak/negative)
 *  3. Pairwise scatter if available
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderCorrelations(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Correlation Analysis</h2>
      <p>Map the hidden connections between assets — static matrices and rolling time-series reveal diversification stories</p>
    </div>
    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers</label>
          <input type="text" id="corr-tickers" value="QBTS, IONQ, RGTI, QUBT, SPY" />
        </div>
        <div class="form-group">
          <label>Window (days)</label>
          <input type="number" id="corr-window" placeholder="Full sample" />
        </div>
        <div class="form-group">
          <label>Start</label>
          <input type="date" id="corr-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End</label>
          <input type="date" id="corr-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="corr-run"><span class="spinner"></span><span class="btn-text">Compute</span></button>
    </div>
    <div id="corr-results"></div>
  `;
  document.getElementById('corr-run').addEventListener('click', runCorrelations);
}

async function runCorrelations() {
  const btn = document.getElementById('corr-run');
  const resultsEl = document.getElementById('corr-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Mapping asset relationships…');
  try {
    const tickers = document.getElementById('corr-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const windowVal = document.getElementById('corr-window').value;
    const window = windowVal ? parseInt(windowVal) : null;
    const data = await api.correlations({
      tickers, window,
      start: document.getElementById('corr-start').value,
      end: document.getElementById('corr-end').value,
    });

    resultsEl.innerHTML = `
      <div class="chart-container">
        <div class="chart-title">Correlation Matrix · ${data.n_observations} observations</div>
        <div id="corr-heatmap"></div>
      </div>
      ${data.rolling && data.rolling.length > 0 ? `
        <div class="chart-container section-gap">
          <div class="chart-title">Rolling Correlation · ${data.rolling[0].ticker_a} vs ${data.rolling[0].ticker_b} · ${data.rolling[0].window}-day window</div>
          <div id="corr-rolling"></div>
        </div>
      ` : ''}
    `;

    // ── 1. Annotated Heatmap ─────────────────────────────────
    const t = data.tickers;
    const n = t.length;
    const z = [];
    for (let i = 0; i < n; i++) {
      const row = [];
      for (let j = 0; j < n; j++) {
        const entry = data.matrix.find(m => m.x === t[i] && m.y === t[j]);
        row.push(entry ? entry.value : 0);
      }
      z.push(row);
    }

    // Text annotations with smarter formatting
    const textMatrix = z.map(row => row.map(v => v.toFixed(2)));

    Plotly.newPlot('corr-heatmap', [{
      z, x: t, y: t, type: 'heatmap',
      colorscale: [
        [0, '#dc2626'],   // Strong negative — deep red
        [0.15, '#f87171'], // Negative
        [0.35, '#3b2020'], // Weak negative — dark warm
        [0.5, '#11142a'],  // Zero — midnight (neutral)
        [0.65, '#1e3a2e'], // Weak positive — dark green
        [0.85, '#4ade80'], // Positive
        [1, '#fbbf24'],    // Strong positive — amber
      ],
      zmin: -1, zmax: 1,
      text: textMatrix,
      texttemplate: '%{text}',
      textfont: { size: 12, color: '#f8f6f0', family: 'Plus Jakarta Sans' },
      hovertemplate: '<b>%{x} ↔ %{y}</b><br>ρ = %{z:.3f}<extra></extra>',
      colorbar: {
        title: { text: 'ρ', side: 'right', font: { color: '#8a8578', size: 12 } },
        tickfont: { color: '#5a5548', size: 10 },
        outlinewidth: 0,
        thickness: 12,
        len: 0.6,
        tickvals: [-1, -0.5, 0, 0.5, 1],
        ticktext: ['-1.0', '-0.5', '0.0', '+0.5', '+1.0'],
      },
      xgap: 2, ygap: 2,
    }], {
      ...plotlyLayout(''),
      margin: { t: 20, b: 80, l: 80, r: 60 },
    }, plotlyConfig);

    // ── 2. Rolling correlation with regime bands ─────────────
    if (data.rolling && data.rolling.length > 0) {
      const rd = data.rolling[0];
      const rdDates = rd.data.map(d => d.date);
      const rdCorr = rd.data.map(d => d.correlation);
      const firstDate = rdDates[0];
      const lastDate = rdDates[rdDates.length - 1];

      Plotly.newPlot('corr-rolling', [
        // Main correlation line
        {
          x: rdDates, y: rdCorr,
          type: 'scatter', mode: 'lines',
          line: { color: '#fbbf24', width: 2, shape: 'spline' },
          fill: 'tozeroy', fillcolor: 'rgba(251,191,36,0.04)',
          name: 'Correlation',
          hovertemplate: '%{x}<br>ρ = %{y:.3f}<extra></extra>',
        },
      ], plotlyLayout('', {
        yaxis: {
          title: { text: 'Correlation (ρ)', font: { size: 11, color: '#8a8578' } },
          range: [-1.05, 1.05],
        },
        // Regime bands — shaded zones
        shapes: [
          // Strong positive zone (0.7 → 1)
          {
            type: 'rect', x0: firstDate, x1: lastDate,
            y0: 0.7, y1: 1.0,
            fillcolor: 'rgba(251,191,36,0.04)', line: { width: 0 }, layer: 'below',
          },
          // Neutral zone (-0.3 → 0.3)
          {
            type: 'rect', x0: firstDate, x1: lastDate,
            y0: -0.3, y1: 0.3,
            fillcolor: 'rgba(255,255,255,0.015)', line: { width: 0 }, layer: 'below',
          },
          // Negative zone (-1 → -0.3)
          {
            type: 'rect', x0: firstDate, x1: lastDate,
            y0: -1.0, y1: -0.3,
            fillcolor: 'rgba(248,113,113,0.03)', line: { width: 0 }, layer: 'below',
          },
          // Zero line
          {
            type: 'line', x0: firstDate, x1: lastDate,
            y0: 0, y1: 0,
            line: { color: 'rgba(255,255,255,0.06)', width: 1, dash: 'dash' },
          },
        ],
        annotations: [
          { x: firstDate, y: 0.85, text: 'Strong +', showarrow: false,
            font: { size: 8, color: '#fbbf24' }, xshift: 40 },
          { x: firstDate, y: 0, text: 'Neutral', showarrow: false,
            font: { size: 8, color: '#5a5548' }, xshift: 30 },
          { x: firstDate, y: -0.65, text: 'Divergent', showarrow: false,
            font: { size: 8, color: '#f87171' }, xshift: 38 },
        ],
      }), plotlyConfig);
    }
  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
