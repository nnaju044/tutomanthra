import rateLimit from 'express-rate-limit';
import { verifyToken } from '../utils/auth.js';
import { UserModel } from '../models/user.model.js';

export const AUTH_COOKIE_NAME = 'tutomanthra_auth';

/**
 * Middleware: Rate limiter for login endpoints to protect against brute force attacks.
 * Uses client IP with standard X-Forwarded-For handling.
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 login requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many login attempts. Please try again in 15 minutes.',
    },
  },
});

/**
 * Middleware: Authenticate user via HTTP-only cookie or Authorization Bearer header.
 * Inspects tokenVersion against database to support immediate token invalidation on password reset.
 */
export async function authenticate(req, res, next) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token && req.headers.authorization) {
      const parts = req.headers.authorization.split(' ');
      if (parts.length === 2 && parts[0] === 'Bearer') {
        token = parts[1];
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication token is required.',
        },
      });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Authentication token is invalid or has expired.',
        },
      });
    }

    const user = await UserModel.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User associated with token no longer exists.',
        },
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_DEACTIVATED',
          message:
            'This account has been deactivated. Contact an administrator.',
        },
      });
    }

    // Check tokenVersion for instant session invalidation
    if (
      decoded.tokenVersion !== undefined &&
      decoded.tokenVersion !== user.tokenVersion
    ) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'SESSION_REVOKED',
          message:
            'Your session has been invalidated due to a security update or password change. Please log in again.',
        },
      });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('Authentication middleware error:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An error occurred during authentication.',
      },
    });
  }
}

/**
 * Middleware: Enforce role-based access control using the user's fresh database role.
 * @param {string[]} allowedRoles
 */
export function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication is required.',
        },
      });
    }

    // Validates against req.user.role loaded directly from database
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Requires one of [${allowedRoles.join(', ')}] role.`,
        },
      });
    }

    next();
  };
}

/**
 * Helper to get list of configured allowed origins.
 * @returns {string[]}
 */
export function getAllowedOrigins() {
  const configured = process.env.ALLOWED_ORIGINS;
  if (configured) {
    return configured
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
  }
  return ['http://localhost:5173', 'http://127.0.0.1:5173'];
}

/**
 * Middleware: Verify CSRF protection for cookie-based state-changing requests.
 * Explicitly validates Origin/Referer against allowed origins and requires custom header.
 */
export function verifyCsrf(req, res, next) {
  const isStateChanging = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
    req.method,
  );
  if (!isStateChanging) {
    return next();
  }

  // If request uses Bearer token header, CSRF via browser cookies is mitigated
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }

  const allowedOrigins = getAllowedOrigins();

  // Validate Origin or Referer header
  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  let requestOrigin = null;

  if (originHeader) {
    requestOrigin = originHeader;
  } else if (refererHeader) {
    try {
      const parsedUrl = new URL(refererHeader);
      requestOrigin = parsedUrl.origin;
    } catch {
      requestOrigin = null;
    }
  }

  // If origin/referer is present, it MUST match allowedOrigins
  if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        `[CSRF Reject] Origin "${requestOrigin}" not in allowedOrigins:`,
        allowedOrigins,
      );
    }
    return res.status(403).json({
      success: false,
      error: {
        code: 'CSRF_ORIGIN_DENIED',
        message: 'Origin not allowed by CSRF protection policy.',
      },
    });
  }

  // Require custom anti-CSRF request header for cookie-authenticated browser requests
  const hasCustomHeader =
    !!req.headers['x-requested-with'] || !!req.headers['x-tutomanthra-csrf'];

  if (!hasCustomHeader) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        '[CSRF Reject] Missing required anti-CSRF header (X-Requested-With or X-Tutomanthra-CSRF).',
      );
    }
    return res.status(403).json({
      success: false,
      error: {
        code: 'CSRF_HEADER_MISSING',
        message:
          'State-changing requests must include a valid CSRF header (X-Requested-With or X-Tutomanthra-CSRF).',
      },
    });
  }

  next();
}
