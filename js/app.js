/**
 * Gretex LetterSuite - Application Bootstrap & Shell Controller
 */
import {
  state,
  isSuperAdmin,
  clearSession,
  isTokenLocallyValid,
  saveBootstrapCache,
  loadBootstrapCache
} from './state.js';
import { login, logout, bootstrapSession } from './auth.js';
import { navigateTo } from './router.js';
import { el, clearNode, closeModal, showToast } from './utils/dom.js';
import { openActivityLogsModal, updateLogsBadge, addActivityLog } from './utils/activityLog.js';

const loginView = document.getElementById('login-view');
const appShell = document.getElementById('app-shell');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const loginSubmitBtn = document.getElementById('login-submit-btn');
const togglePasswordBtn = document.getElementById('toggle-password-btn');
const loginPasswordInput = document.getElementById('login-password');

if (togglePasswordBtn && loginPasswordInput) {
  togglePasswordBtn.addEventListener('click', () => {
    const isPassword = loginPasswordInput.type === 'password';
    loginPasswordInput.type = isPassword ? 'text' : 'password';
    togglePasswordBtn.textContent = isPassword ? 'Hide' : 'Show';
    togglePasswordBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
  });
}

const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const orgSwitcher = document.getElementById('org-switcher');
const globalSearch = document.getElementById('global-search');
const logoutBtn = document.getElementById('logout-btn');
const openLogsBtn = document.getElementById('open-logs-btn');
const modal = document.getElementById('app-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');

if (openLogsBtn) {
  openLogsBtn.addEventListener('click', openActivityLogsModal);
}
updateLogsBadge();

function showLoginScreen() {
  appShell.classList.add('hidden');
  loginView.classList.remove('hidden');
}

function showAppShell() {
  loginView.classList.add('hidden');
  appShell.classList.remove('hidden');
}

function syncUserChrome() {
  const user = state.user;
  if (!user) return;

  document.getElementById('sidebar-avatar').textContent = (user.name || user.email || 'U')[0].toUpperCase();
  document.getElementById('sidebar-user-name').textContent = user.name || user.email;
  document.getElementById('topbar-user-email').textContent = user.email;

  const badge = document.getElementById('sidebar-role-badge');
  badge.textContent = user.role;
  badge.classList.toggle('super-admin', isSuperAdmin());

  const adminGroup = document.getElementById('admin-nav-group');
  adminGroup.classList.toggle('hidden', !isSuperAdmin());
}

function syncOrgSwitcher() {
  clearNode(orgSwitcher);
  orgSwitcher.appendChild(el('option', { value: 'ALL', textContent: 'All Orgs' }));
  state.orgs.forEach((org) => {
    orgSwitcher.appendChild(
      el('option', {
        value: org.orgCode,
        textContent: `${org.orgCode} — ${org.orgName}`,
        selected: state.activeOrg === org.orgCode
      })
    );
  });
}

async function enterWorkspace() {
  const cached = loadBootstrapCache();
  if (cached && cached.user) {
    state.user = cached.user;
    state.orgs = cached.orgs || [];
    state.configs = cached.configs || [];
    syncUserChrome();
    syncOrgSwitcher();
    showAppShell();
    navigateTo('dashboard', { onOrgListChanged: syncOrgSwitcher });
  }

  // Revalidate with backend in background (or foreground if no cache)
  const data = await bootstrapSession();
  state.user = data.user;
  state.orgs = data.orgs || [];
  state.configs = data.configs || [];
  saveBootstrapCache(data);

  syncUserChrome();
  syncOrgSwitcher();
  showAppShell();
  if (!cached) {
    await navigateTo('dashboard', { onOrgListChanged: syncOrgSwitcher });
  }
}

// Login Form
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.classList.add('hidden');
  loginError.textContent = '';

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  if (!email || !password) {
    loginError.textContent = 'Please enter both email and password.';
    loginError.classList.remove('hidden');
    return;
  }

  loginSubmitBtn.disabled = true;
  loginSubmitBtn.textContent = 'Signing in…';

  try {
    await login(email, password);
    addActivityLog('User Signed In', `${email} logged into Gretex LetterSuite`, 'success');
    await enterWorkspace();
    showToast(`Welcome back, ${state.user.name || state.user.email}!`, 'success');
  } catch (err) {
    loginError.textContent = err.message;
    loginError.classList.remove('hidden');
  } finally {
    loginSubmitBtn.disabled = false;
    loginSubmitBtn.textContent = 'Sign In to LetterSuite';
  }
});

// Navigation
document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sidebar.classList.remove('open');
    sidebarBackdrop.classList.add('hidden');
    navigateTo(btn.dataset.route, { onOrgListChanged: syncOrgSwitcher });
  });
});

// Mobile Sidebar Drawer
mobileMenuBtn.addEventListener('click', () => {
  sidebar.classList.toggle('open');
  sidebarBackdrop.classList.toggle('hidden');
});

sidebarBackdrop.addEventListener('click', () => {
  sidebar.classList.remove('open');
  sidebarBackdrop.classList.add('hidden');
});

// Organization Switcher
orgSwitcher.addEventListener('change', () => {
  state.activeOrg = orgSwitcher.value;
  navigateTo(state.currentRoute, { onOrgListChanged: syncOrgSwitcher });
});

// Global Quick Search (debounced)
let searchTimer = null;
globalSearch.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.searchQuery = globalSearch.value.trim();
    if (
      state.currentRoute === 'dashboard' ||
      state.currentRoute === 'records' ||
      state.currentRoute === 'employees'
    ) {
      navigateTo(state.currentRoute, { onOrgListChanged: syncOrgSwitcher });
    } else {
      navigateTo('records', { onOrgListChanged: syncOrgSwitcher });
    }
  }, 300);
});

// Logout
logoutBtn.addEventListener('click', async () => {
  await logout();
  showLoginScreen();
  showToast('Logged out.', 'info');
});

// Session expired listener
window.addEventListener('gls:unauthorized', () => {
  clearSession();
  showLoginScreen();
  showToast('Session expired. Please sign in again.', 'error');
});

// Modal close handlers
modalCloseBtn.addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
  if (e.target === modal) closeModal();
});

// Initial Boot
(async function init() {
  if (!state.token || !isTokenLocallyValid(state.token)) {
    clearSession();
    showLoginScreen();
    return;
  }
  try {
    await enterWorkspace();
  } catch (err) {
    // Only force logout on explicit 401 unauthorized; keep cached session on transient network errors
    if (err && err.code === 401) {
      clearSession();
      showLoginScreen();
    }
  }
})();
