/**
 * Risk analysis — Beyond Words Studio theme.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderRisk(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Value at Risk</h2>
      <p>Quantify portfolio downside risk through historical simulation and parametric analysis</p>
    </div>
    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers</label>
          <input type="text" id="risk-tickers" value="QBTS, IONQ, RGTI" placeholder="Comma separated" />
        </div>
        <div class="form-group">
          <label>Weights (optional)</label>
          <input type="text" id="risk-weights" placeholder="Equal weight if blank" />
        </div>
        <div class="form-group">
          <label>Confidence</label>
          <select id="risk-confidence">
            <option value="0.90">90%</option>
            <option value="0.95" selected>95%</option>
            <option value="0.99">99%</option>
          </select>
        </div>
        <div class="form-group">
          <label>Start</label>
          <input type="date" id="risk-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End</label>
          <input type="date" id="risk-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="risk-run"><span class="spinner"></span><span class="btn-text">Compute Risk</span></button>
    </div>
    <div id="risk-results"></div>
  `;
  document.getElementById('risk-run').addEventListener('click', runRisk);
}

async function runRisk() {
  const btn = document.getElementById('risk-run');
  const resultsEl = document.getElementById('risk-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Measuring tail risk narrative…');
  try {
    const tickers = document.getElementById('risk-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const wStr = document.getElementById('risk-weights').value.trim();
    const weights = wStr ? wStr.split(',').map(Number) : null;
    const data = await api.risk({
      tickers, weights,
      confidence: parseFloat(document.getElementById('risk-confidence').value),
      start: document.getElementById('risk-start').value,
      end: document.getElementById('risk-end').value,
    });
    const h = data.historical;
    const p = data.parametric;
    resultsEl.innerHTML = `
      <div style="font-size:0.78rem;font-weight:600;color:var(--ink-2);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:12px">Historical Method</div>
      <div class="metrics-row">
        ${metricHtml('Daily VaR', h.var)}
        ${metricHtml('Daily CVaR (ES)', h.cvar)}
        ${metricHtml('VaR per $10k', '$' + h.var_dollar, '')}
        ${metricHtml('CVaR per $10k', '$' + h.cvar_dollar, '')}
      </div>
      <div style="font-size:0.78rem;font-weight:600;color:var(--ink-2);text-transform:uppercase;letter-spacing:0.8px;margin-bottom:12px">Parametric (Gaussian)</div>
      <div class="metrics-row">
        ${metricHtml('Daily VaR', p.var)}
        ${metricHtml('Daily CVaR', p.cvar)}
        ${metricHtml('μ (daily)', p.mean_return)}
        ${metricHtml('σ (daily)', p.std_return)}
      </div>
      <div class="chart-container section-gap">
        <div class="chart-title">Return Distribution · ${(h.confidence*100).toFixed(0)}% Confidence</div>
        <div id="risk-chart"></div>
      </div>
    `;
    Plotly.newPlot('risk-chart', [{
      x: h.distribution, type: 'histogram', nbinsx: 60,
      marker: { color: 'rgba(251,191,36,0.35)', line: { color: '#fbbf24', width: 0.5 } },
      name: 'Daily Returns',
    }, {
      x: [h.var, h.var], y: [0, 30], mode: 'lines',
      line: { color: '#f87171', width: 1.5, dash: 'dash' },
      name: `VaR ${(h.confidence*100).toFixed(0)}%`,
    }], plotlyLayout('', {
      xaxis: { title: { text: 'Daily Return (%)', font: { size: 11, color: '#8a8578' } } },
      yaxis: { title: { text: 'Frequency', font: { size: 11, color: '#8a8578' } } },
      bargap: 0.02,
    }), plotlyConfig);
  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
