/**
 * Dashboard — Beyond Words Studio · Visual Storytelling.
 * Narrative-driven overview with cinematic tool cards.
 */

const TOOLS = [
  {
    icon: '⟐', title: 'Backtesting', page: 'backtest',
    narrative: 'Trace the arc of any trading strategy through historical markets. Uncover how RSI, momentum, and crossover signals would have performed in real-time against benchmarks.',
    query: '"Backtest RSI<30 entries on QBTS, 2-year horizon"',
  },
  {
    icon: '◇', title: 'Value at Risk', page: 'risk',
    narrative: 'Quantify the unseen — measure tail risk at 95% and 99% confidence. Understand the downside narrative of your portfolio before markets reveal it.',
    query: '"95% VaR for [IONQ, QBTS, RGTI] portfolio"',
  },
  {
    icon: '⊕', title: 'Portfolio Optimization', page: 'optimize',
    narrative: 'Find the optimal balance between risk and reward. Mean-variance frontiers, risk parity, and Sharpe-maximizing allocations — all in one view.',
    query: '"Optimize [QBTS, IONQ, RGTI] for max Sharpe"',
  },
  {
    icon: '⊗', title: 'Stress Testing', page: 'stress',
    narrative: 'Imagine the worst — recession, rate shocks, stagflation. See how your portfolio narrative unfolds under extreme market scenarios.',
    query: '"Stress test portfolio at +200bp rate shock"',
  },
  {
    icon: '⬡', title: 'Correlation Analysis', page: 'correlations',
    narrative: 'Map the hidden connections between assets. Static and rolling correlations reveal diversification stories and regime shifts over time.',
    query: '"Correlation matrix: QBTS, SPY, BTC-USD, 252d"',
  },
  {
    icon: '∿', title: 'Technical Indicators', page: 'indicators',
    narrative: 'Read the market\'s visual language — overlay SMA, MACD, Bollinger Bands, and RSI on price histories to find inflection narratives.',
    query: '"Plot RGTI with 50/200 SMA crossover + RSI"',
  },
];

export function renderDashboard(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Analytics Overview</h2>
      <p>Each module tells a different story about your portfolio. Choose a narrative thread to begin exploring.</p>
    </div>
    <div class="dashboard-grid">
      ${TOOLS.map(t => `
        <div class="card tool-card" data-page="${t.page}" id="tool-${t.page}">
          <div class="tool-icon-wrap">${t.icon}</div>
          <div class="tool-title">${t.title}</div>
          <div class="tool-desc">${t.narrative}</div>
          <div class="tool-example">${t.query}</div>
        </div>
      `).join('')}
    </div>
  `;

  container.querySelectorAll('.tool-card').forEach(card => {
    card.addEventListener('click', () => {
      window.location.hash = card.dataset.page;
    });
  });
}
