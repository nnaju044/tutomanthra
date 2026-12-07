import { Router } from 'express';
import {
  login,
  logout,
  getCurrentUser,
} from '../controllers/auth.controller.js';
import {
  authenticate,
  loginRateLimiter,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { loginSchema } from '@tutomanthra/shared';

const authRouter = Router();

authRouter.post('/login', loginRateLimiter, validate(loginSchema), login);
authRouter.post('/logout', authenticate, verifyCsrf, logout);
authRouter.get('/me', authenticate, getCurrentUser);

export default authRouter;
