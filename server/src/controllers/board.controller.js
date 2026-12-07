import * as boardService from '../services/board.service.js';

/**
 * Controller: Create Board (Admin).
 */
export async function createBoard(req, res) {
  try {
    const board = await boardService.createBoard(req.body);
    return res.status(201).json({
      success: true,
      data: { board },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'CREATE_BOARD_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get all boards for admin with filters and pagination.
 */
export async function getAdminBoards(req, res) {
  try {
    const result = await boardService.getAdminBoards(req.query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'GET_BOARDS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single board by ID (Admin).
 */
export async function getAdminBoardById(req, res) {
  try {
    const board = await boardService.getBoardById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { board },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_BOARD_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update board details (Admin).
 */
export async function updateBoard(req, res) {
  try {
    const board = await boardService.updateBoard(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { board },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'UPDATE_BOARD_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Activate/Deactivate board (Admin).
 */
export async function updateBoardStatus(req, res) {
  try {
    const board = await boardService.updateBoardStatus(
      req.params.id,
      req.body.isActive,
    );
    return res.status(200).json({
      success: true,
      data: {
        board,
        message: `Board "${board.name}" is now ${board.isActive ? 'active' : 'inactive'}.`,
      },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'UPDATE_BOARD_STATUS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Delete board (Admin).
 */
export async function deleteBoard(req, res) {
  try {
    const result = await boardService.deleteBoard(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'DELETE_BOARD_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get active boards (Teacher).
 */
export async function getTeacherBoards(_req, res) {
  try {
    const boards = await boardService.getTeacherBoards();
    return res.status(200).json({
      success: true,
      data: { boards },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'GET_TEACHER_BOARDS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single active board by ID (Teacher).
 */
export async function getTeacherBoardById(req, res) {
  try {
    const board = await boardService.getBoardById(req.params.id, {
      activeOnly: true,
    });
    return res.status(200).json({
      success: true,
      data: { board },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_BOARD_ERROR',
        message: err.message,
      },
    });
  }
}
