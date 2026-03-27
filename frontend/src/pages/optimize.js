/**
 * Optimization page — portfolio optimization with efficient frontier.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderOptimize(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>🎯 Portfolio Optimization</h2>
      <p>Find optimal portfolio allocations using mean-variance, min-vol, or risk-parity approaches</p>
    </div>

    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers (comma-separated)</label>
          <input type="text" id="opt-tickers" value="QBTS, IONQ, RGTI, QUBT" placeholder="AAPL, MSFT, GOOGL" />
        </div>
        <div class="form-group">
          <label>Method</label>
          <select id="opt-method">
            <option value="max_sharpe">Max Sharpe Ratio</option>
            <option value="min_volatility">Min Volatility</option>
            <option value="risk_parity">Risk Parity</option>
          </select>
        </div>
        <div class="form-group">
          <label>Start Date</label>
          <input type="date" id="opt-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End Date</label>
          <input type="date" id="opt-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="opt-run">
        <span class="spinner"></span>
        <span class="btn-text">Optimize Portfolio</span>
      </button>
    </div>

    <div id="opt-results"></div>
  `;

  document.getElementById('opt-run').addEventListener('click', runOptimize);
}

async function runOptimize() {
  const btn = document.getElementById('opt-run');
  const resultsEl = document.getElementById('opt-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Optimizing portfolio…');

  try {
    const tickers = document.getElementById('opt-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const data = await api.optimize({
      tickers,
      method: document.getElementById('opt-method').value,
      start: document.getElementById('opt-start').value,
      end: document.getElementById('opt-end').value,
    });

    const colors = ['#6366f1', '#8b5cf6', '#06b6d4', '#22c55e', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6'];

    resultsEl.innerHTML = `
      <div class="metrics-row">
        ${metricHtml('Expected Return', data.expected_return)}
        ${metricHtml('Volatility', data.volatility)}
        ${metricHtml('Sharpe Ratio', data.sharpe, '')}
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:20px;">
        <div class="chart-container">
          <div class="chart-title">Optimal Weights</div>
          <div id="opt-pie"></div>
        </div>
        <div class="chart-container">
          <div class="chart-title">Efficient Frontier</div>
          <div id="opt-frontier"></div>
        </div>
      </div>

      <div class="card section-gap">
        <div class="card-title">Allocation Weights</div>
        <table class="data-table">
          <thead><tr><th>Ticker</th><th>Weight</th><th>Allocation %</th></tr></thead>
          <tbody>
            ${Object.entries(data.weights).map(([ticker, w]) => `
              <tr>
                <td>${ticker}</td>
                <td>${w.toFixed(4)}</td>
                <td>${(w * 100).toFixed(2)}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    // Pie chart
    const labels = Object.keys(data.weights);
    const values = Object.values(data.weights);
    Plotly.newPlot('opt-pie', [{
      labels, values, type: 'pie',
      marker: { colors: colors.slice(0, labels.length) },
      textinfo: 'label+percent',
      textfont: { color: '#f1f5f9', size: 12 },
      hole: 0.45,
    }], {
      paper_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Inter', color: '#94a3b8' },
      margin: { t: 10, b: 10, l: 10, r: 10 },
      showlegend: false,
    }, plotlyConfig);

    // Efficient frontier
    if (data.frontier && data.frontier.length > 0) {
      Plotly.newPlot('opt-frontier', [{
        x: data.frontier.map(p => p.volatility),
        y: data.frontier.map(p => p.return),
        mode: 'lines',
        line: { color: '#6366f1', width: 2.5 },
        name: 'Frontier',
      }, {
        x: [data.volatility],
        y: [data.expected_return],
        mode: 'markers',
        marker: { color: '#22c55e', size: 12, symbol: 'star' },
        name: 'Optimal',
      }], plotlyLayout('', {
        xaxis: { title: 'Volatility (%)', gridcolor: 'rgba(255,255,255,0.06)' },
        yaxis: { title: 'Expected Return (%)', gridcolor: 'rgba(255,255,255,0.06)' },
      }), plotlyConfig);
    }

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = '';
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
