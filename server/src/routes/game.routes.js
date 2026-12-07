import { Router } from 'express';
import {
  getTeacherGames,
  getTeacherGameById,
} from '../controllers/game.controller.js';
import { authenticate, requireRole } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { objectIdSchema } from '@tutomanthra/shared';
import { z } from 'zod';

const gameRouter = Router();

// Read-only access for authenticated teachers and admins
gameRouter.use(authenticate, requireRole(['teacher', 'admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

// GET /api/v1/games
gameRouter.get('/', getTeacherGames);

// GET /api/v1/games/:id
gameRouter.get('/:id', validate(paramIdSchema, 'params'), getTeacherGameById);

export default gameRouter;
