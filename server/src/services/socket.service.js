import { Server } from 'socket.io';
import mongoose from 'mongoose';
import cookie from 'cookie';
import { ClassroomModel } from '../models/classroom.model.js';
import { ClassroomParticipantModel } from '../models/classroom-participant.model.js';
import { UserModel } from '../models/user.model.js';
import { verifyToken } from '../utils/auth.js';
import { hashToken } from '../utils/crypto.js';
import {
  getAllowedOrigins,
  AUTH_COOKIE_NAME,
} from '../middleware/auth.middleware.js';

let ioInstance = null;

/**
 * Helper to emit classroom:state events to a room from REST endpoints or background tasks.
 *
 * @param {string} classroomId
 * @param {Object} stateData
 */
export function emitClassroomState(classroomId, stateData) {
  if (ioInstance) {
    ioInstance
      .to(`classroom:${classroomId}`)
      .emit('classroom:state', stateData);
  }
}

/**
 * Socket.IO live classroom server setup and event handlers.
 *
 * @param {import('http').Server} httpServer
 * @returns {Server}
 */
export function initializeSocketServer(httpServer) {
  const allowedOrigins = getAllowedOrigins();

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        // Enforce configured allowed origins.
        // For tools/tests or non-browser agents where origin is undefined, allow in non-production.
        if (!origin) {
          if (process.env.NODE_ENV === 'production') {
            return callback(
              new Error('CORS policy: Missing origin header in production.'),
            );
          }
          return callback(null, true);
        }
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS policy: Socket origin not allowed.'));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  // Socket Authentication Middleware
  io.use(async (socket, next) => {
    try {
      const auth = socket.handshake.auth || {};

      // 1. Check if connecting as Teacher via JWT (token or HTTP-only auth cookie)
      let token = auth.token;
      if (!token && socket.handshake.headers?.cookie) {
        try {
          const parsedCookies = cookie.parse(socket.handshake.headers.cookie);
          token = parsedCookies[AUTH_COOKIE_NAME];
        } catch {
          // Ignore cookie parse failure
        }
      }

      if (token) {
        try {
          const decoded = verifyToken(token);
          const user = await UserModel.findById(decoded.userId);
          if (user && user.isActive) {
            socket.data.user = user;
            socket.data.role = user.role;
            return next();
          }
        } catch {
          // Token verification failed, fallback to checking student participantToken
        }
      }

      // 2. Check if connecting as Student via participantToken
      if (auth.participantToken) {
        const participantTokenHash = hashToken(auth.participantToken);
        const participant = await ClassroomParticipantModel.findOne({
          participantTokenHash,
        });

        if (participant) {
          // Verify that the classroom is not completed
          const classroom = await ClassroomModel.findById(
            participant.classroomId,
          );
          if (!classroom || classroom.status === 'completed') {
            return next(
              new Error(
                'Classroom is completed or no longer accepts connections.',
              ),
            );
          }

          socket.data.participant = participant;
          socket.data.role = 'student';
          return next();
        }
      }

      // Unauthenticated socket connection refused
      return next(
        new Error('Authentication failed: Missing or invalid credentials.'),
      );
    } catch (err) {
      return next(new Error(`Socket authentication error: ${err.message}`));
    }
  });

  io.on('connection', (socket) => {
    const role = socket.data.role;

    // Helper to send server-authoritative participant list to room
    const broadcastParticipantList = async (classroomId) => {
      const participants = await ClassroomParticipantModel.find({ classroomId })
        .sort({ joinedAt: 1 })
        .select('_id displayName status joinedAt lastSeenAt');

      io.to(`classroom:${classroomId}`).emit('participants:update', {
        classroomId,
        participants: participants.map((p) => ({
          id: p._id,
          displayName: p.displayName,
          status: p.status,
          joinedAt: p.joinedAt,
          lastSeenAt: p.lastSeenAt,
        })),
        connectedCount: participants.filter((p) => p.status === 'connected')
          .length,
      });
    };

    // Helper to validate classroomId parameter
    const isValidId = (id) =>
      typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);

    // ==========================================
    // Teacher Event Handlers
    // ==========================================
    if (role === 'teacher' || role === 'admin') {
      const teacher = socket.data.user;

      // Teacher joins classroom room
      socket.on('teacher:join', async (data, callback) => {
        try {
          const { classroomId } = data || {};
          if (!isValidId(classroomId)) {
            return callback?.({
              success: false,
              error: 'Invalid classroomId format.',
            });
          }

          const classroom = await ClassroomModel.findById(classroomId);

          if (!classroom) {
            return callback?.({
              success: false,
              error: 'Classroom not found.',
            });
          }

          if (
            classroom.teacherId.toString() !== teacher._id.toString() &&
            teacher.role !== 'admin'
          ) {
            return callback?.({
              success: false,
              error: 'Access denied: not your classroom.',
            });
          }

          socket.join(`classroom:${classroomId}`);
          socket.data.classroomId = classroomId;

          callback?.({
            success: true,
            data: {
              classroomId,
              status: classroom.status,
            },
          });

          await broadcastParticipantList(classroomId);
        } catch (err) {
          callback?.({ success: false, error: err.message });
        }
      });

      // Teacher starts classroom
      socket.on('classroom:start', async (data, callback) => {
        try {
          const classroomId = socket.data.classroomId || data?.classroomId;
          if (!isValidId(classroomId)) {
            return callback?.({
              success: false,
              error: 'Invalid or missing classroomId.',
            });
          }

          const classroom = await ClassroomModel.findById(classroomId);

          if (
            !classroom ||
            (classroom.teacherId.toString() !== teacher._id.toString() &&
              teacher.role !== 'admin')
          ) {
            return callback?.({
              success: false,
              error: 'Unauthorized or classroom not found.',
            });
          }

          if (classroom.status === 'completed') {
            return callback?.({
              success: false,
              error: 'Cannot start completed classroom.',
            });
          }

          classroom.status = 'active';
          classroom.startedAt = classroom.startedAt || new Date();
          await classroom.save();

          io.to(`classroom:${classroomId}`).emit('classroom:state', {
            classroomId,
            status: classroom.status,
            startedAt: classroom.startedAt,
          });

          callback?.({ success: true, status: classroom.status });
        } catch (err) {
          callback?.({ success: false, error: err.message });
        }
      });

      // Teacher pauses classroom
      socket.on('classroom:pause', async (data, callback) => {
        try {
          const classroomId = socket.data.classroomId || data?.classroomId;
          if (!isValidId(classroomId)) {
            return callback?.({
              success: false,
              error: 'Invalid or missing classroomId.',
            });
          }

          const classroom = await ClassroomModel.findById(classroomId);

          if (
            !classroom ||
            (classroom.teacherId.toString() !== teacher._id.toString() &&
              teacher.role !== 'admin')
          ) {
            return callback?.({
              success: false,
              error: 'Unauthorized or classroom not found.',
            });
          }

          classroom.status = 'paused';
          classroom.pausedAt = new Date();
          await classroom.save();

          io.to(`classroom:${classroomId}`).emit('classroom:state', {
            classroomId,
            status: classroom.status,
            pausedAt: classroom.pausedAt,
          });

          callback?.({ success: true, status: classroom.status });
        } catch (err) {
          callback?.({ success: false, error: err.message });
        }
      });

      // Teacher resumes classroom
      socket.on('classroom:resume', async (data, callback) => {
        try {
          const classroomId = socket.data.classroomId || data?.classroomId;
          if (!isValidId(classroomId)) {
            return callback?.({
              success: false,
              error: 'Invalid or missing classroomId.',
            });
          }

          const classroom = await ClassroomModel.findById(classroomId);

          if (
            !classroom ||
            (classroom.teacherId.toString() !== teacher._id.toString() &&
              teacher.role !== 'admin')
          ) {
            return callback?.({
              success: false,
              error: 'Unauthorized or classroom not found.',
            });
          }

          classroom.status = 'active';
          await classroom.save();

          io.to(`classroom:${classroomId}`).emit('classroom:state', {
            classroomId,
            status: classroom.status,
          });

          callback?.({ success: true, status: classroom.status });
        } catch (err) {
          callback?.({ success: false, error: err.message });
        }
      });

      // Teacher ends classroom
      socket.on('classroom:end', async (data, callback) => {
        try {
          const classroomId = socket.data.classroomId || data?.classroomId;
          if (!isValidId(classroomId)) {
            return callback?.({
              success: false,
              error: 'Invalid or missing classroomId.',
            });
          }

          const classroom = await ClassroomModel.findById(classroomId);

          if (
            !classroom ||
            (classroom.teacherId.toString() !== teacher._id.toString() &&
              teacher.role !== 'admin')
          ) {
            return callback?.({
              success: false,
              error: 'Unauthorized or classroom not found.',
            });
          }

          classroom.status = 'completed';
          classroom.endedAt = new Date();
          await classroom.save();

          io.to(`classroom:${classroomId}`).emit('classroom:state', {
            classroomId,
            status: classroom.status,
            endedAt: classroom.endedAt,
          });

          callback?.({ success: true, status: classroom.status });
        } catch (err) {
          callback?.({ success: false, error: err.message });
        }
      });
    }

    // ==========================================
    // Student Event Handlers
    // ==========================================
    if (role === 'student') {
      const participant = socket.data.participant;
      const classroomId = participant.classroomId.toString();

      // Student is strictly joined ONLY to their authenticated participant's classroom
      socket.join(`classroom:${classroomId}`);
      socket.data.classroomId = classroomId;

      // Update participant socket and status to connected
      ClassroomParticipantModel.findByIdAndUpdate(participant._id, {
        status: 'connected',
        socketId: socket.id,
        lastSeenAt: new Date(),
      }).then(() => broadcastParticipantList(classroomId));

      // Student announces presence or requests current classroom state
      socket.on('student:sync', async (_data, callback) => {
        try {
          const classroom = await ClassroomModel.findById(classroomId);
          callback?.({
            success: true,
            data: {
              classroomId,
              status: classroom?.status || 'waiting',
              participant: {
                id: participant._id,
                displayName: participant.displayName,
              },
            },
          });
        } catch (err) {
          callback?.({ success: false, error: err.message });
        }
      });
    }

    // ==========================================
    // Disconnect Handler
    // ==========================================
    socket.on('disconnect', async () => {
      if (socket.data.role === 'student' && socket.data.participant) {
        const participantId = socket.data.participant._id;
        const classroomId = socket.data.classroomId;

        try {
          await ClassroomParticipantModel.findByIdAndUpdate(participantId, {
            status: 'disconnected',
            lastSeenAt: new Date(),
          });

          if (classroomId) {
            await broadcastParticipantList(classroomId);
          }
        } catch {
          // Silent cleanup failure handling
        }
      }
    });
  });

  ioInstance = io;
  return io;
}
