/**
 * Dashboard page — landing page with quick-start tool cards.
 */

const TOOLS = [
  {
    icon: '⚡', title: 'Backtesting', page: 'backtest',
    desc: 'Test trading strategies (momentum, mean-reversion, RSI, SMA crossover) against SPY benchmark.',
    example: '"Backtest RSI<30 buys on QBTS past 2yrs"',
  },
  {
    icon: '🛡️', title: 'VaR / CVaR', page: 'risk',
    desc: 'Compute 95%/99% Value-at-Risk and Conditional VaR for portfolio downside risk.',
    example: '"95% VaR for IONQ portfolio"',
  },
  {
    icon: '🎯', title: 'Optimization', page: 'optimize',
    desc: 'Mean-variance, risk parity, and max-Sharpe portfolio optimization with efficient frontier.',
    example: '"Optimize [QBTS, IONQ, RGTI] for max Sharpe"',
  },
  {
    icon: '🌊', title: 'Stress Tests', page: 'stress',
    desc: 'Simulate recession, inflation, and rate-shock scenarios to gauge portfolio resilience.',
    example: '"Stress QBTS at +2% yields"',
  },
  {
    icon: '🔗', title: 'Correlations', page: 'correlations',
    desc: 'Compute and visualize static and rolling correlations across assets and markets.',
    example: '"Corr QBTS and BTC-USD, N=252 days"',
  },
  {
    icon: '📈', title: 'Custom Indicators', page: 'indicators',
    desc: 'Plot SMA, EMA, MACD, Bollinger Bands, RSI overlays on any stock chart.',
    example: '"Plot RGTI 50/200 SMA crossover"',
  },
];

export function renderDashboard(container) {
  container.innerHTML = `
    <div class="page-header">
      <h2>Financial Analysis Platform</h2>
      <p>Select a tool below or use the sidebar to get started</p>
    </div>
    <div class="dashboard-grid">
      ${TOOLS.map(t => `
        <div class="card tool-card" data-page="${t.page}" id="tool-${t.page}">
          <span class="tool-icon">${t.icon}</span>
          <div class="tool-title">${t.title}</div>
          <div class="tool-desc">${t.desc}</div>
          <div class="tool-example">${t.example}</div>
        </div>
      `).join('')}
    </div>
  `;

  container.querySelectorAll('.tool-card').forEach(card => {
    card.addEventListener('click', () => {
      const page = card.dataset.page;
      window.location.hash = page;
    });
  });
}
