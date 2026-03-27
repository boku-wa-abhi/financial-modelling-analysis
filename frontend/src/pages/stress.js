/**
 * Stress testing page — scenario-based portfolio stress tests.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderStress(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>🌊 Stress Tests</h2>
      <p>Simulate market shocks and measure portfolio resilience</p>
    </div>

    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers (comma-separated)</label>
          <input type="text" id="stress-tickers" value="QBTS, IONQ, RGTI" placeholder="AAPL, MSFT, GOOGL" />
        </div>
        <div class="form-group">
          <label>Weights (comma-sep, optional)</label>
          <input type="text" id="stress-weights" placeholder="Equal weight if blank" />
        </div>
        <div class="form-group">
          <label>Scenario</label>
          <select id="stress-scenario">
            <option value="recession">Recession (2008-style, −35%)</option>
            <option value="inflation">High Inflation (−15%, +3% rates)</option>
            <option value="rate_shock">Rate Shock (+200bp, −10%)</option>
            <option value="crash">Flash Crash (−20%)</option>
            <option value="stagflation">Stagflation (−25%, +4% rates)</option>
            <option value="custom">Custom Shock</option>
          </select>
        </div>
        <div class="form-group" id="custom-shock-group" style="display:none">
          <label>Custom Shock (%)</label>
          <input type="number" id="stress-custom" value="-20" placeholder="-20" />
        </div>
        <div class="form-group">
          <label>Start Date</label>
          <input type="date" id="stress-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End Date</label>
          <input type="date" id="stress-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="stress-run">
        <span class="spinner"></span>
        <span class="btn-text">Run Stress Test</span>
      </button>
    </div>

    <div id="stress-results"></div>
  `;

  document.getElementById('stress-scenario').addEventListener('change', (e) => {
    document.getElementById('custom-shock-group').style.display = e.target.value === 'custom' ? 'flex' : 'none';
  });
  document.getElementById('stress-run').addEventListener('click', runStress);
}

async function runStress() {
  const btn = document.getElementById('stress-run');
  const resultsEl = document.getElementById('stress-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Running stress test…');

  try {
    const tickers = document.getElementById('stress-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const wStr = document.getElementById('stress-weights').value.trim();
    const weights = wStr ? wStr.split(',').map(Number) : null;
    const scenario = document.getElementById('stress-scenario').value;
    const customShock = scenario === 'custom' ? parseFloat(document.getElementById('stress-custom').value) / 100 : null;

    const data = await api.stress({ tickers, weights, scenario, custom_shock: customShock,
      start: document.getElementById('stress-start').value,
      end: document.getElementById('stress-end').value,
    });

    const b = data.baseline;
    const s = data.stressed;

    resultsEl.innerHTML = `
      <div class="card" style="margin-bottom:20px;padding:18px 24px;">
        <div style="font-size:1.1rem;font-weight:600;margin-bottom:4px;">${data.scenario}</div>
        <div style="color:var(--text-secondary);font-size:0.88rem;">${data.description} — Shock: ${data.shock}%</div>
      </div>

      <div class="compare-row">
        <div class="compare-label"><span class="compare-dot" style="background:#6366f1"></span>Baseline</div>
        <div class="compare-label"><span class="compare-dot" style="background:#ef4444"></span>Stressed</div>
      </div>

      <div class="metrics-row">
        ${metricHtml('Base Return', b.total_return)}
        ${metricHtml('Stressed Return', s.total_return)}
        ${metricHtml('Base MaxDD', b.max_drawdown)}
        ${metricHtml('Stressed MaxDD', s.max_drawdown)}
        ${metricHtml('Base Final', '$' + b.final_value, '')}
        ${metricHtml('Stressed Final', '$' + s.final_value, '')}
      </div>

      <div class="chart-container">
        <div class="chart-title">Equity Curve — Baseline vs Stressed</div>
        <div id="stress-chart"></div>
      </div>

      <div class="card section-gap">
        <div class="card-title">Per-Asset Impact</div>
        <table class="data-table">
          <thead><tr><th>Ticker</th><th>Weight</th><th>Baseline Return</th><th>Stressed Return</th><th>Impact</th></tr></thead>
          <tbody>
            ${data.per_asset.map(a => `
              <tr>
                <td>${a.ticker}</td>
                <td>${(a.weight * 100).toFixed(1)}%</td>
                <td>${a.baseline_return}%</td>
                <td style="color:var(--red)">${a.stressed_return}%</td>
                <td style="color:var(--red)">${a.impact}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    const ec = data.equity_curve;
    Plotly.newPlot('stress-chart', [
      { x: ec.dates, y: ec.baseline, name: 'Baseline', line: { color: '#6366f1', width: 2.5 } },
      { x: ec.dates, y: ec.stressed, name: 'Stressed', line: { color: '#ef4444', width: 2.5 } },
    ], plotlyLayout('', { yaxis: { title: 'Portfolio Value ($)', gridcolor: 'rgba(255,255,255,0.06)' } }), plotlyConfig);

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = '';
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
