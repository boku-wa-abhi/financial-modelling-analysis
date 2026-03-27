/**
 * Portfolio Optimization — Beyond Words Studio theme.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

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
    const colors = ['#fbbf24', '#60a5fa', '#f87171', '#4ade80', '#c084fc', '#fb923c', '#2dd4bf', '#f472b6'];
    resultsEl.innerHTML = `
      <div class="metrics-row">
        ${metricHtml('Exp. Return', data.expected_return)}
        ${metricHtml('Volatility', data.volatility)}
        ${metricHtml('Sharpe Ratio', data.sharpe, '')}
      </div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px;">
        <div class="chart-container">
          <div class="chart-title">Allocation Weights</div>
          <div id="opt-pie"></div>
        </div>
        <div class="chart-container">
          <div class="chart-title">Efficient Frontier</div>
          <div id="opt-frontier"></div>
        </div>
      </div>
      <div class="card section-gap">
        <div class="card-title">Weight Breakdown</div>
        <table class="data-table" style="margin-top:12px">
          <thead><tr><th>Ticker</th><th>Weight</th><th>Allocation</th></tr></thead>
          <tbody>
            ${Object.entries(data.weights).map(([ticker, w]) => `
              <tr><td>${ticker}</td><td>${w.toFixed(4)}</td><td>${(w * 100).toFixed(2)}%</td></tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    const labels = Object.keys(data.weights);
    const values = Object.values(data.weights);
    Plotly.newPlot('opt-pie', [{
      labels, values, type: 'pie',
      marker: { colors: colors.slice(0, labels.length), line: { color: '#11142a', width: 2 } },
      textinfo: 'label+percent', textfont: { color: '#f8f6f0', size: 11 },
      hole: 0.55,
    }], { paper_bgcolor: 'rgba(0,0,0,0)', font: { family: 'Plus Jakarta Sans', color: '#8a8578' }, margin: { t: 8, b: 8, l: 8, r: 8 }, showlegend: false }, plotlyConfig);
    if (data.frontier && data.frontier.length > 0) {
      Plotly.newPlot('opt-frontier', [{
        x: data.frontier.map(p => p.volatility), y: data.frontier.map(p => p.return),
        mode: 'lines', line: { color: '#fbbf24', width: 2.5 }, name: 'Frontier',
      }, {
        x: [data.volatility], y: [data.expected_return],
        mode: 'markers', marker: { color: '#f87171', size: 11, symbol: 'diamond', line: { color: '#07080e', width: 2 } }, name: 'Optimal',
      }], plotlyLayout('', {
        xaxis: { title: { text: 'Volatility (%)', font: { size: 11, color: '#8a8578' } } },
        yaxis: { title: { text: 'Return (%)', font: { size: 11, color: '#8a8578' } } },
      }), plotlyConfig);
    }
  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
