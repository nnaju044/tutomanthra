import { UserModel } from '../models/user.model.js';
import {
  comparePassword,
  signToken,
  getAuthCookieOptions,
  sanitizeUser,
} from '../utils/auth.js';
import { AUTH_COOKIE_NAME } from '../middleware/auth.middleware.js';

/**
 * Controller: Login user (Admin or Teacher).
 * Sets HTTP-only authentication cookie and returns safe user profile.
 */
export async function login(req, res) {
  try {
    const { email, password } = req.body;

    const user = await UserModel.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_DEACTIVATED',
          message:
            'This account has been deactivated. Please contact an administrator.',
        },
      });
    }

    const isPasswordValid = await comparePassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken({
      userId: user._id.toString(),
      role: user.role,
      email: user.email,
      tokenVersion: user.tokenVersion ?? 0,
    });

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    return res.status(200).json({
      success: true,
      data: {
        user: sanitizeUser(user),
        token,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An error occurred during login.',
      },
    });
  }
}

/**
 * Controller: Logout user.
 * Clears HTTP-only authentication cookie matching exact cookie options.
 */
export async function logout(_req, res) {
  const cookieOpts = getAuthCookieOptions();
  // Clear cookie using exact path, httpOnly, secure, and sameSite properties
  res.clearCookie(AUTH_COOKIE_NAME, {
    path: cookieOpts.path,
    httpOnly: cookieOpts.httpOnly,
    secure: cookieOpts.secure,
    sameSite: cookieOpts.sameSite,
  });

  return res.status(200).json({
    success: true,
    data: {
      message: 'Logged out successfully.',
    },
  });
}

/**
 * Controller: Get current authenticated user profile.
 */
export async function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: sanitizeUser(req.user),
    },
  });
}
