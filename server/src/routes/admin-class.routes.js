import { Router } from 'express';
import {
  createClassGrade,
  getAdminClassGrades,
  getAdminClassGradeById,
  updateClassGrade,
  updateClassGradeStatus,
  deleteClassGrade,
} from '../controllers/class-grade.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createClassGradeSchema,
  updateClassGradeSchema,
  updateClassGradeStatusSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminClassRouter = Router();

// Protect all admin class routes: requires authenticated administrator
adminClassRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

adminClassRouter.post(
  '/',
  verifyCsrf,
  validate(createClassGradeSchema),
  createClassGrade,
);

adminClassRouter.get('/', getAdminClassGrades);

adminClassRouter.get(
  '/:id',
  validate(paramIdSchema, 'params'),
  getAdminClassGradeById,
);

adminClassRouter.patch(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateClassGradeSchema),
  updateClassGrade,
);

adminClassRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateClassGradeStatusSchema),
  updateClassGradeStatus,
);

adminClassRouter.delete(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  deleteClassGrade,
);

export default adminClassRouter;
