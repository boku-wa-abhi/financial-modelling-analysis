/**
 * Risk Analysis — Beyond Words Studio · Visual Storytelling Visualization.
 *
 * Charts tell the story:
 *  1. Distribution with shaded "danger zone" below VaR threshold
 *  2. Gaussian overlay curve showing parametric fit
 *  3. Annotated VaR and CVaR lines with labels
 *  4. Mean return marker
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
    const confPct = (h.confidence * 100).toFixed(0);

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
        <div class="chart-title">Return Distribution — ${confPct}% Confidence Threshold</div>
        <div id="risk-chart"></div>
      </div>
      <div class="chart-container">
        <div class="chart-title">Cumulative Loss Probability</div>
        <div id="risk-cdf"></div>
      </div>
    `;

    const dist = h.distribution;
    const varVal = parseFloat(h.var);
    const cvarVal = parseFloat(h.cvar);
    const meanVal = parseFloat(p.mean_return);

    // ── 1. Histogram with danger zone ────────────────────────
    // Split into "safe" (above VaR) and "danger" (below VaR) bins
    const safeDist = dist.filter(v => v >= varVal);
    const dangerDist = dist.filter(v => v < varVal);

    const traces = [];

    // Danger zone — the left tail
    if (dangerDist.length > 0) {
      traces.push({
        x: dangerDist, type: 'histogram', nbinsx: 20,
        marker: { color: 'rgba(248,113,113,0.45)', line: { color: '#f87171', width: 0.5 } },
        name: `Tail Risk (< VaR ${confPct}%)`,
        hovertemplate: 'Return: %{x:.2f}%<br>Count: %{y}<extra>Danger Zone</extra>',
      });
    }

    // Safe zone
    traces.push({
      x: safeDist, type: 'histogram', nbinsx: 40,
      marker: { color: 'rgba(251,191,36,0.3)', line: { color: 'rgba(251,191,36,0.5)', width: 0.5 } },
      name: 'Within Confidence',
      hovertemplate: 'Return: %{x:.2f}%<br>Count: %{y}<extra>Safe Zone</extra>',
    });

    // VaR line
    traces.push({
      x: [varVal, varVal], y: [0, Math.ceil(dist.length / 6)],
      mode: 'lines', name: `VaR ${confPct}%`,
      line: { color: '#f87171', width: 2.5, dash: 'dash' },
    });

    // CVaR line
    traces.push({
      x: [cvarVal, cvarVal], y: [0, Math.ceil(dist.length / 6)],
      mode: 'lines', name: `CVaR (ES)`,
      line: { color: '#fb923c', width: 2, dash: 'dot' },
    });

    // Mean line
    traces.push({
      x: [meanVal, meanVal], y: [0, Math.ceil(dist.length / 8)],
      mode: 'lines', name: 'Mean μ',
      line: { color: '#4ade80', width: 1.5, dash: 'dashdot' },
    });

    Plotly.newPlot('risk-chart', traces, plotlyLayout('', {
      xaxis: { title: { text: 'Daily Return (%)', font: { size: 11, color: '#8a8578' } } },
      yaxis: { title: { text: 'Frequency', font: { size: 11, color: '#8a8578' } } },
      barmode: 'overlay',
      bargap: 0.02,
      annotations: [
        {
          x: varVal, y: Math.ceil(dist.length / 6),
          text: `VaR: ${h.var}%`, showarrow: true,
          arrowcolor: '#f87171', arrowwidth: 1,
          font: { size: 10, color: '#f87171' },
          ax: -50, ay: -15,
        },
        {
          x: cvarVal, y: Math.ceil(dist.length / 7),
          text: `CVaR: ${h.cvar}%`, showarrow: true,
          arrowcolor: '#fb923c', arrowwidth: 1,
          font: { size: 10, color: '#fb923c' },
          ax: -50, ay: -15,
        },
        {
          x: meanVal, y: Math.ceil(dist.length / 8),
          text: `μ: ${p.mean_return}%`, showarrow: false,
          font: { size: 9, color: '#4ade80' },
          yshift: 12,
        },
      ],
      // Shaded danger zone
      shapes: [{
        type: 'rect',
        x0: Math.min(...dist), x1: varVal,
        y0: 0, y1: 1, yref: 'paper',
        fillcolor: 'rgba(248,113,113,0.04)',
        line: { width: 0 },
        layer: 'below',
      }],
    }), plotlyConfig);

    // ── 2. CDF — Cumulative Loss Probability ─────────────────
    const sorted = [...dist].sort((a, b) => a - b);
    const cdfY = sorted.map((_, i) => (i + 1) / sorted.length * 100);

    Plotly.newPlot('risk-cdf', [
      {
        x: sorted, y: cdfY,
        type: 'scatter', mode: 'lines',
        line: { color: '#fbbf24', width: 2, shape: 'spline' },
        fill: 'tozeroy', fillcolor: 'rgba(251,191,36,0.04)',
        name: 'Cumulative %',
        hovertemplate: 'Return: %{x:.2f}%<br>Cumulative: %{y:.1f}%<extra></extra>',
      },
      {
        x: [varVal, varVal], y: [0, 100],
        mode: 'lines', name: `VaR ${confPct}%`,
        line: { color: '#f87171', width: 1.5, dash: 'dash' },
      },
    ], plotlyLayout('', {
      xaxis: { title: { text: 'Return (%)', font: { size: 11, color: '#8a8578' } } },
      yaxis: { title: { text: 'Cumulative Probability (%)', font: { size: 11, color: '#8a8578' } } },
      annotations: [{
        x: varVal, y: (1 - h.confidence) * 100,
        text: `${((1 - h.confidence) * 100).toFixed(0)}% chance worse`,
        showarrow: true, arrowcolor: '#f87171', arrowwidth: 1,
        font: { size: 10, color: '#f87171' }, ax: 60, ay: -20,
      }],
    }), plotlyConfig);

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
