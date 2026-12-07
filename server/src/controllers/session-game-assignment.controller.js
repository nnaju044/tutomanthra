import * as assignmentService from '../services/session-game-assignment.service.js';

/**
 * Controller: Assign a game to a session (Admin).
 */
export async function assignGameToSession(req, res) {
  try {
    const assignment = await assignmentService.assignGameToSession(
      req.params.sessionId,
      req.body,
    );
    return res.status(201).json({
      success: true,
      data: { assignment },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'ASSIGNMENT_CREATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List all games assigned to a session (Admin).
 */
export async function getAdminSessionGameAssignments(req, res) {
  try {
    const result = await assignmentService.getAdminSessionGameAssignments(
      req.params.sessionId,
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
        code: err.code || 'ASSIGNMENT_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get individual game assignment by ID (Admin).
 */
export async function getAdminGameAssignmentById(req, res) {
  try {
    const assignment = await assignmentService.getAdminGameAssignmentById(
      req.params.id,
    );
    return res.status(200).json({
      success: true,
      data: { assignment },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'ASSIGNMENT_NOT_FOUND',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update game assignment details (Admin).
 */
export async function updateSessionGameAssignment(req, res) {
  try {
    const assignment = await assignmentService.updateSessionGameAssignment(
      req.params.id,
      req.body,
    );
    return res.status(200).json({
      success: true,
      data: { assignment },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'ASSIGNMENT_UPDATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Reorder all game assignments within a session (Admin).
 */
export async function reorderSessionGameAssignments(req, res) {
  try {
    const assignments = await assignmentService.reorderSessionGameAssignments(
      req.params.sessionId,
      req.body.assignmentIds,
    );
    return res.status(200).json({
      success: true,
      data: { assignments },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'ASSIGNMENT_REORDER_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Remove a game assignment from a session (Admin).
 */
export async function deleteSessionGameAssignment(req, res) {
  try {
    const result = await assignmentService.deleteSessionGameAssignment(
      req.params.id,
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
        code: err.code || 'ASSIGNMENT_DELETE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List published game assignments for teachers (Teacher / Read-only).
 */
export async function getTeacherSessionGames(req, res) {
  try {
    const games = await assignmentService.getTeacherSessionGames(
      req.params.sessionId,
    );
    return res.status(200).json({
      success: true,
      data: { games },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'ASSIGNMENT_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}
