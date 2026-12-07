import { ClassroomModel } from '../models/classroom.model.js';
import { ClassroomParticipantModel } from '../models/classroom-participant.model.js';
import { SessionModel } from '../models/session.model.js';
import { generateSecureToken, hashToken } from '../utils/crypto.js';
import { emitClassroomState } from './socket.service.js';

/**
 * Service: Create a new Live Classroom for a published session (Teacher/Admin).
 * Validates that the session is published and that the complete ancestor hierarchy
 * (chapter, subject, class, board) is active.
 *
 * @param {string} sessionId
 * @param {string} teacherId
 * @returns {Promise<{ classroom: Object, joinToken: string }>}
 */
export async function createClassroom(sessionId, teacherId) {
  // 1. Verify session exists, is published, and complete ancestor hierarchy is active
  const session = await SessionModel.findOne({
    _id: sessionId,
    status: 'published',
  }).populate({
    path: 'chapterId',
    populate: {
      path: 'subjectId',
      populate: {
        path: 'classId',
        populate: {
          path: 'boardId',
        },
      },
    },
  });

  if (!session) {
    const error = new Error('Published session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  const chapter = session.chapterId;
  if (!chapter || !chapter.isActive) {
    const error = new Error('Parent chapter is inactive or missing.');
    error.statusCode = 400;
    error.code = 'CHAPTER_INACTIVE';
    throw error;
  }

  const subject = chapter.subjectId;
  if (!subject || !subject.isActive) {
    const error = new Error('Parent subject is inactive or missing.');
    error.statusCode = 400;
    error.code = 'SUBJECT_INACTIVE';
    throw error;
  }

  const classGrade = subject.classId;
  if (!classGrade || !classGrade.isActive) {
    const error = new Error('Parent class is inactive or missing.');
    error.statusCode = 400;
    error.code = 'CLASS_INACTIVE';
    throw error;
  }

  const board = classGrade.boardId;
  if (!board || !board.isActive) {
    const error = new Error('Parent education board is inactive or missing.');
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  // 2. Generate secure unguessable join token
  const rawJoinToken = generateSecureToken(24);
  const joinTokenHash = hashToken(rawJoinToken);

  // 3. Create classroom in 'waiting' state
  const classroom = new ClassroomModel({
    sessionId,
    teacherId,
    joinTokenHash,
    status: 'waiting',
  });

  const classroomDoc = await classroom.save();
  const classroomObj = classroomDoc.toObject();
  delete classroomObj.joinTokenHash;

  return {
    classroom: classroomObj,
    joinToken: rawJoinToken,
  };
}

/**
 * Service: Get classroom details (Teacher/Admin).
 * Enforces ownership: only the creator teacher or an administrator has access.
 *
 * @param {string} classroomId
 * @param {Object} currentUser
 * @returns {Promise<Object>}
 */
export async function getClassroomById(classroomId, currentUser) {
  const classroom = await ClassroomModel.findById(classroomId)
    .populate({
      path: 'sessionId',
      select: 'sessionNumber title difficulty durationMinutes trajectoryPhases',
    })
    .populate({
      path: 'teacherId',
      select: 'name email role',
    });

  if (!classroom) {
    const error = new Error('Classroom not found.');
    error.statusCode = 404;
    error.code = 'CLASSROOM_NOT_FOUND';
    throw error;
  }

  const isTeacherOwner = classroom.teacherId._id.toString() === currentUser.id;
  const isAdmin = currentUser.role === 'admin';

  if (!isTeacherOwner && !isAdmin) {
    const error = new Error('Access denied. You do not own this classroom.');
    error.statusCode = 403;
    error.code = 'FORBIDDEN';
    throw error;
  }

  const participantCount = await ClassroomParticipantModel.countDocuments({
    classroomId,
    status: 'connected',
  });

  const classroomObj = classroom.toObject();
  delete classroomObj.joinTokenHash;

  return {
    ...classroomObj,
    participantCount,
  };
}

/**
 * Service: Start the classroom (Transition: waiting -> active).
 *
 * @param {string} classroomId
 * @param {Object} currentUser
 * @returns {Promise<Object>}
 */
export async function startClassroom(classroomId, currentUser) {
  const classroom = await ClassroomModel.findById(classroomId);
  if (!classroom) {
    const error = new Error('Classroom not found.');
    error.statusCode = 404;
    error.code = 'CLASSROOM_NOT_FOUND';
    throw error;
  }

  if (
    classroom.teacherId.toString() !== currentUser.id &&
    currentUser.role !== 'admin'
  ) {
    const error = new Error(
      'Only the creator teacher can start this classroom.',
    );
    error.statusCode = 403;
    error.code = 'FORBIDDEN';
    throw error;
  }

  if (classroom.status === 'completed') {
    const error = new Error('Cannot start a completed classroom.');
    error.statusCode = 400;
    error.code = 'CLASSROOM_COMPLETED';
    throw error;
  }

  if (classroom.status === 'active') {
    return classroom;
  }

  classroom.status = 'active';
  classroom.startedAt = classroom.startedAt || new Date();
  const saved = await classroom.save();
  const result = saved.toObject();
  delete result.joinTokenHash;

  // Broadcast state change to any connected students in the room
  emitClassroomState(classroomId, {
    classroomId,
    status: classroom.status,
    startedAt: classroom.startedAt,
  });

  return result;
}

/**
 * Service: Pause the classroom (Transition: active -> paused).
 *
 * @param {string} classroomId
 * @param {Object} currentUser
 * @returns {Promise<Object>}
 */
export async function pauseClassroom(classroomId, currentUser) {
  const classroom = await ClassroomModel.findById(classroomId);
  if (!classroom) {
    const error = new Error('Classroom not found.');
    error.statusCode = 404;
    error.code = 'CLASSROOM_NOT_FOUND';
    throw error;
  }

  if (
    classroom.teacherId.toString() !== currentUser.id &&
    currentUser.role !== 'admin'
  ) {
    const error = new Error(
      'Only the creator teacher can pause this classroom.',
    );
    error.statusCode = 403;
    error.code = 'FORBIDDEN';
    throw error;
  }

  if (classroom.status !== 'active') {
    const error = new Error(
      `Cannot pause classroom in "${classroom.status}" status.`,
    );
    error.statusCode = 400;
    error.code = 'INVALID_CLASSROOM_STATUS';
    throw error;
  }

  classroom.status = 'paused';
  classroom.pausedAt = new Date();
  const saved = await classroom.save();
  const result = saved.toObject();
  delete result.joinTokenHash;

  emitClassroomState(classroomId, {
    classroomId,
    status: classroom.status,
    pausedAt: classroom.pausedAt,
  });

  return result;
}

/**
 * Service: Resume the classroom (Transition: paused -> active).
 *
 * @param {string} classroomId
 * @param {Object} currentUser
 * @returns {Promise<Object>}
 */
export async function resumeClassroom(classroomId, currentUser) {
  const classroom = await ClassroomModel.findById(classroomId);
  if (!classroom) {
    const error = new Error('Classroom not found.');
    error.statusCode = 404;
    error.code = 'CLASSROOM_NOT_FOUND';
    throw error;
  }

  if (
    classroom.teacherId.toString() !== currentUser.id &&
    currentUser.role !== 'admin'
  ) {
    const error = new Error(
      'Only the creator teacher can resume this classroom.',
    );
    error.statusCode = 403;
    error.code = 'FORBIDDEN';
    throw error;
  }

  if (classroom.status !== 'paused') {
    const error = new Error(
      `Cannot resume classroom in "${classroom.status}" status.`,
    );
    error.statusCode = 400;
    error.code = 'INVALID_CLASSROOM_STATUS';
    throw error;
  }

  classroom.status = 'active';
  const savedResume = await classroom.save();
  const resultResume = savedResume.toObject();
  delete resultResume.joinTokenHash;

  emitClassroomState(classroomId, {
    classroomId,
    status: classroom.status,
  });

  return resultResume;
}

/**
 * Service: End the classroom (Transition: any -> completed).
 *
 * @param {string} classroomId
 * @param {Object} currentUser
 * @returns {Promise<Object>}
 */
export async function endClassroom(classroomId, currentUser) {
  const classroom = await ClassroomModel.findById(classroomId);
  if (!classroom) {
    const error = new Error('Classroom not found.');
    error.statusCode = 404;
    error.code = 'CLASSROOM_NOT_FOUND';
    throw error;
  }

  if (
    classroom.teacherId.toString() !== currentUser.id &&
    currentUser.role !== 'admin'
  ) {
    const error = new Error('Only the creator teacher can end this classroom.');
    error.statusCode = 403;
    error.code = 'FORBIDDEN';
    throw error;
  }

  classroom.status = 'completed';
  classroom.endedAt = new Date();
  const savedEnd = await classroom.save();
  const resultEnd = savedEnd.toObject();
  delete resultEnd.joinTokenHash;

  emitClassroomState(classroomId, {
    classroomId,
    status: classroom.status,
    endedAt: classroom.endedAt,
  });

  return resultEnd;
}

/**
 * Service: List participants of a classroom (Teacher/Admin).
 *
 * @param {string} classroomId
 * @param {Object} currentUser
 * @returns {Promise<Array>}
 */
export async function getClassroomParticipants(classroomId, currentUser) {
  const classroom = await ClassroomModel.findById(classroomId);
  if (!classroom) {
    const error = new Error('Classroom not found.');
    error.statusCode = 404;
    error.code = 'CLASSROOM_NOT_FOUND';
    throw error;
  }

  if (
    classroom.teacherId.toString() !== currentUser.id &&
    currentUser.role !== 'admin'
  ) {
    const error = new Error('Access denied. You do not own this classroom.');
    error.statusCode = 403;
    error.code = 'FORBIDDEN';
    throw error;
  }

  const participants = await ClassroomParticipantModel.find({ classroomId })
    .sort({ joinedAt: 1 })
    .select('_id displayName status joinedAt lastSeenAt');

  return participants.map((p) => ({
    id: p._id,
    displayName: p.displayName,
    status: p.status,
    joinedAt: p.joinedAt,
    lastSeenAt: p.lastSeenAt,
  }));
}

/**
 * Service: Student join classroom using unguessable join token and normalized display name.
 * Returns classroom ID, participant ID, and participant reconnect token.
 *
 * @param {string} rawJoinToken
 * @param {string} rawDisplayName
 * @returns {Promise<{ classroomId: string, participantId: string, participantToken: string, status: string, classroomStatus: string }>}
 */
export async function joinClassroomAsStudent(rawJoinToken, rawDisplayName) {
  const joinTokenHash = hashToken(rawJoinToken);
  const classroom = await ClassroomModel.findOne({ joinTokenHash });

  if (!classroom) {
    const error = new Error('Invalid or expired join token.');
    error.statusCode = 404;
    error.code = 'INVALID_JOIN_TOKEN';
    throw error;
  }

  if (classroom.status === 'completed') {
    const error = new Error('This live classroom has already ended.');
    error.statusCode = 400;
    error.code = 'CLASSROOM_COMPLETED';
    throw error;
  }

  const normalizedDisplayName = rawDisplayName.trim();

  // Generate secure reconnect participant credential
  const rawParticipantToken = generateSecureToken(24);
  const participantTokenHash = hashToken(rawParticipantToken);

  const participant = new ClassroomParticipantModel({
    classroomId: classroom._id,
    displayName: normalizedDisplayName,
    participantTokenHash,
    status: 'connected',
    joinedAt: new Date(),
    lastSeenAt: new Date(),
  });

  await participant.save();

  return {
    classroomId: classroom._id.toString(),
    participantId: participant._id.toString(),
    participantToken: rawParticipantToken,
    status: participant.status,
    classroomStatus: classroom.status,
  };
}

/**
 * Service: Student reconnect to classroom using participant token.
 * Restores participant identity.
 *
 * @param {string} rawParticipantToken
 * @returns {Promise<{ classroomId: string, participantId: string, displayName: string, status: string, classroomStatus: string }>}
 */
export async function reconnectStudent(rawParticipantToken) {
  const participantTokenHash = hashToken(rawParticipantToken);
  const participant = await ClassroomParticipantModel.findOne({
    participantTokenHash,
  });

  if (!participant) {
    const error = new Error(
      'Invalid reconnect token or participant record not found.',
    );
    error.statusCode = 404;
    error.code = 'PARTICIPANT_NOT_FOUND';
    throw error;
  }

  const classroom = await ClassroomModel.findById(participant.classroomId);
  if (!classroom) {
    const error = new Error(
      'Classroom associated with participant no longer exists.',
    );
    error.statusCode = 404;
    error.code = 'CLASSROOM_NOT_FOUND';
    throw error;
  }

  if (classroom.status === 'completed') {
    const error = new Error('Cannot reconnect to an ended live classroom.');
    error.statusCode = 400;
    error.code = 'CLASSROOM_COMPLETED';
    throw error;
  }

  participant.status = 'connected';
  participant.lastSeenAt = new Date();
  await participant.save();

  return {
    classroomId: classroom._id.toString(),
    participantId: participant._id.toString(),
    displayName: participant.displayName,
    status: participant.status,
    classroomStatus: classroom.status,
  };
}
