/**
 * Backtesting — Beyond Words Studio · Visual Storytelling Visualization.
 *
 * Charts tell the story:
 *  1. Equity Curve — gradient area fills, buy/sell event markers ON the chart
 *  2. Drawdown — shaded underwater area showing pain periods
 *  3. Trade Log — tabular narrative
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, metricHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderBacktest(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Backtesting Engine</h2>
      <p>Trace strategy performance through historical markets — equity curves, trade logs, and comparative benchmarks</p>
    </div>

    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Ticker</label>
          <input type="text" id="bt-ticker" value="QBTS" placeholder="e.g. AAPL" />
        </div>
        <div class="form-group">
          <label>Strategy</label>
          <select id="bt-strategy">
            <option value="rsi">RSI (buy &lt;30, sell &gt;70)</option>
            <option value="sma_crossover">SMA Crossover (50/200)</option>
            <option value="momentum">Momentum</option>
            <option value="mean_reversion">Mean Reversion</option>
          </select>
        </div>
        <div class="form-group">
          <label>Benchmark</label>
          <input type="text" id="bt-benchmark" value="SPY" />
        </div>
        <div class="form-group">
          <label>Start Date</label>
          <input type="date" id="bt-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End Date</label>
          <input type="date" id="bt-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="bt-run">
        <span class="spinner"></span>
        <span class="btn-text">Run Backtest</span>
      </button>
    </div>

    <div id="bt-results"></div>
  `;

  document.getElementById('bt-run').addEventListener('click', runBacktest);
}

async function runBacktest() {
  const btn = document.getElementById('bt-run');
  const resultsEl = document.getElementById('bt-results');
  btn.classList.add('loading');
  btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Downloading data and tracing strategy narrative…');

  try {
    const data = await api.backtest({
      ticker: document.getElementById('bt-ticker').value.toUpperCase().trim(),
      strategy: document.getElementById('bt-strategy').value,
      benchmark: document.getElementById('bt-benchmark').value.toUpperCase().trim(),
      start: document.getElementById('bt-start').value,
      end: document.getElementById('bt-end').value,
    });

    const m = data.metrics;
    const bm = data.benchmark_metrics;

    resultsEl.innerHTML = `
      <div class="compare-row">
        <div class="compare-label"><span class="compare-dot" style="background:#fbbf24"></span>Strategy (${data.strategy.toUpperCase()})</div>
        <div class="compare-label"><span class="compare-dot" style="background:#60a5fa"></span>Benchmark (${data.benchmark})</div>
      </div>

      <div class="metrics-row">
        ${metricHtml('Total Return', m.total_return)}
        ${metricHtml('CAGR', m.cagr)}
        ${metricHtml('Sharpe', m.sharpe, '')}
        ${metricHtml('Max Drawdown', m.max_drawdown)}
        ${metricHtml('Volatility', m.volatility)}
      </div>
      <div class="metrics-row" style="margin-bottom:8px">
        ${metricHtml('Bench Return', bm.total_return)}
        ${metricHtml('Bench CAGR', bm.cagr)}
        ${metricHtml('Bench Sharpe', bm.sharpe, '')}
        ${metricHtml('Bench MaxDD', bm.max_drawdown)}
        ${metricHtml('Bench Vol', bm.volatility)}
      </div>

      <div class="chart-container">
        <div class="chart-title">Equity Narrative — Strategy vs Benchmark</div>
        <div id="bt-chart"></div>
      </div>

      <div class="chart-container">
        <div class="chart-title">Underwater — Drawdown Periods</div>
        <div id="bt-drawdown"></div>
      </div>

      <div class="card section-gap">
        <div class="card-title">Trade Log · ${data.trades.length} executions</div>
        <table class="data-table" style="margin-top:12px">
          <thead><tr><th>Date</th><th>Side</th><th>Price</th><th>Shares</th></tr></thead>
          <tbody>
            ${data.trades.map(t => `
              <tr>
                <td>${t.date}</td>
                <td style="color:${t.action === 'BUY' ? 'var(--positive)' : 'var(--negative)'};font-weight:600">${t.action}</td>
                <td>$${t.price}</td>
                <td>${t.shares}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    // ── Data Prep ──────────────────────────────────────────────
    const dates = data.equity_curve.map(p => p.date);
    const portfolio = data.equity_curve.map(p => p.portfolio);
    const benchmark = data.equity_curve.map(p => p.benchmark);

    // Compute drawdown series
    let peak = portfolio[0];
    const drawdown = portfolio.map(v => {
      if (v > peak) peak = v;
      return ((v - peak) / peak) * 100;
    });

    // ── 1. Equity Curve with gradient fills + trade markers ───
    const equityTraces = [
      // Strategy — gradient area fill
      {
        x: dates, y: portfolio,
        name: 'Strategy',
        type: 'scatter', mode: 'lines',
        line: { color: '#fbbf24', width: 2.5, shape: 'spline' },
        fill: 'tozeroy',
        fillgradient: {
          type: 'vertical',
          colorscale: [
            [0, 'rgba(251,191,36,0)'],
            [1, 'rgba(251,191,36,0.12)'],
          ],
        },
        fillcolor: 'rgba(251,191,36,0.06)',
      },
      // Benchmark — thinner dashed line with subtle fill
      {
        x: dates, y: benchmark,
        name: data.benchmark,
        type: 'scatter', mode: 'lines',
        line: { color: '#60a5fa', width: 1.5, dash: 'dot', shape: 'spline' },
        fill: 'tozeroy',
        fillcolor: 'rgba(96,165,250,0.02)',
      },
    ];

    // Add buy/sell markers directly on the equity curve
    const buyTrades = data.trades.filter(t => t.action === 'BUY');
    const sellTrades = data.trades.filter(t => t.action === 'SELL');

    // Find portfolio value at each trade date
    const dateToPortfolio = {};
    dates.forEach((d, i) => { dateToPortfolio[d] = portfolio[i]; });

    if (buyTrades.length > 0) {
      equityTraces.push({
        x: buyTrades.map(t => t.date),
        y: buyTrades.map(t => dateToPortfolio[t.date] || portfolio[0]),
        name: 'BUY',
        mode: 'markers+text',
        marker: {
          symbol: 'triangle-up', size: 14,
          color: '#4ade80', line: { color: '#07080e', width: 2 },
        },
        text: buyTrades.map(() => '▲'),
        textposition: 'top center',
        textfont: { color: '#4ade80', size: 10 },
        hovertemplate: 'BUY @ $%{text}<br>%{x}<extra></extra>',
        showlegend: true,
      });
    }

    if (sellTrades.length > 0) {
      equityTraces.push({
        x: sellTrades.map(t => t.date),
        y: sellTrades.map(t => dateToPortfolio[t.date] || portfolio[0]),
        name: 'SELL',
        mode: 'markers+text',
        marker: {
          symbol: 'triangle-down', size: 14,
          color: '#f87171', line: { color: '#07080e', width: 2 },
        },
        text: sellTrades.map(() => '▼'),
        textposition: 'bottom center',
        textfont: { color: '#f87171', size: 10 },
        hovertemplate: 'SELL @ $%{text}<br>%{x}<extra></extra>',
        showlegend: true,
      });
    }

    // Start value annotation
    const startVal = portfolio[0];
    const endVal = portfolio[portfolio.length - 1];

    Plotly.newPlot('bt-chart', equityTraces, plotlyLayout('', {
      yaxis: { title: { text: 'Portfolio Value ($)', font: { size: 11, color: '#8a8578' } } },
      annotations: [
        { x: dates[0], y: startVal, text: `$${startVal.toLocaleString()}`, showarrow: false,
          font: { size: 10, color: '#5a5548' }, yshift: 14 },
        { x: dates[dates.length - 1], y: endVal, text: `$${endVal.toLocaleString()}`, showarrow: false,
          font: { size: 10, color: '#fbbf24' }, yshift: 14 },
      ],
    }), plotlyConfig);

    // ── 2. Drawdown — shaded underwater area ─────────────────
    Plotly.newPlot('bt-drawdown', [{
      x: dates, y: drawdown,
      type: 'scatter', mode: 'lines',
      line: { color: '#f87171', width: 1.5, shape: 'spline' },
      fill: 'tozeroy',
      fillcolor: 'rgba(248,113,113,0.08)',
      name: 'Drawdown',
      hovertemplate: '%{x}<br>Drawdown: %{y:.2f}%<extra></extra>',
    }], plotlyLayout('', {
      yaxis: {
        title: { text: 'Drawdown (%)', font: { size: 11, color: '#8a8578' } },
        autorange: true,
      },
      shapes: [{
        type: 'line', x0: dates[0], x1: dates[dates.length - 1], y0: 0, y1: 0,
        line: { color: 'rgba(255,255,255,0.06)', width: 1 },
      }],
      annotations: [{
        x: dates[drawdown.indexOf(Math.min(...drawdown))],
        y: Math.min(...drawdown),
        text: `Max: ${Math.min(...drawdown).toFixed(1)}%`,
        showarrow: true, arrowcolor: '#f87171', arrowwidth: 1,
        font: { size: 10, color: '#f87171' },
        ax: 30, ay: -20,
      }],
    }), plotlyConfig);

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}
