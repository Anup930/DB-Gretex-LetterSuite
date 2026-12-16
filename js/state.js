/**
 * Gretex LetterSuite - Central Application State & Persistent LocalStorage Cache
 */
const STORAGE_KEYS = {
  TOKEN: 'gls_signed_token',
  BOOTSTRAP: 'gls_bootstrap_cache'
};

export const state = {
  token: localStorage.getItem(STORAGE_KEYS.TOKEN) || null,
  user: null,          // { userId, name, email, role, allowedOrgs }
  orgs: [],            // [{ orgCode, orgName, ... }]
  configs: [],         // [{ configId, orgCode, letterType, sheetTabName, templateDocId, ... }]
  activeOrg: 'ALL',    // 'ALL' or specific Org_Code
  searchQuery: '',
  currentRoute: 'dashboard',
  schemasCache: {}     // { [letterType]: schemaObj }
};

/**
 * Decodes and checks client-side expiration of an HMAC-signed token (header.payload.sig).
 * Server still verifies the cryptographic signature on every API call.
 */
export function isTokenLocallyValid(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    const nowSec = Math.floor(Date.now() / 1000);
    return Boolean(payload.exp && payload.exp > nowSec);
  } catch {
    return false;
  }
}

export function setSession(token, user) {
  state.token = token;
  state.user = user;
  if (token) {
    localStorage.setItem(STORAGE_KEYS.TOKEN, token);
  } else {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
  }
}

export function saveBootstrapCache(data) {
  try {
    localStorage.setItem(STORAGE_KEYS.BOOTSTRAP, JSON.stringify({
      user: data.user,
      orgs: data.orgs || [],
      configs: data.configs || [],
      cachedAt: Date.now()
    }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadBootstrapCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BOOTSTRAP);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  state.token = null;
  state.user = null;
  state.orgs = [];
  state.configs = [];
  state.activeOrg = 'ALL';
  state.schemasCache = {};
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.BOOTSTRAP);
}

export function isSuperAdmin() {
  return state.user?.role === 'Super Admin';
}

export function getUniqueLetterTypes(orgCode = state.activeOrg) {
  const seen = new Set();
  const list = [];
  for (const cfg of state.configs) {
    if (orgCode && orgCode !== 'ALL' && cfg.orgCode !== orgCode) continue;
    if (!seen.has(cfg.letterType)) {
      seen.add(cfg.letterType);
      list.push(cfg.letterType);
    }
  }
  return list;
}
