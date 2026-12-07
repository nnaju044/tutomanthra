import * as sessionService from '../services/session.service.js';

/**
 * Controller: Create session (Admin).
 */
export async function createSession(req, res) {
  try {
    const session = await sessionService.createSession(req.body);
    return res.status(201).json({
      success: true,
      data: { session },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_CREATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List sessions with filtering, search, and pagination (Admin).
 */
export async function getAdminSessions(req, res) {
  try {
    const result = await sessionService.getAdminSessions(req.query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get session by ID (Admin).
 */
export async function getAdminSessionById(req, res) {
  try {
    const session = await sessionService.getAdminSessionById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { session },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_NOT_FOUND',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update session details and trajectory phases (Admin).
 */
export async function updateSession(req, res) {
  try {
    const session = await sessionService.updateSession(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { session },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_UPDATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update session publication status (Admin).
 */
export async function updateSessionStatus(req, res) {
  try {
    const session = await sessionService.updateSessionStatus(
      req.params.id,
      req.body.status,
    );
    return res.status(200).json({
      success: true,
      data: { session },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_STATUS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Delete session (Admin).
 */
export async function deleteSession(req, res) {
  try {
    const result = await sessionService.deleteSession(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_DELETE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get published sessions under a chapter (Teacher / Read-only).
 */
export async function getTeacherSessionsByChapter(req, res) {
  try {
    const sessions = await sessionService.getTeacherSessionsByChapter(
      req.params.chapterId,
    );
    return res.status(200).json({
      success: true,
      data: { sessions },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single published session details by ID (Teacher / Read-only).
 */
export async function getTeacherSessionById(req, res) {
  try {
    const session = await sessionService.getTeacherSessionById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { session },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'SESSION_NOT_FOUND',
        message: err.message,
      },
    });
  }
}
