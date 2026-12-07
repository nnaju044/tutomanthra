import { Router } from 'express';
import {
  getTeacherChaptersBySubject,
  getTeacherChapterById,
} from '../controllers/chapter.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const chapterRouter = Router();

// Read-only curriculum access for authenticated teachers and admins
chapterRouter.use(authenticate, requireRole(['teacher', 'admin']));

const subjectParamSchema = z.object({ subjectId: objectIdSchema });
const chapterParamSchema = z.object({ id: objectIdSchema });

// GET /api/v1/subjects/:subjectId/chapters
chapterRouter.get(
  '/subjects/:subjectId/chapters',
  validate(subjectParamSchema, 'params'),
  getTeacherChaptersBySubject,
);

// GET /api/v1/chapters/:id
chapterRouter.get(
  '/chapters/:id',
  validate(chapterParamSchema, 'params'),
  getTeacherChapterById,
);

export default chapterRouter;
