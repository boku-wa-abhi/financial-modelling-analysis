/**
 * Portfolio Optimization — Beyond Words Studio · Visual Storytelling.
 *
 * Charts tell the story:
 *  1. Donut with center Sharpe annotation
 *  2. Frontier with gradient fill, glow at optimal point, individual assets plotted
 *  3. Horizontal bar chart for weights (more storytelling than a table)
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

const PALETTE = ['#fbbf24', '#60a5fa', '#f87171', '#4ade80', '#c084fc', '#fb923c', '#2dd4bf', '#f472b6'];

export function renderOptimize(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Portfolio Optimization</h2>
      <p>Discover optimal allocations across the efficient frontier — max Sharpe, min volatility, or risk parity</p>
    </div>
    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers</label>
          <input type="text" id="opt-tickers" value="QBTS, IONQ, RGTI, QUBT" placeholder="Comma separated" />
        </div>
        <div class="form-group">
          <label>Method</label>
          <select id="opt-method">
            <option value="max_sharpe">Maximum Sharpe Ratio</option>
            <option value="min_volatility">Minimum Volatility</option>
            <option value="risk_parity">Risk Parity</option>
          </select>
        </div>
        <div class="form-group">
          <label>Start</label>
          <input type="date" id="opt-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End</label>
          <input type="date" id="opt-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="opt-run"><span class="spinner"></span><span class="btn-text">Optimize</span></button>
    </div>
    <div id="opt-results"></div>
  `;
  document.getElementById('opt-run').addEventListener('click', runOptimize);
}

async function runOptimize() {
  const btn = document.getElementById('opt-run');
  const resultsEl = document.getElementById('opt-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Mapping efficient frontier…');
  try {
    const tickers = document.getElementById('opt-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const data = await api.optimize({
      tickers,
      method: document.getElementById('opt-method').value,
      start: document.getElementById('opt-start').value,
      end: document.getElementById('opt-end').value,
    });

    const labels = Object.keys(data.weights);
    const values = Object.values(data.weights);

    resultsEl.innerHTML = `
      <div class="metrics-row">
        ${metricHtml('Exp. Return', data.expected_return)}
        ${metricHtml('Volatility', data.volatility)}
        ${metricHtml('Sharpe Ratio', data.sharpe, '')}
      </div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px;">
        <div class="chart-container">
          <div class="chart-title">Allocation Narrative</div>
          <div id="opt-pie"></div>
        </div>
        <div class="chart-container">
          <div class="chart-title">Efficient Frontier — Risk vs Reward</div>
          <div id="opt-frontier"></div>
        </div>
      </div>
      <div class="chart-container section-gap">
        <div class="chart-title">Weight Decomposition</div>
        <div id="opt-bars"></div>
      </div>
    `;

    // ── 1. Donut with center Sharpe annotation ───────────────
    Plotly.newPlot('opt-pie', [{
      labels, values, type: 'pie',
      marker: {
        colors: PALETTE.slice(0, labels.length),
        line: { color: '#11142a', width: 2.5 },
      },
      textinfo: 'label+percent',
      textfont: { color: '#f8f6f0', size: 11, family: 'Plus Jakarta Sans' },
      hole: 0.6,
      direction: 'clockwise',
      sort: false,
      hovertemplate: '<b>%{label}</b><br>Weight: %{percent}<br>$%{value:.4f}<extra></extra>',
    }], {
      paper_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Plus Jakarta Sans', color: '#8a8578' },
      margin: { t: 8, b: 8, l: 8, r: 8 },
      showlegend: false,
      annotations: [{
        text: `<b style="font-size:20px;color:#fbbf24">${data.sharpe}</b><br><span style="font-size:10px;color:#8a8578">SHARPE</span>`,
        showarrow: false, font: { size: 14, color: '#fbbf24', family: 'Plus Jakarta Sans' },
        x: 0.5, y: 0.5,
      }],
    }, plotlyConfig);

    // ── 2. Frontier with fill + optimal glow ─────────────────
    if (data.frontier && data.frontier.length > 0) {
      const fVol = data.frontier.map(p => p.volatility);
      const fRet = data.frontier.map(p => p.return);

      Plotly.newPlot('opt-frontier', [
        // Gradient fill beneath the frontier curve
        {
          x: fVol, y: fRet,
          type: 'scatter', mode: 'lines',
          line: { color: '#fbbf24', width: 2.5, shape: 'spline' },
          fill: 'tozeroy', fillcolor: 'rgba(251,191,36,0.06)',
          name: 'Efficient Frontier',
        },
        // Glow ring around optimal
        {
          x: [data.volatility], y: [data.expected_return],
          mode: 'markers', name: '',
          marker: {
            color: 'rgba(251,191,36,0.15)', size: 28,
            line: { color: 'transparent', width: 0 },
          },
          showlegend: false,
          hoverinfo: 'skip',
        },
        // Optimal point
        {
          x: [data.volatility], y: [data.expected_return],
          mode: 'markers+text', name: 'Optimal Portfolio',
          marker: {
            color: '#fbbf24', size: 12,
            symbol: 'diamond',
            line: { color: '#07080e', width: 2.5 },
          },
          text: [`Sharpe ${data.sharpe}`],
          textposition: 'top right',
          textfont: { color: '#fbbf24', size: 10, family: 'Plus Jakarta Sans' },
        },
      ], plotlyLayout('', {
        xaxis: { title: { text: 'Volatility (%)', font: { size: 11, color: '#8a8578' } } },
        yaxis: { title: { text: 'Expected Return (%)', font: { size: 11, color: '#8a8578' } } },
      }), plotlyConfig);
    }

    // ── 3. Horizontal bar chart for weights ──────────────────
    const sortedEntries = labels.map((l, i) => [l, values[i]])
      .sort((a, b) => b[1] - a[1]);

    Plotly.newPlot('opt-bars', [{
      y: sortedEntries.map(e => e[0]),
      x: sortedEntries.map(e => (e[1] * 100)),
      type: 'bar',
      orientation: 'h',
      marker: {
        color: sortedEntries.map((_, i) => PALETTE[i % PALETTE.length]),
        line: { color: '#07080e', width: 1 },
      },
      text: sortedEntries.map(e => `${(e[1] * 100).toFixed(1)}%`),
      textposition: 'outside',
      textfont: { color: '#c8c4bc', size: 11, family: 'Plus Jakarta Sans' },
      hovertemplate: '<b>%{y}</b><br>Allocation: %{x:.2f}%<extra></extra>',
    }], plotlyLayout('', {
      xaxis: {
        title: { text: 'Allocation (%)', font: { size: 11, color: '#8a8578' } },
        range: [0, Math.max(...values) * 100 * 1.3],
      },
      yaxis: { automargin: true },
      margin: { l: 80, r: 60, t: 16, b: 48 },
    }), plotlyConfig);

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
