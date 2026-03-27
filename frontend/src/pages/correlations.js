/**
 * Correlation analysis page.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderCorrelations(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Correlation Analysis</h2>
      <p>Cross-asset correlation matrices and rolling time-series</p>
    </div>
    <div class="card" style="margin-bottom:20px">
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
  resultsEl.innerHTML = loadingHtml('Computing correlations…');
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
        [0, '#e5484d'], [0.25, '#b54b4b'], [0.5, '#1c2433'],
        [0.75, '#2a7e78'], [1, '#38bdb1'],
      ],
      zmin: -1, zmax: 1,
      text: z.map(row => row.map(v => v.toFixed(2))),
      texttemplate: '%{text}', textfont: { size: 11, color: '#b0b8c9' },
    }], { ...plotlyLayout(''), margin: { t: 20, b: 70, l: 70, r: 20 } }, plotlyConfig);
    if (data.rolling && data.rolling.length > 0) {
      const rd = data.rolling[0];
      Plotly.newPlot('corr-rolling', [{
        x: rd.data.map(d => d.date), y: rd.data.map(d => d.correlation),
        type: 'scatter', mode: 'lines',
        line: { color: '#38bdb1', width: 1.5 },
        fill: 'tozeroy', fillcolor: 'rgba(56,189,177,0.06)',
      }], plotlyLayout('', {
        yaxis: { title: { text: 'Correlation', font: { size: 11, color: '#6c7a92' } }, range: [-1, 1] },
        shapes: [{ type: 'line', x0: rd.data[0].date, x1: rd.data[rd.data.length-1].date, y0: 0, y1: 0, line: { color: 'rgba(255,255,255,0.08)', width: 1, dash: 'dash' } }],
      }), plotlyConfig);
    }
  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
