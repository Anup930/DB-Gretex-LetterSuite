/**
 * Gretex LetterSuite - Google Apps Script JSON API Client
 *
 * Uses Content-Type: text/plain;charset=utf-8 to avoid CORS preflight OPTIONS
 * requests, which Google Apps Script Web Apps do not handle.
 */
import { CONFIG } from './config.js';
import { state, clearSession } from './state.js';

export async function apiCall(action, payload = {}, options = {}) {
  const url = CONFIG.APPS_SCRIPT_URL;
  if (!url || url.includes('YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE')) {
    throw new Error('Apps Script Web App URL is not configured in js/config.js.');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify({
      action,
      token: options.skipAuth ? undefined : state.token,
      payload
    })
  });

  if (!res.ok) {
    throw new Error(`Network error (${res.status})`);
  }

  const json = await res.json();
  if (!json.ok) {
    if (json.code === 401 && !options.skipAuth) {
      clearSession();
      window.dispatchEvent(new CustomEvent('gls:unauthorized'));
    }
    const err = new Error(json.error || 'Request failed');
    err.code = json.code;
    throw err;
  }

  return json.data;
}
