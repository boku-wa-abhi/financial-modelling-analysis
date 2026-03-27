/**
 * Technical Indicators — Beyond Words Studio · Visual Storytelling.
 *
 * Charts tell the story:
 *  1. Price with area fill + Bollinger as shaded band (not dotted lines)
 *  2. RSI with shaded overbought/oversold zones + dynamic coloring
 *  3. MACD with gradient-colored histogram, thicker signal divergence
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
    if (hasRSI) html += `<div class="chart-container"><div class="chart-title">${ticker} — Relative Strength Index</div><div id="ind-rsi-chart"></div></div>`;
    if (hasMACD) html += `<div class="chart-container"><div class="chart-title">${ticker} — MACD Momentum</div><div id="ind-macd-chart"></div></div>`;
    resultsEl.innerHTML = html;

    const priceDates = data.prices.map(p => p.date);
    const priceValues = data.prices.map(p => p.value);

    // ── 1. Price chart with cinematic overlays ───────────────
    if (hasOverlay) {
      const traces = [
        // Price — area fill with gradient
        {
          x: priceDates, y: priceValues,
          name: 'Price',
          type: 'scatter', mode: 'lines',
          line: { color: '#c8c4bc', width: 1.5, shape: 'spline' },
          fill: 'tozeroy', fillcolor: 'rgba(200,196,188,0.03)',
        },
      ];

      // Bollinger Bands — as a SHADED REGION (not dotted lines)
      if (data.indicators.bollinger) {
        const b = data.indicators.bollinger;
        const upperDates = b.upper.map(p => p.date);
        const upperVals = b.upper.map(p => p.value);
        const lowerDates = b.lower.map(p => p.date);
        const lowerVals = b.lower.map(p => p.value);

        // Upper boundary (transparent line)
        traces.push({
          x: upperDates, y: upperVals,
          name: 'BB Upper',
          type: 'scatter', mode: 'lines',
          line: { color: 'rgba(248,113,113,0.4)', width: 0.5 },
          showlegend: true,
        });
        // Lower boundary (filled to upper = shaded band)
        traces.push({
          x: lowerDates, y: lowerVals,
          name: 'BB Lower',
          type: 'scatter', mode: 'lines',
          line: { color: 'rgba(74,222,128,0.4)', width: 0.5 },
          fill: 'tonexty',
          fillcolor: 'rgba(251,191,36,0.04)',
          showlegend: true,
        });
        // Middle line
        traces.push({
          x: b.middle.map(p => p.date), y: b.middle.map(p => p.value),
          name: 'BB Mid',
          type: 'scatter', mode: 'lines',
          line: { color: 'rgba(138,133,120,0.4)', width: 1, dash: 'dash' },
        });
      }

      // SMA — warm amber
      if (data.indicators.sma) {
        const s = data.indicators.sma;
        traces.push({
          x: s.map(p => p.date), y: s.map(p => p.value),
          name: 'SMA', line: { color: '#fbbf24', width: 2.5, shape: 'spline' },
        });
      }

      // EMA — cool blue
      if (data.indicators.ema) {
        const s = data.indicators.ema;
        traces.push({
          x: s.map(p => p.date), y: s.map(p => p.value),
          name: 'EMA', line: { color: '#60a5fa', width: 2.5, shape: 'spline' },
        });
      }

      // Annotate start/end prices
      Plotly.newPlot('ind-price-chart', traces, plotlyLayout('', {
        yaxis: { title: { text: 'Price ($)', font: { size: 11, color: '#8a8578' } } },
        annotations: [
          {
            x: priceDates[priceDates.length - 1], y: priceValues[priceValues.length - 1],
            text: `$${priceValues[priceValues.length - 1].toFixed(2)}`,
            showarrow: false, font: { size: 10, color: '#fbbf24' }, yshift: 14,
          },
        ],
      }), plotlyConfig);
    }

    // ── 2. RSI — with shaded overbought/oversold zones ──────
    if (hasRSI && data.indicators.rsi) {
      const r = data.indicators.rsi;
      const rDates = r.map(p => p.date);
      const rValues = r.map(p => p.value);
      const firstDate = rDates[0];
      const lastDate = rDates[rDates.length - 1];

      // Dynamic coloring — green in oversold, red in overbought, neutral otherwise
      const rsiColors = rValues.map(v =>
        v >= 70 ? '#f87171' : v <= 30 ? '#4ade80' : '#c084fc'
      );

      Plotly.newPlot('ind-rsi-chart', [
        // RSI line
        {
          x: rDates, y: rValues,
          type: 'scatter', mode: 'lines',
          line: { color: '#c084fc', width: 2, shape: 'spline' },
          name: 'RSI',
          hovertemplate: '%{x}<br>RSI: %{y:.1f}<extra></extra>',
        },
        // Oversold markers
        {
          x: rDates.filter((_, i) => rValues[i] <= 30),
          y: rValues.filter(v => v <= 30),
          mode: 'markers', name: 'Oversold',
          marker: { color: '#4ade80', size: 5, symbol: 'circle' },
          hovertemplate: 'OVERSOLD %{x}<br>RSI: %{y:.1f}<extra></extra>',
        },
        // Overbought markers
        {
          x: rDates.filter((_, i) => rValues[i] >= 70),
          y: rValues.filter(v => v >= 70),
          mode: 'markers', name: 'Overbought',
          marker: { color: '#f87171', size: 5, symbol: 'circle' },
          hovertemplate: 'OVERBOUGHT %{x}<br>RSI: %{y:.1f}<extra></extra>',
        },
      ], plotlyLayout('', {
        yaxis: { title: { text: 'RSI', font: { size: 11, color: '#8a8578' } }, range: [0, 100] },
        shapes: [
          // Overbought zone (70–100) — shaded red
          {
            type: 'rect', x0: firstDate, x1: lastDate,
            y0: 70, y1: 100,
            fillcolor: 'rgba(248,113,113,0.04)', line: { width: 0 }, layer: 'below',
          },
          // Neutral zone (30–70)
          {
            type: 'rect', x0: firstDate, x1: lastDate,
            y0: 30, y1: 70,
            fillcolor: 'rgba(255,255,255,0.01)', line: { width: 0 }, layer: 'below',
          },
          // Oversold zone (0–30) — shaded green
          {
            type: 'rect', x0: firstDate, x1: lastDate,
            y0: 0, y1: 30,
            fillcolor: 'rgba(74,222,128,0.04)', line: { width: 0 }, layer: 'below',
          },
          // Threshold lines
          {
            type: 'line', x0: firstDate, x1: lastDate, y0: 70, y1: 70,
            line: { color: 'rgba(248,113,113,0.3)', width: 1, dash: 'dash' },
          },
          {
            type: 'line', x0: firstDate, x1: lastDate, y0: 30, y1: 30,
            line: { color: 'rgba(74,222,128,0.3)', width: 1, dash: 'dash' },
          },
          {
            type: 'line', x0: firstDate, x1: lastDate, y0: 50, y1: 50,
            line: { color: 'rgba(255,255,255,0.04)', width: 1 },
          },
        ],
        annotations: [
          { x: firstDate, y: 85, text: 'Overbought', showarrow: false,
            font: { size: 8, color: '#f87171' }, xshift: 40 },
          { x: firstDate, y: 15, text: 'Oversold', showarrow: false,
            font: { size: 8, color: '#4ade80' }, xshift: 35 },
        ],
      }), plotlyConfig);
    }

    // ── 3. MACD — gradient histogram + divergence ────────────
    if (hasMACD && data.indicators.macd) {
      const m = data.indicators.macd;
      const macdDates = m.macd.map(p => p.date);
      const histValues = m.histogram.map(p => p.value);

      // Color-coded histogram bars with intensity gradient
      const histColors = histValues.map(v => {
        if (v > 0) {
          const intensity = Math.min(v / Math.max(...histValues.map(Math.abs)), 1);
          return `rgba(74, 222, 128, ${0.2 + intensity * 0.5})`;
        } else {
          const intensity = Math.min(Math.abs(v) / Math.max(...histValues.map(Math.abs)), 1);
          return `rgba(248, 113, 113, ${0.2 + intensity * 0.5})`;
        }
      });

      Plotly.newPlot('ind-macd-chart', [
        // Histogram bars — color intensity reflects magnitude
        {
          x: m.histogram.map(p => p.date), y: histValues,
          name: 'Histogram', type: 'bar',
          marker: {
            color: histColors,
            line: { color: histValues.map(v => v >= 0 ? '#4ade80' : '#f87171'), width: 0.5 },
          },
          hovertemplate: '%{x}<br>Hist: %{y:.4f}<extra></extra>',
        },
        // MACD line — warm amber
        {
          x: macdDates, y: m.macd.map(p => p.value),
          name: 'MACD', type: 'scatter', mode: 'lines',
          line: { color: '#fbbf24', width: 2, shape: 'spline' },
        },
        // Signal line — red
        {
          x: m.signal.map(p => p.date), y: m.signal.map(p => p.value),
          name: 'Signal', type: 'scatter', mode: 'lines',
          line: { color: '#f87171', width: 2, shape: 'spline' },
        },
      ], plotlyLayout('', {
        barmode: 'relative',
        shapes: [{
          type: 'line', x0: macdDates[0], x1: macdDates[macdDates.length - 1],
          y0: 0, y1: 0,
          line: { color: 'rgba(255,255,255,0.06)', width: 1 },
        }],
      }), plotlyConfig);
    }
  } catch (err) {
    showToast(err.message);
    resultsEl.innerHTML = errorBlockHtml(err.message);
  } finally {
    btn.classList.remove('loading'); btn.disabled = false;
  }
}
