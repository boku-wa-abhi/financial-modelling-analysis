/**
 * Risk analysis page — VaR / CVaR computation and visualization.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderRisk(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>🛡️ VaR / CVaR Risk Analysis</h2>
      <p>Compute Value-at-Risk and Expected Shortfall for your portfolio</p>
    </div>

    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers (comma-separated)</label>
          <input type="text" id="risk-tickers" value="QBTS, IONQ, RGTI" placeholder="AAPL, MSFT, GOOGL" />
        </div>
        <div class="form-group">
          <label>Weights (comma-sep, optional)</label>
          <input type="text" id="risk-weights" placeholder="Equal weight if blank" />
        </div>
        <div class="form-group">
          <label>Confidence Level</label>
          <select id="risk-confidence">
            <option value="0.90">90%</option>
            <option value="0.95" selected>95%</option>
            <option value="0.99">99%</option>
          </select>
        </div>
        <div class="form-group">
          <label>Start Date</label>
          <input type="date" id="risk-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End Date</label>
          <input type="date" id="risk-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="risk-run">
        <span class="spinner"></span>
        <span class="btn-text">Compute Risk</span>
      </button>
    </div>

    <div id="risk-results"></div>
  `;

  document.getElementById('risk-run').addEventListener('click', runRisk);
}

async function runRisk() {
  const btn = document.getElementById('risk-run');
  const resultsEl = document.getElementById('risk-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Computing risk metrics…');

  try {
    const tickers = document.getElementById('risk-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const wStr = document.getElementById('risk-weights').value.trim();
    const weights = wStr ? wStr.split(',').map(Number) : null;

    const data = await api.risk({
      tickers,
      weights,
      confidence: parseFloat(document.getElementById('risk-confidence').value),
      start: document.getElementById('risk-start').value,
      end: document.getElementById('risk-end').value,
    });

    const h = data.historical;
    const p = data.parametric;

    resultsEl.innerHTML = `
      <div class="card-title" style="margin-bottom:12px;font-size:1.05rem;font-weight:600;">Historical Method</div>
      <div class="metrics-row">
        ${metricHtml('Daily VaR', h.var)}
        ${metricHtml('Daily CVaR', h.cvar)}
        ${metricHtml('VaR (per $10k)', '$' + h.var_dollar, '')}
        ${metricHtml('CVaR (per $10k)', '$' + h.cvar_dollar, '')}
      </div>

      <div class="card-title" style="margin-bottom:12px;font-size:1.05rem;font-weight:600;">Parametric (Gaussian) Method</div>
      <div class="metrics-row">
        ${metricHtml('Daily VaR', p.var)}
        ${metricHtml('Daily CVaR', p.cvar)}
        ${metricHtml('Mean Return', p.mean_return)}
        ${metricHtml('Std Dev', p.std_return)}
      </div>

      <div class="chart-container section-gap">
        <div class="chart-title">Return Distribution</div>
        <div id="risk-chart"></div>
      </div>
    `;

    // Plot histogram of return distribution
    Plotly.newPlot('risk-chart', [{
      x: h.distribution,
      type: 'histogram',
      nbinsx: 60,
      marker: { color: 'rgba(99, 102, 241, 0.6)', line: { color: '#6366f1', width: 1 } },
      name: 'Daily Returns',
    }, {
      x: [h.var, h.var],
      y: [0, 30],
      mode: 'lines',
      line: { color: '#ef4444', width: 2, dash: 'dash' },
      name: `VaR (${(h.confidence * 100).toFixed(0)}%)`,
    }], plotlyLayout('', {
      xaxis: { title: 'Daily Return (%)', gridcolor: 'rgba(255,255,255,0.06)' },
      yaxis: { title: 'Frequency', gridcolor: 'rgba(255,255,255,0.06)' },
      bargap: 0.02,
    }), plotlyConfig);

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = '';
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
