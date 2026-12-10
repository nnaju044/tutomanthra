import { Router } from 'express';
import {
  getTeacherSessionsByChapter,
  getTeacherSessionById,
} from '../controllers/session.controller.js';
import { getTeacherPresentationSignedUrl } from '../controllers/presentation.controller.js';
import {
  getTeacherWorkspace,
  saveTeacherWorkspace,
} from '../controllers/teacher-workspace.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const sessionRouter = Router();

// Read-only curriculum access for authenticated teachers and admins
sessionRouter.use(authenticate, requireRole(['teacher', 'admin']));

const chapterParamSchema = z.object({ chapterId: objectIdSchema });
const sessionParamSchema = z.object({ id: objectIdSchema });

// GET /api/v1/chapters/:chapterId/sessions
sessionRouter.get(
  '/chapters/:chapterId/sessions',
  validate(chapterParamSchema, 'params'),
  getTeacherSessionsByChapter,
);

// GET /api/v1/sessions/:id
sessionRouter.get(
  '/sessions/:id',
  validate(sessionParamSchema, 'params'),
  getTeacherSessionById,
);

// GET /api/v1/sessions/:id/presentation/signed-url
sessionRouter.get(
  '/sessions/:id/presentation/signed-url',
  validate(sessionParamSchema, 'params'),
  getTeacherPresentationSignedUrl,
);

// GET & PUT /api/v1/sessions/:id/workspace
sessionRouter.get(
  '/sessions/:id/workspace',
  validate(sessionParamSchema, 'params'),
  getTeacherWorkspace,
);
sessionRouter.put(
  '/sessions/:id/workspace',
  validate(sessionParamSchema, 'params'),
  saveTeacherWorkspace,
);

export default sessionRouter;
