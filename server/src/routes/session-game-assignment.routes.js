import { Router } from 'express';
import { getTeacherSessionGames } from '../controllers/session-game-assignment.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const sessionGameAssignmentRouter = Router();

// Read-only access for authenticated teachers and admins
sessionGameAssignmentRouter.use(
  authenticate,
  requireRole(['teacher', 'admin']),
);

const sessionParamSchema = z.object({ sessionId: objectIdSchema });

// GET /api/v1/sessions/:sessionId/games
sessionGameAssignmentRouter.get(
  '/sessions/:sessionId/games',
  validate(sessionParamSchema, 'params'),
  getTeacherSessionGames,
);

export default sessionGameAssignmentRouter;
