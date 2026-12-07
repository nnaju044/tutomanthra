import { Router } from 'express';
import {
  getTeacherBoards,
  getTeacherBoardById,
} from '../controllers/board.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const boardRouter = Router();

// Protect all teacher board routes: requires authenticated teacher or admin
boardRouter.use(authenticate, requireRole(['teacher', 'admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

boardRouter.get('/', getTeacherBoards);
boardRouter.get('/:id', validate(paramIdSchema, 'params'), getTeacherBoardById);

export default boardRouter;
