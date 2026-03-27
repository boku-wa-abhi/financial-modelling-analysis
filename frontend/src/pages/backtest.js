/**
 * Backtesting — Beyond Words Studio cinematic theme.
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
        <div class="chart-title">Portfolio Value — Strategy vs Benchmark</div>
        <div id="bt-chart"></div>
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

    const dates = data.equity_curve.map(p => p.date);
    Plotly.newPlot('bt-chart', [
      { x: dates, y: data.equity_curve.map(p => p.portfolio), name: 'Strategy', line: { color: '#fbbf24', width: 2.5 } },
      { x: dates, y: data.equity_curve.map(p => p.benchmark), name: data.benchmark, line: { color: '#60a5fa', width: 1.5, dash: 'dot' } },
    ], plotlyLayout('', { yaxis: { title: { text: 'Value ($)', font: { size: 11, color: '#8a8578' } } } }), plotlyConfig);

  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}
