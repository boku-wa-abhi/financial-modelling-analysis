/**
 * Stress Testing — Beyond Words Studio · Visual Storytelling.
 *
 * Charts tell the story:
 *  1. Equity divergence — shaded "loss zone" between baseline and stressed
 *  2. Waterfall — per-asset impact bars showing decomposition
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderStress(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Stress Testing</h2>
      <p>Explore how your portfolio narrative unfolds under extreme market scenarios</p>
    </div>
    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Tickers</label>
          <input type="text" id="stress-tickers" value="QBTS, IONQ, RGTI" />
        </div>
        <div class="form-group">
          <label>Weights (optional)</label>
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
          <input type="number" id="stress-custom" value="-20" />
        </div>
        <div class="form-group">
          <label>Start</label>
          <input type="date" id="stress-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End</label>
          <input type="date" id="stress-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="stress-run"><span class="spinner"></span><span class="btn-text">Run Stress Test</span></button>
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
  resultsEl.innerHTML = loadingHtml('Simulating scenario impact…');
  try {
    const tickers = document.getElementById('stress-tickers').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    const wStr = document.getElementById('stress-weights').value.trim();
    const weights = wStr ? wStr.split(',').map(Number) : null;
    const scenario = document.getElementById('stress-scenario').value;
    const customShock = scenario === 'custom' ? parseFloat(document.getElementById('stress-custom').value) / 100 : null;
    const data = await api.stress({ tickers, weights, scenario, custom_shock: customShock,
      start: document.getElementById('stress-start').value, end: document.getElementById('stress-end').value });
    const b = data.baseline;
    const s = data.stressed;
    resultsEl.innerHTML = `
      <div class="card" style="margin-bottom:18px;padding:16px 24px;">
        <div style="font-size:0.95rem;font-weight:700;color:var(--ink-0)">${data.scenario}</div>
        <div style="color:var(--ink-2);font-size:0.82rem;margin-top:3px">${data.description} · Applied shock: ${data.shock}%</div>
      </div>
      <div class="compare-row">
        <div class="compare-label"><span class="compare-dot" style="background:#fbbf24"></span>Baseline</div>
        <div class="compare-label"><span class="compare-dot" style="background:#f87171"></span>Stressed</div>
        <div class="compare-label"><span class="compare-dot" style="background:rgba(248,113,113,0.12)"></span>Loss Zone</div>
      </div>
      <div class="metrics-row">
        ${metricHtml('Base Return', b.total_return)}
        ${metricHtml('Stressed Return', s.total_return)}
        ${metricHtml('Base MaxDD', b.max_drawdown)}
        ${metricHtml('Stressed MaxDD', s.max_drawdown)}
        ${metricHtml('Base Final $', '$' + b.final_value, '')}
        ${metricHtml('Stressed Final $', '$' + s.final_value, '')}
      </div>
      <div class="chart-container">
        <div class="chart-title">Equity Divergence — Baseline vs Stressed</div>
        <div id="stress-chart"></div>
      </div>
      <div class="chart-container">
        <div class="chart-title">Per-Asset Impact Waterfall</div>
        <div id="stress-waterfall"></div>
      </div>
      <div class="card section-gap">
        <div class="card-title">Per-Asset Impact Decomposition</div>
        <table class="data-table" style="margin-top:12px">
          <thead><tr><th>Ticker</th><th>Weight</th><th>Baseline</th><th>Stressed</th><th>Impact</th></tr></thead>
          <tbody>
            ${data.per_asset.map(a => `
              <tr>
                <td>${a.ticker}</td>
                <td>${(a.weight * 100).toFixed(1)}%</td>
                <td>${a.baseline_return}%</td>
                <td style="color:var(--negative)">${a.stressed_return}%</td>
                <td style="color:var(--negative);font-weight:600">${a.impact}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    const ec = data.equity_curve;

    // ── 1. Divergence chart with shaded loss zone ────────────
    Plotly.newPlot('stress-chart', [
      // Baseline — warm area fill
      {
        x: ec.dates, y: ec.baseline,
        name: 'Baseline',
        type: 'scatter', mode: 'lines',
        line: { color: '#fbbf24', width: 2.5, shape: 'spline' },
        fill: 'tozeroy', fillcolor: 'rgba(251,191,36,0.04)',
      },
      // Stressed — red line
      {
        x: ec.dates, y: ec.stressed,
        name: 'Stressed',
        type: 'scatter', mode: 'lines',
        line: { color: '#f87171', width: 2.5, shape: 'spline' },
      },
      // Loss zone — shade between baseline and stressed
      {
        x: ec.dates, y: ec.stressed,
        name: 'Loss Zone',
        type: 'scatter', mode: 'lines',
        line: { color: 'transparent', width: 0 },
        fill: 'tonexty',
        fillcolor: 'rgba(248,113,113,0.08)',
        showlegend: false,
      },
    ], plotlyLayout('', {
      yaxis: { title: { text: 'Portfolio Value ($)', font: { size: 11, color: '#8a8578' } } },
      annotations: [
        {
          x: ec.dates[ec.dates.length - 1],
          y: ec.baseline[ec.baseline.length - 1],
          text: `$${b.final_value}`, showarrow: false,
          font: { size: 10, color: '#fbbf24' }, xshift: 8, yshift: 10,
        },
        {
          x: ec.dates[ec.dates.length - 1],
          y: ec.stressed[ec.stressed.length - 1],
          text: `$${s.final_value}`, showarrow: false,
          font: { size: 10, color: '#f87171' }, xshift: 8, yshift: -10,
        },
      ],
    }), plotlyConfig);

    // ── 2. Waterfall bar chart per asset ──────────────────────
    const assets = data.per_asset;
    Plotly.newPlot('stress-waterfall', [{
      x: assets.map(a => a.ticker),
      y: assets.map(a => parseFloat(a.impact)),
      type: 'bar',
      marker: {
        color: assets.map(a => parseFloat(a.impact) >= 0 ? 'rgba(74,222,128,0.6)' : 'rgba(248,113,113,0.6)'),
        line: {
          color: assets.map(a => parseFloat(a.impact) >= 0 ? '#4ade80' : '#f87171'),
          width: 1.5,
        },
      },
      text: assets.map(a => `${a.impact}%`),
      textposition: 'outside',
      textfont: { color: '#c8c4bc', size: 11, family: 'Plus Jakarta Sans' },
      hovertemplate: '<b>%{x}</b><br>Impact: %{y:.2f}%<br>Weight: ' + assets.map(a => (a.weight * 100).toFixed(1) + '%').join(',') + '<extra></extra>',
    }], plotlyLayout('', {
      yaxis: { title: { text: 'Impact (%)', font: { size: 11, color: '#8a8578' } } },
      shapes: [{
        type: 'line', x0: -0.5, x1: assets.length - 0.5, y0: 0, y1: 0,
        line: { color: 'rgba(255,255,255,0.06)', width: 1 },
      }],
    }), plotlyConfig);

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
