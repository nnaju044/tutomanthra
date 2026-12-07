import { Router } from 'express';
import {
  createTeacher,
  getTeachers,
  updateTeacherStatus,
  resetTeacherPassword,
} from '../controllers/teacher.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createTeacherSchema,
  updateTeacherStatusSchema,
  resetTeacherPasswordSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminTeacherRouter = Router();

// Protect all admin teacher routes: requires authenticated admin
adminTeacherRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

adminTeacherRouter.post(
  '/',
  verifyCsrf,
  validate(createTeacherSchema),
  createTeacher,
);
adminTeacherRouter.get('/', getTeachers);
adminTeacherRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateTeacherStatusSchema),
  updateTeacherStatus,
);
adminTeacherRouter.post(
  '/:id/reset-password',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(resetTeacherPasswordSchema),
  resetTeacherPassword,
);

export default adminTeacherRouter;
