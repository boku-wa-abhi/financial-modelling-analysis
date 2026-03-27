/**
 * Correlations page — heatmap and rolling correlation chart.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderCorrelations(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>🔗 Correlation Analysis</h2>
      <p>Visualize correlation matrices and rolling correlations across assets</p>
    </div>

    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers (comma-separated)</label>
          <input type="text" id="corr-tickers" value="QBTS, IONQ, RGTI, QUBT, SPY" placeholder="AAPL, MSFT, GOOGL, SPY" />
        </div>
        <div class="form-group">
          <label>Window (days, optional)</label>
          <input type="number" id="corr-window" placeholder="All data" />
        </div>
        <div class="form-group">
          <label>Start Date</label>
          <input type="date" id="corr-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End Date</label>
          <input type="date" id="corr-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="corr-run">
        <span class="spinner"></span>
        <span class="btn-text">Compute Correlations</span>
      </button>
    </div>

    <div id="corr-results"></div>
  `;

  document.getElementById('corr-run').addEventListener('click', runCorrelations);
}

async function runCorrelations() {
  const btn = document.getElementById('corr-run');
  const resultsEl = document.getElementById('corr-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Computing correlations…');

  try {
    const tickers = document.getElementById('corr-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const windowVal = document.getElementById('corr-window').value;
    const window = windowVal ? parseInt(windowVal) : null;

    const data = await api.correlations({
      tickers,
      window,
      start: document.getElementById('corr-start').value,
      end: document.getElementById('corr-end').value,
    });

    resultsEl.innerHTML = `
      <div class="chart-container">
        <div class="chart-title">Correlation Matrix (${data.n_observations} observations)</div>
        <div id="corr-heatmap"></div>
      </div>
      ${data.rolling && data.rolling.length > 0 ? `
        <div class="chart-container section-gap">
          <div class="chart-title">Rolling Correlation: ${data.rolling[0].ticker_a} vs ${data.rolling[0].ticker_b} (${data.rolling[0].window}-day window)</div>
          <div id="corr-rolling"></div>
        </div>
      ` : ''}
    `;

    // Heatmap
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

    Plotly.newPlot('corr-heatmap', [{
      z, x: t, y: t, type: 'heatmap',
      colorscale: [
        [0, '#ef4444'], [0.25, '#f97316'], [0.5, '#fafaf9'],
        [0.75, '#22c55e'], [1, '#6366f1'],
      ],
      zmin: -1, zmax: 1,
      text: z.map(row => row.map(v => v.toFixed(2))),
      texttemplate: '%{text}',
      textfont: { size: 12, color: '#1e293b' },
    }], {
      ...plotlyLayout(''),
      margin: { t: 30, b: 80, l: 80, r: 30 },
    }, plotlyConfig);

    // Rolling correlation
    if (data.rolling && data.rolling.length > 0) {
      const rd = data.rolling[0];
      Plotly.newPlot('corr-rolling', [{
        x: rd.data.map(d => d.date),
        y: rd.data.map(d => d.correlation),
        type: 'scatter', mode: 'lines',
        line: { color: '#6366f1', width: 2 },
        fill: 'tozeroy',
        fillcolor: 'rgba(99, 102, 241, 0.1)',
      }], plotlyLayout('', {
        yaxis: { title: 'Correlation', range: [-1, 1], gridcolor: 'rgba(255,255,255,0.06)' },
        shapes: [{ type: 'line', x0: rd.data[0].date, x1: rd.data[rd.data.length-1].date, y0: 0, y1: 0, line: { color: 'rgba(255,255,255,0.2)', width: 1, dash: 'dash' } }],
      }), plotlyConfig);
    }

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = '';
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
