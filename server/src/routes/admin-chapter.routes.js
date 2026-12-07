import { Router } from 'express';
import {
  createChapter,
  getAdminChapters,
  getAdminChapterById,
  updateChapter,
  updateChapterStatus,
  deleteChapter,
} from '../controllers/chapter.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createChapterSchema,
  updateChapterSchema,
  updateChapterStatusSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminChapterRouter = Router();

// Protect all admin chapter routes: requires authenticated administrator
adminChapterRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

adminChapterRouter.post(
  '/',
  verifyCsrf,
  validate(createChapterSchema),
  createChapter,
);

adminChapterRouter.get('/', getAdminChapters);

adminChapterRouter.get(
  '/:id',
  validate(paramIdSchema, 'params'),
  getAdminChapterById,
);

adminChapterRouter.patch(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateChapterSchema),
  updateChapter,
);

adminChapterRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateChapterStatusSchema),
  updateChapterStatus,
);

adminChapterRouter.delete(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  deleteChapter,
);

export default adminChapterRouter;
