import { Router } from 'express';
import {
  getTeacherSubjectsByClass,
  getTeacherSubjectById,
} from '../controllers/subject.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const subjectRouter = Router();

// Protect all teacher subject routes: requires authenticated teacher or admin
subjectRouter.use(authenticate, requireRole(['teacher', 'admin']));

const paramClassIdSchema = z.object({ classId: objectIdSchema });
const paramIdSchema = z.object({ id: objectIdSchema });

// Teacher endpoint: GET /api/v1/classes/:classId/subjects
subjectRouter.get(
  '/classes/:classId/subjects',
  validate(paramClassIdSchema, 'params'),
  getTeacherSubjectsByClass,
);

// Teacher endpoint: GET /api/v1/subjects/:id
subjectRouter.get(
  '/subjects/:id',
  validate(paramIdSchema, 'params'),
  getTeacherSubjectById,
);

export default subjectRouter;
