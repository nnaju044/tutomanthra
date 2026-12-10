import { Router } from 'express';
import {
  createSession,
  getAdminSessions,
  getAdminSessionById,
  updateSession,
  updateSessionStatus,
  deleteSession,
} from '../controllers/session.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createSessionSchema,
  updateSessionSchema,
  updateSessionStatusSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminSessionRouter = Router();

// Protect all admin session routes: requires authenticated administrator
adminSessionRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

adminSessionRouter.post(
  '/',
  verifyCsrf,
  validate(createSessionSchema),
  createSession,
);

adminSessionRouter.get('/', getAdminSessions);

adminSessionRouter.get(
  '/:id',
  validate(paramIdSchema, 'params'),
  getAdminSessionById,
);

adminSessionRouter.patch(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateSessionSchema),
  updateSession,
);

adminSessionRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateSessionStatusSchema),
  updateSessionStatus,
);

adminSessionRouter.delete(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  deleteSession,
);

import {
  initiatePresentationUpload,
  completePresentationUpload,
  getAdminPresentationMetadata,
  getAdminPresentationSignedUrl,
  deleteAdminPresentation,
} from '../controllers/presentation.controller.js';

// Presentation upload & management routes for a session
adminSessionRouter.post(
  '/:id/presentation/initiate',
  initiatePresentationUpload,
);
adminSessionRouter.post(
  '/:id/presentation/complete',
  completePresentationUpload,
);
adminSessionRouter.get('/:id/presentation', getAdminPresentationMetadata);
adminSessionRouter.get(
  '/:id/presentation/signed-url',
  getAdminPresentationSignedUrl,
);
adminSessionRouter.delete('/:id/presentation', deleteAdminPresentation);

export default adminSessionRouter;
