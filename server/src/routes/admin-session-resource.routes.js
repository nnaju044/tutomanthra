import { Router } from 'express';
import {
  createSessionResource,
  getAdminSessionResources,
  getAdminResourceById,
  updateSessionResource,
  updateSessionResourceStatus,
  reorderSessionResources,
  deleteSessionResource,
} from '../controllers/session-resource.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createSessionResourceSchema,
  updateSessionResourceSchema,
  updateSessionResourceStatusSchema,
  reorderSessionResourcesSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminSessionResourceRouter = Router();

// Protect all admin session resource routes: requires authenticated administrator
adminSessionResourceRouter.use(authenticate, requireRole(['admin']));

const sessionParamSchema = z.object({ sessionId: objectIdSchema });
const resourceParamSchema = z.object({ id: objectIdSchema });

// POST /api/v1/admin/sessions/:sessionId/resources
adminSessionResourceRouter.post(
  '/sessions/:sessionId/resources',
  verifyCsrf,
  validate(sessionParamSchema, 'params'),
  validate(createSessionResourceSchema),
  createSessionResource,
);

// GET /api/v1/admin/sessions/:sessionId/resources
adminSessionResourceRouter.get(
  '/sessions/:sessionId/resources',
  validate(sessionParamSchema, 'params'),
  getAdminSessionResources,
);

// PATCH /api/v1/admin/sessions/:sessionId/resources/reorder
adminSessionResourceRouter.patch(
  '/sessions/:sessionId/resources/reorder',
  verifyCsrf,
  validate(sessionParamSchema, 'params'),
  validate(reorderSessionResourcesSchema),
  reorderSessionResources,
);

// GET /api/v1/admin/resources/:id
adminSessionResourceRouter.get(
  '/resources/:id',
  validate(resourceParamSchema, 'params'),
  getAdminResourceById,
);

// PATCH /api/v1/admin/resources/:id
adminSessionResourceRouter.patch(
  '/resources/:id',
  verifyCsrf,
  validate(resourceParamSchema, 'params'),
  validate(updateSessionResourceSchema),
  updateSessionResource,
);

// PATCH /api/v1/admin/resources/:id/status
adminSessionResourceRouter.patch(
  '/resources/:id/status',
  verifyCsrf,
  validate(resourceParamSchema, 'params'),
  validate(updateSessionResourceStatusSchema),
  updateSessionResourceStatus,
);

// DELETE /api/v1/admin/resources/:id
adminSessionResourceRouter.delete(
  '/resources/:id',
  verifyCsrf,
  validate(resourceParamSchema, 'params'),
  deleteSessionResource,
);

export default adminSessionResourceRouter;
