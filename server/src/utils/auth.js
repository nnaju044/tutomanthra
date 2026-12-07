import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const SALT_ROUNDS = 12;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * Get JWT secret securely from environment.
 * Enforces that in production, startup fails if JWT_SECRET is missing or insecure.
 * @returns {string}
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!secret) {
    if (isProduction) {
      throw new Error(
        'FATAL: JWT_SECRET environment variable is missing in production.',
      );
    }
    return 'tutomanthra_default_dev_jwt_secret_key_never_use_in_prod';
  }

  if (isProduction && secret.length < 32) {
    throw new Error(
      'FATAL: JWT_SECRET must be at least 32 characters in production.',
    );
  }

  return secret;
}

/**
 * Hash a plaintext password securely using bcrypt.
 * @param {string} password
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare a plaintext password against a stored bcrypt hash.
 * @param {string} password
 * @param {string} hash
 * @returns {Promise<boolean>}
 */
export async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

/**
 * Sign an authentication JWT token with tokenVersion.
 * @param {Object} payload
 * @param {string} payload.userId
 * @param {string} payload.role
 * @param {string} payload.email
 * @param {number} [payload.tokenVersion]
 * @returns {string}
 */
export function signToken(payload) {
  const secret = getJwtSecret();
  return jwt.sign(payload, secret, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Verify an authentication JWT token.
 * @param {string} token
 * @returns {Object} decoded payload
 */
export function verifyToken(token) {
  const secret = getJwtSecret();
  return jwt.verify(token, secret);
}

const VALID_SAME_SITE = ['lax', 'strict', 'none'];

/**
 * Cookie options for setting/clearing secure HTTP-only auth token cookie.
 * @returns {import('express').CookieOptions}
 */
export function getAuthCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  const rawSameSite = process.env.COOKIE_SAME_SITE?.trim().toLowerCase();

  if (rawSameSite && !VALID_SAME_SITE.includes(rawSameSite)) {
    throw new Error(
      `Invalid COOKIE_SAME_SITE "${process.env.COOKIE_SAME_SITE}". Must be one of: ${VALID_SAME_SITE.join(', ')}.`,
    );
  }

  const sameSite = rawSameSite || (isProduction ? 'none' : 'lax');
  const secure = isProduction || sameSite === 'none';
  const domain = process.env.COOKIE_DOMAIN?.trim();

  return {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
    ...(domain ? { domain } : {}),
  };
}

/**
 * Sanitize a user document to never expose password hash or sensitive internals.
 * @param {Object} user
 * @returns {Object} safe user profile
 */
export function sanitizeUser(user) {
  return {
    id: user._id ? user._id.toString() : user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    avatarUrl: user.avatarUrl,
    isActive: user.isActive,
    createdBy: user.createdBy ? user.createdBy.toString() : undefined,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
