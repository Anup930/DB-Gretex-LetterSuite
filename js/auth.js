/**
 * Gretex LetterSuite - Authentication & Bootstrap
 */
import { apiCall } from './api.js';
import { setSession, clearSession } from './state.js';

export async function login(email, password) {
  const data = await apiCall('login', { email, password }, { skipAuth: true });
  setSession(data.token, data.user);
  return data.user;
}

export async function logout() {
  try {
    await apiCall('logout', {});
  } catch {
    // Ignore logout network errors; always clear local session
  } finally {
    clearSession();
  }
}

export async function bootstrapSession() {
  return apiCall('bootstrap', {});
}
