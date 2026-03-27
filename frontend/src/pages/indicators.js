/**
 * Technical indicators — Beyond Words Studio theme.
 */
import { api } from '../api.js';
import { plotlyLayout, plotlyConfig, showToast, errorBlockHtml, loadingHtml, today, twoYearsAgo } from '../utils.js';

export function renderIndicators(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Technical Indicators</h2>
      <p>Read the market's visual language — overlay moving averages, oscillators, and bands on price narratives</p>
    </div>
    <div class="card" style="margin-bottom:24px">
      <div class="form-grid">
        <div class="form-group">
          <label>Ticker</label>
          <input type="text" id="ind-ticker" value="RGTI" />
        </div>
        <div class="form-group">
          <label>Indicators</label>
          <select id="ind-select" multiple size="5" style="min-height:100px">
            <option value="sma" selected>SMA</option>
            <option value="ema">EMA</option>
            <option value="rsi" selected>RSI</option>
            <option value="macd">MACD</option>
            <option value="bollinger">Bollinger Bands</option>
          </select>
        </div>
        <div class="form-group">
          <label>Start</label>
          <input type="date" id="ind-start" value="${twoYearsAgo()}" />
        </div>
        <div class="form-group">
          <label>End</label>
          <input type="date" id="ind-end" value="${today()}" />
        </div>
      </div>
      <button class="btn btn-primary" id="ind-run"><span class="spinner"></span><span class="btn-text">Plot Indicators</span></button>
    </div>
    <div id="ind-results"></div>
  `;
  document.getElementById('ind-run').addEventListener('click', runIndicators);
}

async function runIndicators() {
  const btn = document.getElementById('ind-run');
  const resultsEl = document.getElementById('ind-results');
  btn.classList.add('loading'); btn.disabled = true;
  resultsEl.innerHTML = loadingHtml('Computing technical overlays…');
  try {
    const ticker = document.getElementById('ind-ticker').value.toUpperCase().trim();
    const select = document.getElementById('ind-select');
    const indicators = Array.from(select.selectedOptions).map(o => o.value);
    const data = await api.indicators({
      ticker, indicators,
      start: document.getElementById('ind-start').value,
      end: document.getElementById('ind-end').value,
    });
    const hasOverlay = indicators.some(i => ['sma', 'ema', 'bollinger'].includes(i));
    const hasRSI = indicators.includes('rsi');
    const hasMACD = indicators.includes('macd');
    let html = '';
    if (hasOverlay) html += `<div class="chart-container"><div class="chart-title">${ticker} — Price & Overlays</div><div id="ind-price-chart"></div></div>`;
    if (hasRSI) html += `<div class="chart-container"><div class="chart-title">${ticker} — RSI</div><div id="ind-rsi-chart"></div></div>`;
    if (hasMACD) html += `<div class="chart-container"><div class="chart-title">${ticker} — MACD</div><div id="ind-macd-chart"></div></div>`;
    resultsEl.innerHTML = html;
    const priceDates = data.prices.map(p => p.date);
    const priceValues = data.prices.map(p => p.value);
    if (hasOverlay) {
      const traces = [
        { x: priceDates, y: priceValues, name: 'Price', line: { color: '#c8c4bc', width: 1.5 } },
      ];
      if (data.indicators.sma) {
        const s = data.indicators.sma;
        traces.push({ x: s.map(p => p.date), y: s.map(p => p.value), name: 'SMA', line: { color: '#fbbf24', width: 2 } });
      }
      if (data.indicators.ema) {
        const s = data.indicators.ema;
        traces.push({ x: s.map(p => p.date), y: s.map(p => p.value), name: 'EMA', line: { color: '#60a5fa', width: 2 } });
      }
      if (data.indicators.bollinger) {
        const b = data.indicators.bollinger;
        traces.push({ x: b.upper.map(p => p.date), y: b.upper.map(p => p.value), name: 'BB Upper', line: { color: '#f87171', width: 1, dash: 'dot' } });
        traces.push({ x: b.middle.map(p => p.date), y: b.middle.map(p => p.value), name: 'BB Mid', line: { color: '#8a8578', width: 1, dash: 'dot' } });
        traces.push({ x: b.lower.map(p => p.date), y: b.lower.map(p => p.value), name: 'BB Lower', line: { color: '#4ade80', width: 1, dash: 'dot' } });
      }
      Plotly.newPlot('ind-price-chart', traces, plotlyLayout('', {
        yaxis: { title: { text: 'Price ($)', font: { size: 11, color: '#8a8578' } } },
      }), plotlyConfig);
    }
    if (hasRSI && data.indicators.rsi) {
      const r = data.indicators.rsi;
      Plotly.newPlot('ind-rsi-chart', [{
        x: r.map(p => p.date), y: r.map(p => p.value),
        line: { color: '#c084fc', width: 1.5 },
      }], plotlyLayout('', {
        yaxis: { title: { text: 'RSI', font: { size: 11, color: '#8a8578' } }, range: [0, 100] },
        shapes: [
          { type: 'line', x0: r[0].date, x1: r[r.length-1].date, y0: 30, y1: 30, line: { color: '#4ade80', dash: 'dash', width: 1 } },
          { type: 'line', x0: r[0].date, x1: r[r.length-1].date, y0: 70, y1: 70, line: { color: '#f87171', dash: 'dash', width: 1 } },
        ],
      }), plotlyConfig);
    }
    if (hasMACD && data.indicators.macd) {
      const m = data.indicators.macd;
      const macdDates = m.macd.map(p => p.date);
      Plotly.newPlot('ind-macd-chart', [
        { x: macdDates, y: m.macd.map(p => p.value), name: 'MACD', line: { color: '#fbbf24', width: 1.5 } },
        { x: m.signal.map(p => p.date), y: m.signal.map(p => p.value), name: 'Signal', line: { color: '#f87171', width: 1.5 } },
        {
          x: m.histogram.map(p => p.date), y: m.histogram.map(p => p.value), name: 'Histogram',
          type: 'bar',
          marker: { color: m.histogram.map(p => p.value >= 0 ? 'rgba(74,222,128,0.45)' : 'rgba(248,113,113,0.45)') },
        },
      ], plotlyLayout('', { barmode: 'relative' }), plotlyConfig);
    }
  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
