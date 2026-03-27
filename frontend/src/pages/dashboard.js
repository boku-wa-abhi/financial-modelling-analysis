/**
 * Dashboard — institutional overview with clean tool cards.
 */

const TOOLS = [
  {
    icon: '↗', title: 'Backtesting', page: 'backtest',
    desc: 'Test trading strategies against benchmarks. Supports RSI, SMA crossover, momentum, and mean-reversion strategies with full equity curve analysis.',
    example: 'Backtest RSI<30 buys on QBTS, 2Y horizon',
  },
  {
    icon: '△', title: 'Value at Risk', page: 'risk',
    desc: 'Compute historical and parametric VaR/CVaR at configurable confidence levels. Portfolio-level downside risk quantification.',
    example: '95% VaR for [IONQ, QBTS, RGTI] portfolio',
  },
  {
    icon: '◎', title: 'Portfolio Optimization', page: 'optimize',
    desc: 'Mean-variance, minimum volatility, and risk parity optimization with efficient frontier visualization and optimal weight allocation.',
    example: 'Optimize [QBTS, IONQ, RGTI] for max Sharpe',
  },
  {
    icon: '⊘', title: 'Stress Testing', page: 'stress',
    desc: 'Scenario analysis for recession, inflation, rate shock, and custom market events. Per-asset impact decomposition.',
    example: 'Stress test portfolio at +200bp rate shock',
  },
  {
    icon: '⬡', title: 'Correlation Analysis', page: 'correlations',
    desc: 'Static and rolling correlation matrices across assets. Identify diversification opportunities and regime changes.',
    example: 'Corr matrix for QBTS, SPY, BTC-USD, N=252',
  },
  {
    icon: '∿', title: 'Technical Indicators', page: 'indicators',
    desc: 'Overlay SMA, EMA, MACD, Bollinger Bands, and RSI on price charts. Multi-indicator visualization.',
    example: 'Plot RGTI with 50/200 SMA crossover + RSI',
  },
];

export function renderDashboard(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Analytics Overview</h2>
      <p>Select an analysis module to begin</p>
    </div>
    <div class="dashboard-grid">
      ${TOOLS.map(t => `
        <div class="card tool-card" data-page="${t.page}" id="tool-${t.page}">
          <div class="tool-icon-wrap">${t.icon}</div>
          <div class="tool-title">${t.title}</div>
          <div class="tool-desc">${t.desc}</div>
          <div class="tool-example">${t.example}</div>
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
