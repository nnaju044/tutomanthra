import { Router } from 'express';
import { getTeacherSessionResources } from '../controllers/session-resource.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const sessionResourceRouter = Router();

// Read-only resource access for authenticated teachers and admins
sessionResourceRouter.use(authenticate, requireRole(['teacher', 'admin']));

const sessionParamSchema = z.object({ sessionId: objectIdSchema });

// GET /api/v1/sessions/:sessionId/resources
sessionResourceRouter.get(
  '/sessions/:sessionId/resources',
  validate(sessionParamSchema, 'params'),
  getTeacherSessionResources,
);

export default sessionResourceRouter;
