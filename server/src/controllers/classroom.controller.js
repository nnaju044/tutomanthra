import * as classroomService from '../services/classroom.service.js';

/**
 * Controller: Create classroom (Teacher/Admin).
 */
export async function createClassroom(req, res) {
  try {
    const { classroom, joinToken } = await classroomService.createClassroom(
      req.body.sessionId,
      req.user.id,
    );
    return res.status(201).json({
      success: true,
      data: {
        classroom,
        joinToken,
      },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_CREATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get classroom details (Teacher/Admin).
 */
export async function getClassroomById(req, res) {
  try {
    const classroom = await classroomService.getClassroomById(
      req.params.id,
      req.user,
    );
    return res.status(200).json({
      success: true,
      data: { classroom },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_NOT_FOUND',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Start classroom (Teacher/Admin).
 */
export async function startClassroom(req, res) {
  try {
    const classroom = await classroomService.startClassroom(
      req.params.id,
      req.user,
    );
    return res.status(200).json({
      success: true,
      data: { classroom },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_START_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Pause classroom (Teacher/Admin).
 */
export async function pauseClassroom(req, res) {
  try {
    const classroom = await classroomService.pauseClassroom(
      req.params.id,
      req.user,
    );
    return res.status(200).json({
      success: true,
      data: { classroom },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_PAUSE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Resume classroom (Teacher/Admin).
 */
export async function resumeClassroom(req, res) {
  try {
    const classroom = await classroomService.resumeClassroom(
      req.params.id,
      req.user,
    );
    return res.status(200).json({
      success: true,
      data: { classroom },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_RESUME_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: End classroom (Teacher/Admin).
 */
export async function endClassroom(req, res) {
  try {
    const classroom = await classroomService.endClassroom(
      req.params.id,
      req.user,
    );
    return res.status(200).json({
      success: true,
      data: { classroom },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_END_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List classroom participants (Teacher/Admin).
 */
export async function getClassroomParticipants(req, res) {
  try {
    const participants = await classroomService.getClassroomParticipants(
      req.params.id,
      req.user,
    );
    return res.status(200).json({
      success: true,
      data: { participants },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_PARTICIPANTS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Student join classroom (Public with joinToken).
 */
export async function joinClassroomAsStudent(req, res) {
  try {
    const result = await classroomService.joinClassroomAsStudent(
      req.body.joinToken,
      req.body.displayName,
    );
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_JOIN_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Student reconnect (Public with participantToken).
 */
export async function reconnectStudent(req, res) {
  try {
    const result = await classroomService.reconnectStudent(
      req.body.participantToken,
    );
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CLASSROOM_RECONNECT_ERROR',
        message: err.message,
      },
    });
  }
}
