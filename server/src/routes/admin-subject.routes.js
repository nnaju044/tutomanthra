import { Router } from 'express';
import {
  createSubject,
  getAdminSubjects,
  getAdminSubjectById,
  updateSubject,
  updateSubjectStatus,
  deleteSubject,
} from '../controllers/subject.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createSubjectSchema,
  updateSubjectSchema,
  updateSubjectStatusSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminSubjectRouter = Router();

// Protect all admin subject routes: requires authenticated administrator
adminSubjectRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

adminSubjectRouter.post(
  '/',
  verifyCsrf,
  validate(createSubjectSchema),
  createSubject,
);

adminSubjectRouter.get('/', getAdminSubjects);

adminSubjectRouter.get(
  '/:id',
  validate(paramIdSchema, 'params'),
  getAdminSubjectById,
);

adminSubjectRouter.patch(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateSubjectSchema),
  updateSubject,
);

adminSubjectRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateSubjectStatusSchema),
  updateSubjectStatus,
);

adminSubjectRouter.delete(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  deleteSubject,
);

export default adminSubjectRouter;
