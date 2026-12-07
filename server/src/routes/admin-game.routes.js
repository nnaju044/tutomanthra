import { Router } from 'express';
import {
  createGame,
  getAdminGames,
  getAdminGameById,
  updateGame,
  updateGameStatus,
  deleteGame,
} from '../controllers/game.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createGameSchema,
  updateGameSchema,
  updateGameStatusSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const adminGameRouter = Router();

// Protect all admin game routes: requires authenticated administrator
adminGameRouter.use(authenticate, requireRole(['admin']));

const paramIdSchema = z.object({ id: objectIdSchema });

// POST /api/v1/admin/games
adminGameRouter.post('/', verifyCsrf, validate(createGameSchema), createGame);

// GET /api/v1/admin/games
adminGameRouter.get('/', getAdminGames);

// GET /api/v1/admin/games/:id
adminGameRouter.get(
  '/:id',
  validate(paramIdSchema, 'params'),
  getAdminGameById,
);

// PATCH /api/v1/admin/games/:id
adminGameRouter.patch(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateGameSchema),
  updateGame,
);

// PATCH /api/v1/admin/games/:id/status
adminGameRouter.patch(
  '/:id/status',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  validate(updateGameStatusSchema),
  updateGameStatus,
);

// DELETE /api/v1/admin/games/:id
adminGameRouter.delete(
  '/:id',
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  deleteGame,
);

export default adminGameRouter;
