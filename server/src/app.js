import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import healthRouter from './routes/health.routes.js';
import authRouter from './routes/auth.routes.js';
import adminTeacherRouter from './routes/admin-teacher.routes.js';
import adminBoardRouter from './routes/admin-board.routes.js';
import boardRouter from './routes/board.routes.js';
import adminClassRouter from './routes/admin-class.routes.js';
import classGradeRouter from './routes/class-grade.routes.js';
import adminSubjectRouter from './routes/admin-subject.routes.js';
import subjectRouter from './routes/subject.routes.js';
import adminChapterRouter from './routes/admin-chapter.routes.js';
import chapterRouter from './routes/chapter.routes.js';
import adminSessionRouter from './routes/admin-session.routes.js';
import sessionRouter from './routes/session.routes.js';
import adminSessionResourceRouter from './routes/admin-session-resource.routes.js';
import sessionResourceRouter from './routes/session-resource.routes.js';
import adminGameRouter from './routes/admin-game.routes.js';
import gameRouter from './routes/game.routes.js';
import adminSessionGameAssignmentRouter from './routes/admin-session-game-assignment.routes.js';
import sessionGameAssignmentRouter from './routes/session-game-assignment.routes.js';
import adminTextbookRouter from './routes/admin-textbook.routes.js';
import textbookRouter from './routes/textbook.routes.js';
import classroomRouter from './routes/classroom.routes.js';
import { getAllowedOrigins } from './middleware/auth.middleware.js';

export const app = express();

// Trust proxy configuration:
// Defaults to 1 (first upstream reverse proxy e.g. Nginx, Cloudflare, AWS ALB),
// or configurable via TRUST_PROXY (e.g., 'loopback', 'linklocal', 'uniquelocal', number or boolean).
const trustProxyConfig = process.env.TRUST_PROXY;
if (trustProxyConfig !== undefined) {
  if (trustProxyConfig === 'true') {
    app.set('trust proxy', true);
  } else if (trustProxyConfig === 'false') {
    app.set('trust proxy', false);
  } else if (!isNaN(Number(trustProxyConfig))) {
    app.set('trust proxy', Number(trustProxyConfig));
  } else {
    app.set('trust proxy', trustProxyConfig);
  }
} else {
  // Default to 1 (standard single reverse proxy deployment)
  app.set('trust proxy', 1);
}

// Configure CORS with explicit origins and credentials
const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server or non-browser tools (no origin header)
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Origin not allowed.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-Tutomanthra-CSRF',
    ],
  }),
);

app.use(express.json());
app.use(cookieParser(process.env.COOKIE_SECRET));

// Global health check
app.use(healthRouter);

// Version 1 API routes
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/admin/teachers', adminTeacherRouter);
app.use('/api/v1/admin/boards', adminBoardRouter);
app.use('/api/v1/admin/classes', adminClassRouter);
app.use('/api/v1/admin/subjects', adminSubjectRouter);
app.use('/api/v1/admin/chapters', adminChapterRouter);
app.use('/api/v1/admin/sessions', adminSessionRouter);
app.use('/api/v1/admin/games', adminGameRouter);
app.use('/api/v1/admin/textbooks', adminTextbookRouter);
app.use('/api/v1/admin', adminSessionResourceRouter); // Mounts /api/v1/admin/sessions/:sessionId/resources and /api/v1/admin/resources/:id
app.use('/api/v1/admin', adminSessionGameAssignmentRouter); // Mounts /api/v1/admin/sessions/:sessionId/games, /reorder, and /api/v1/admin/game-assignments/:id
app.use('/api/v1/boards', boardRouter);
app.use('/api/v1', classGradeRouter); // Mounts /api/v1/boards/:boardId/classes and /api/v1/classes/:id
app.use('/api/v1', subjectRouter); // Mounts /api/v1/classes/:classId/subjects and /api/v1/subjects/:id
app.use('/api/v1', chapterRouter); // Mounts /api/v1/subjects/:subjectId/chapters and /api/v1/chapters/:id
app.use('/api/v1', sessionRouter); // Mounts /api/v1/chapters/:chapterId/sessions and /api/v1/sessions/:id
app.use('/api/v1', sessionResourceRouter); // Mounts /api/v1/sessions/:sessionId/resources
app.use('/api/v1', sessionGameAssignmentRouter); // Mounts /api/v1/sessions/:sessionId/games
app.use('/api/v1/games', gameRouter);
app.use('/api/v1', textbookRouter); // Mounts /api/v1/subjects/:subjectId/textbooks and /api/v1/textbooks/:id/access-url
app.use('/api/v1/classrooms', classroomRouter);
