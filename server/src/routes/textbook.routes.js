import { Router } from 'express';
import { z } from 'zod';
import {
  getTeacherSubjectTextbooks,
  getTeacherChapterTextbooks,
  getTeacherTextbookAccessUrl,
} from '../controllers/textbook.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';

const textbookRouter = Router();

textbookRouter.use(authenticate, requireRole(['teacher', 'admin']));

const subjectParamSchema = z.object({ subjectId: objectIdSchema });
const chapterParamSchema = z.object({ chapterId: objectIdSchema });
const idParamSchema = z.object({ id: objectIdSchema });

// GET /api/v1/subjects/:subjectId/textbooks
textbookRouter.get(
  '/subjects/:subjectId/textbooks',
  validate(subjectParamSchema, 'params'),
  getTeacherSubjectTextbooks,
);

// GET /api/v1/chapters/:chapterId/textbooks
textbookRouter.get(
  '/chapters/:chapterId/textbooks',
  validate(chapterParamSchema, 'params'),
  getTeacherChapterTextbooks,
);

// GET /api/v1/textbooks/:id/access-url
textbookRouter.get(
  '/textbooks/:id/access-url',
  validate(idParamSchema, 'params'),
  getTeacherTextbookAccessUrl,
);

export default textbookRouter;
