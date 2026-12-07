import { Router } from 'express';
import {
  assignGameToSession,
  getAdminSessionGameAssignments,
  getAdminGameAssignmentById,
  updateSessionGameAssignment,
  reorderSessionGameAssignments,
  deleteSessionGameAssignment,
} from '../controllers/session-game-assignment.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  assignGameToSessionSchema,
  updateSessionGameAssignmentSchema,
  reorderSessionGameAssignmentsSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminSessionGameAssignmentRouter = Router();

// Protect all admin session-game assignment routes: requires authenticated administrator
adminSessionGameAssignmentRouter.use(authenticate, requireRole(['admin']));

const sessionParamSchema = z.object({ sessionId: objectIdSchema });
const assignmentParamSchema = z.object({ id: objectIdSchema });

// POST /api/v1/admin/sessions/:sessionId/games
adminSessionGameAssignmentRouter.post(
  '/sessions/:sessionId/games',
  verifyCsrf,
  validate(sessionParamSchema, 'params'),
  validate(assignGameToSessionSchema),
  assignGameToSession,
);

// GET /api/v1/admin/sessions/:sessionId/games
adminSessionGameAssignmentRouter.get(
  '/sessions/:sessionId/games',
  validate(sessionParamSchema, 'params'),
  getAdminSessionGameAssignments,
);

// PATCH /api/v1/admin/sessions/:sessionId/games/reorder
adminSessionGameAssignmentRouter.patch(
  '/sessions/:sessionId/games/reorder',
  verifyCsrf,
  validate(sessionParamSchema, 'params'),
  validate(reorderSessionGameAssignmentsSchema),
  reorderSessionGameAssignments,
);

// GET /api/v1/admin/game-assignments/:id
adminSessionGameAssignmentRouter.get(
  '/game-assignments/:id',
  validate(assignmentParamSchema, 'params'),
  getAdminGameAssignmentById,
);

// PATCH /api/v1/admin/game-assignments/:id
adminSessionGameAssignmentRouter.patch(
  '/game-assignments/:id',
  verifyCsrf,
  validate(assignmentParamSchema, 'params'),
  validate(updateSessionGameAssignmentSchema),
  updateSessionGameAssignment,
);

// DELETE /api/v1/admin/game-assignments/:id
adminSessionGameAssignmentRouter.delete(
  '/game-assignments/:id',
  verifyCsrf,
  validate(assignmentParamSchema, 'params'),
  deleteSessionGameAssignment,
);

export default adminSessionGameAssignmentRouter;
