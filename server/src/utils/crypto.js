import crypto from 'node:crypto';

/**
 * Generates a cryptographically secure, unguessable random token.
 *
 * @param {number} [bytes=24]
 * @returns {string} Hexadecimal random token
 */
export function generateSecureToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Computes a SHA-256 hash of a token for secure database storage.
 *
 * @param {string} token
 * @returns {string} Hexadecimal hash
 */
export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}
