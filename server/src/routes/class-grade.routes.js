import { Router } from 'express';
import {
  getTeacherClassesByBoard,
  getTeacherClassGradeById,
} from '../controllers/class-grade.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const classGradeRouter = Router();

// Protect all teacher class routes: requires authenticated teacher or admin
classGradeRouter.use(authenticate, requireRole(['teacher', 'admin']));

const paramBoardIdSchema = z.object({ boardId: objectIdSchema });
const paramIdSchema = z.object({ id: objectIdSchema });

// Teacher endpoint: GET /api/v1/boards/:boardId/classes
classGradeRouter.get(
  '/boards/:boardId/classes',
  validate(paramBoardIdSchema, 'params'),
  getTeacherClassesByBoard,
);

// Teacher endpoint: GET /api/v1/classes/:id
classGradeRouter.get(
  '/classes/:id',
  validate(paramIdSchema, 'params'),
  getTeacherClassGradeById,
);

export default classGradeRouter;
