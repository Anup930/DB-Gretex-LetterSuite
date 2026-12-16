/**
 * Gretex LetterSuite - View Router
 */
import { state, isSuperAdmin } from './state.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderGenerate } from './pages/generate.js';
import { renderRecords } from './pages/records.js';
import { renderEmployees } from './pages/employees.js';
import { renderTemplates } from './pages/templates.js';
import { renderAnalytics } from './pages/analytics.js';
import { renderSchema } from './pages/schema.js';
import { renderOrgsTemplates } from './pages/orgsTemplates.js';

const ROUTE_TITLES = {
  dashboard: 'Dashboard',
  generate: 'Generate Letter',
  records: 'Records & History',
  employees: 'Employees',
  templates: 'Templates',
  analytics: 'Analytics',
  schema: 'Schema & Columns',
  'orgs-templates': 'Orgs & Templates'
};

export async function navigateTo(route, hooks = {}) {
  const adminRoutes = ['schema', 'orgs-templates'];
  if (adminRoutes.includes(route) && !isSuperAdmin()) {
    route = 'dashboard';
  }

  state.currentRoute = route;

  const titleEl = document.getElementById('page-title');
  if (titleEl) {
    titleEl.textContent = ROUTE_TITLES[route] || 'Dashboard';
  }

  document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
    const active = btn.dataset.route === route;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });

  const container = document.getElementById('page-content');
  if (!container) return;

  switch (route) {
    case 'generate':
      await renderGenerate(container);
      break;
    case 'records':
      await renderRecords(container);
      break;
    case 'employees':
      await renderEmployees(container, (r) => navigateTo(r, hooks));
      break;
    case 'templates':
      await renderTemplates(container, (r) => navigateTo(r, hooks));
      break;
    case 'analytics':
      await renderAnalytics(container);
      break;
    case 'schema':
      await renderSchema(container);
      break;
    case 'orgs-templates':
      await renderOrgsTemplates(container, hooks.onOrgListChanged);
      break;
    case 'dashboard':
    default:
      await renderDashboard(container, (r) => navigateTo(r, hooks));
      break;
  }
}
