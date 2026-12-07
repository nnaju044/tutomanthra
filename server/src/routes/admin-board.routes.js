import { Router } from 'express';
import {
  createBoard,
  getAdminBoards,
  getAdminBoardById,
  updateBoard,
  updateBoardStatus,
  deleteBoard,
} from '../controllers/board.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createBoardSchema,
  updateBoardSchema,
  updateBoardStatusSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminBoardRouter = Router();

// Protect all admin board routes: requires authenticated administrator
adminBoardRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

adminBoardRouter.post(
  '/',
  verifyCsrf,
  validate(createBoardSchema),
  createBoard,
);

adminBoardRouter.get('/', getAdminBoards);

adminBoardRouter.get(
  '/:id',
  validate(paramIdSchema, 'params'),
  getAdminBoardById,
);

adminBoardRouter.patch(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateBoardSchema),
  updateBoard,
);

adminBoardRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateBoardStatusSchema),
  updateBoardStatus,
);

adminBoardRouter.delete(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  deleteBoard,
);

export default adminBoardRouter;
