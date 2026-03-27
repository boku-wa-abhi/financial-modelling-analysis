/**
 * Main entry point — SPA router and page initialization.
 */
import { renderDashboard } from './pages/dashboard.js';
import { renderBacktest } from './pages/backtest.js';
import { renderRisk } from './pages/risk.js';
import { renderOptimize } from './pages/optimize.js';
import { renderStress } from './pages/stress.js';
import { renderCorrelations } from './pages/correlations.js';
import { renderIndicators } from './pages/indicators.js';

const PAGES = {
  dashboard:    renderDashboard,
  backtest:     renderBacktest,
  risk:         renderRisk,
  optimize:     renderOptimize,
  stress:       renderStress,
  correlations: renderCorrelations,
  indicators:   renderIndicators,
};

let currentPage = null;

function navigate(hash) {
  const page = hash.replace('#', '') || 'dashboard';
  if (page === currentPage) return;
  currentPage = page;

  // Update active nav link
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const activeLink = document.querySelector(`.nav-link[data-page="${page}"]`);
  if (activeLink) activeLink.classList.add('active');

  // Show the right page container
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) {
    pageEl.classList.add('active');
    // Render the page content
    const renderer = PAGES[page];
    if (renderer) renderer(pageEl);
  }
}

// Router
window.addEventListener('hashchange', () => navigate(window.location.hash));
navigate(window.location.hash || '#dashboard');

// Sidebar nav click handlers
document.querySelectorAll('.nav-link').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    window.location.hash = link.dataset.page;
  });
});
