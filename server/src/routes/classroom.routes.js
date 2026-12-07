import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createClassroom,
  getClassroomById,
  startClassroom,
  pauseClassroom,
  resumeClassroom,
  endClassroom,
  getClassroomParticipants,
  joinClassroomAsStudent,
  reconnectStudent,
} from '../controllers/classroom.controller.js';
import {
  authenticate,
  requireRole,
  verifyCsrf,
} from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createClassroomSchema,
  studentJoinClassroomSchema,
  studentReconnectClassroomSchema,
  objectIdSchema,
} from '@tutomanthra/shared';
import { z } from 'zod';

const classroomRouter = Router();

const paramIdSchema = z.object({ id: objectIdSchema });

/**
 * Rate limiter for student join & reconnect requests to prevent brute-forcing unguessable tokens.
 */
const studentJoinRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // Limit each IP to 30 join/reconnect attempts per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many join attempts. Please try again later.',
    },
  },
});

// ==========================================
// Student Public Endpoints
// ==========================================
// POST /api/v1/classrooms/join
classroomRouter.post(
  '/join',
  studentJoinRateLimiter,
  validate(studentJoinClassroomSchema),
  joinClassroomAsStudent,
);

// POST /api/v1/classrooms/reconnect
classroomRouter.post(
  '/reconnect',
  studentJoinRateLimiter,
  validate(studentReconnectClassroomSchema),
  reconnectStudent,
);

// ==========================================
// Teacher & Admin Authenticated Endpoints
// ==========================================
classroomRouter.post(
  '/',
  authenticate,
  requireRole(['teacher', 'admin']),
  verifyCsrf,
  validate(createClassroomSchema),
  createClassroom,
);

classroomRouter.get(
  '/:id',
  authenticate,
  requireRole(['teacher', 'admin']),
  validate(paramIdSchema, 'params'),
  getClassroomById,
);

classroomRouter.post(
  '/:id/start',
  authenticate,
  requireRole(['teacher', 'admin']),
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  startClassroom,
);

classroomRouter.post(
  '/:id/pause',
  authenticate,
  requireRole(['teacher', 'admin']),
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  pauseClassroom,
);

classroomRouter.post(
  '/:id/resume',
  authenticate,
  requireRole(['teacher', 'admin']),
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  resumeClassroom,
);

classroomRouter.post(
  '/:id/end',
  authenticate,
  requireRole(['teacher', 'admin']),
  verifyCsrf,
  validate(paramIdSchema, 'params'),
  endClassroom,
);

classroomRouter.get(
  '/:id/participants',
  authenticate,
  requireRole(['teacher', 'admin']),
  validate(paramIdSchema, 'params'),
  getClassroomParticipants,
);

export default classroomRouter;
