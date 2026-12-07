import * as gameService from '../services/game.service.js';

/**
 * Controller: Create a game (Admin).
 */
export async function createGame(req, res) {
  try {
    const game = await gameService.createGame(req.body);
    return res.status(201).json({
      success: true,
      data: { game },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_CREATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List games with pagination, search, filters & sort (Admin).
 */
export async function getAdminGames(req, res) {
  try {
    const result = await gameService.getAdminGames(req.query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get game details by ID (Admin).
 */
export async function getAdminGameById(req, res) {
  try {
    const game = await gameService.getAdminGameById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { game },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_NOT_FOUND',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update game metadata and configuration (Admin).
 */
export async function updateGame(req, res) {
  try {
    const game = await gameService.updateGame(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { game },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_UPDATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Toggle game active status (Admin).
 */
export async function updateGameStatus(req, res) {
  try {
    const game = await gameService.updateGameStatus(
      req.params.id,
      req.body.isActive,
    );
    return res.status(200).json({
      success: true,
      data: { game },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_STATUS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Delete a game safely (Admin).
 */
export async function deleteGame(req, res) {
  try {
    const result = await gameService.deleteGame(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_DELETE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Browse active games (Teacher / Read-only).
 */
export async function getTeacherGames(req, res) {
  try {
    const games = await gameService.getTeacherGames(req.query);
    return res.status(200).json({
      success: true,
      data: { games },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get active game details by ID (Teacher / Read-only).
 */
export async function getTeacherGameById(req, res) {
  try {
    const game = await gameService.getTeacherGameById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { game },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'GAME_NOT_FOUND',
        message: err.message,
      },
    });
  }
}
