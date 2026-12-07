import { Router } from 'express';
import { z } from 'zod';
import {
  initiateUpload,
  completeUpload,
  initiateReplace,
  completeReplace,
  getAdminTextbooks,
  updateTextbook,
  updateTextbookStatus,
  deleteTextbook,
  getAdminTextbookAccessUrl,
} from '../controllers/textbook.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  objectIdSchema,
  initiateTextbookUploadSchema,
  completeTextbookUploadSchema,
  replaceTextbookCompleteSchema,
  updateTextbookSchema,
  updateTextbookStatusSchema,
} from '@tutomanthra/shared';

const adminTextbookRouter = Router();

adminTextbookRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });
const initiateReplaceSchema = initiateTextbookUploadSchema.omit({
  subjectId: true,
});

adminTextbookRouter.get('/', getAdminTextbooks);

adminTextbookRouter.post(
  '/upload/initiate',
  verifyCsrf,
  validate(initiateTextbookUploadSchema),
  initiateUpload,
);

adminTextbookRouter.post(
  '/upload/complete',
  verifyCsrf,
  validate(completeTextbookUploadSchema),
  completeUpload,
);

adminTextbookRouter.post(
  '/:id/replace/initiate',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(initiateReplaceSchema),
  initiateReplace,
);

adminTextbookRouter.post(
  '/:id/replace/complete',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(replaceTextbookCompleteSchema),
  completeReplace,
);

adminTextbookRouter.get(
  '/:id/access-url',
  validate(paramIdSchema, 'params'),
  getAdminTextbookAccessUrl,
);

adminTextbookRouter.patch(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateTextbookSchema),
  updateTextbook,
);

adminTextbookRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateTextbookStatusSchema),
  updateTextbookStatus,
);

adminTextbookRouter.delete(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  deleteTextbook,
);

export default adminTextbookRouter;
