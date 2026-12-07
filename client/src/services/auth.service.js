import { apiRequest } from './api.js';

export const authService = {
  /**
   * Log in user with email and password.
   * HTTP-only cookie is set by server on success.
   *
   * @param {string} email
   * @param {string} password
   */
  async login(email, password) {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  /**
   * Fetch current authenticated user.
   */
  async getMe() {
    return apiRequest('/auth/me', {
      method: 'GET',
    });
  },

  /**
   * Log out user and clear session cookie.
   */
  async logout() {
    return apiRequest('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
};
