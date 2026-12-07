import { GameModel } from '../models/game.model.js';
import { SubjectModel } from '../models/subject.model.js';
import { SessionGameAssignmentModel } from '../models/session-game-assignment.model.js';

/**
 * Service: Create a new Game in the Game Library (Admin only).
 * If category is 'subject', validates that subject exists and that its class and board are active.
 * If category is 'icebreaker', subjectId is optional.
 * Validates supportedModes array is non-empty and contains no duplicates.
 *
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createGame(data) {
  let subjectId = null;

  // 1. If category is subject, validate complete parent hierarchy
  if (data.category === 'subject') {
    if (!data.subjectId) {
      const error = new Error('Subject games require a valid subjectId.');
      error.statusCode = 400;
      error.code = 'SUBJECT_REQUIRED';
      throw error;
    }

    const subject = await SubjectModel.findById(data.subjectId).populate({
      path: 'classId',
      populate: {
        path: 'boardId',
      },
    });

    if (!subject) {
      const error = new Error('Subject not found.');
      error.statusCode = 404;
      error.code = 'SUBJECT_NOT_FOUND';
      throw error;
    }

    if (!subject.isActive) {
      const error = new Error(
        `Cannot create game for inactive subject "${subject.name}". Please activate the subject first.`,
      );
      error.statusCode = 400;
      error.code = 'SUBJECT_INACTIVE';
      throw error;
    }

    const classGrade = subject.classId;
    if (!classGrade || !classGrade.isActive) {
      const error = new Error(
        `Cannot create game because parent class "${classGrade?.displayName || 'Unknown'}" is inactive.`,
      );
      error.statusCode = 400;
      error.code = 'CLASS_INACTIVE';
      throw error;
    }

    const board = classGrade.boardId;
    if (!board || !board.isActive) {
      const error = new Error(
        `Cannot create game because education board "${board?.name || 'Unknown'}" is inactive.`,
      );
      error.statusCode = 400;
      error.code = 'BOARD_INACTIVE';
      throw error;
    }

    subjectId = data.subjectId;
  } else if (data.category === 'icebreaker') {
    // Icebreaker games may optionally reference a subject or remain standalone
    subjectId = data.subjectId || null;
  }

  // 2. Remove duplicate supported modes if any
  const uniqueModes = Array.from(new Set(data.supportedModes || []));
  if (uniqueModes.length === 0) {
    const error = new Error('Game must support at least one game mode.');
    error.statusCode = 400;
    error.code = 'INVALID_SUPPORTED_MODES';
    throw error;
  }

  // 3. Create and save game
  const game = new GameModel({
    title: data.title.trim(),
    description: data.description.trim(),
    category: data.category,
    supportedModes: uniqueModes,
    subjectId,
    defaultDurationMinutes: data.defaultDurationMinutes ?? 10,
    xpMultiplier: data.xpMultiplier ?? 1.0,
    config: data.config ?? {},
    isActive: true,
  });

  return await game.save();
}

/**
 * Service: List games for admin with search, category/subject/mode/status filtering, pagination, and sorting.
 *
 * @param {Object} queryParams
 * @returns {Promise<Object>}
 */
export async function getAdminGames(queryParams = {}) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(queryParams.limit, 10) || 20),
  );
  const skip = (page - 1) * limit;

  const filter = {};

  if (queryParams.category) {
    filter.category = queryParams.category;
  }

  if (queryParams.subjectId) {
    filter.subjectId = queryParams.subjectId;
  }

  if (queryParams.supportedMode) {
    filter.supportedModes = queryParams.supportedMode;
  }

  if (queryParams.status === 'active') {
    filter.isActive = true;
  } else if (queryParams.status === 'inactive') {
    filter.isActive = false;
  }

  if (queryParams.search) {
    const searchRegex = new RegExp(queryParams.search.trim(), 'i');
    filter.$or = [{ title: searchRegex }, { description: searchRegex }];
  }

  // Sorting: support 'title', 'category', or 'createdAt' (default)
  const sort = {};
  if (queryParams.sortBy === 'title') {
    sort.title = queryParams.sortOrder === 'desc' ? -1 : 1;
  } else if (queryParams.sortBy === 'category') {
    sort.category = queryParams.sortOrder === 'desc' ? -1 : 1;
    sort.title = 1;
  } else {
    sort.createdAt = queryParams.sortOrder === 'asc' ? 1 : -1;
  }

  const [games, total] = await Promise.all([
    GameModel.find(filter)
      .populate({
        path: 'subjectId',
        select: 'name code icon isActive classId',
        populate: {
          path: 'classId',
          select: 'displayName gradeNumber isActive boardId',
          populate: {
            path: 'boardId',
            select: 'name code isActive',
          },
        },
      })
      .sort(sort)
      .skip(skip)
      .limit(limit),
    GameModel.countDocuments(filter),
  ]);

  return {
    games,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Service: Get single game details by ID (Admin).
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getAdminGameById(id) {
  const game = await GameModel.findById(id).populate({
    path: 'subjectId',
    select: 'name code icon isActive classId',
    populate: {
      path: 'classId',
      select: 'displayName gradeNumber isActive boardId',
      populate: {
        path: 'boardId',
        select: 'name code isActive',
      },
    },
  });

  if (!game) {
    const error = new Error('Game not found.');
    error.statusCode = 404;
    error.code = 'GAME_NOT_FOUND';
    throw error;
  }

  return game;
}

/**
 * Service: Update game metadata and configuration (Admin).
 * Preserves existing config if config is omitted from update payload.
 *
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateGame(id, updates) {
  const game = await GameModel.findById(id);
  if (!game) {
    const error = new Error('Game not found.');
    error.statusCode = 404;
    error.code = 'GAME_NOT_FOUND';
    throw error;
  }

  const targetCategory = updates.category || game.category;

  // If category is or becomes subject, validate subjectId
  if (targetCategory === 'subject') {
    const targetSubjectId =
      updates.subjectId !== undefined ? updates.subjectId : game.subjectId;
    if (!targetSubjectId) {
      const error = new Error('Subject games require a valid subjectId.');
      error.statusCode = 400;
      error.code = 'SUBJECT_REQUIRED';
      throw error;
    }

    if (
      updates.subjectId &&
      updates.subjectId.toString() !== game.subjectId?.toString()
    ) {
      const subject = await SubjectModel.findById(updates.subjectId).populate({
        path: 'classId',
        populate: {
          path: 'boardId',
        },
      });

      if (!subject) {
        const error = new Error('Subject not found.');
        error.statusCode = 404;
        error.code = 'SUBJECT_NOT_FOUND';
        throw error;
      }

      if (
        !subject.isActive ||
        !subject.classId?.isActive ||
        !subject.classId?.boardId?.isActive
      ) {
        const error = new Error('Subject or parent class/board is inactive.');
        error.statusCode = 400;
        error.code = 'SUBJECT_INACTIVE';
        throw error;
      }
    }
  }

  if (updates.title) {
    game.title = updates.title.trim();
  }

  if (updates.description) {
    game.description = updates.description.trim();
  }

  if (updates.category) {
    game.category = updates.category;
    if (updates.category === 'icebreaker' && updates.subjectId === null) {
      game.subjectId = undefined;
    }
  }

  if (updates.supportedModes) {
    const uniqueModes = Array.from(new Set(updates.supportedModes));
    if (uniqueModes.length === 0) {
      const error = new Error('Game must support at least one game mode.');
      error.statusCode = 400;
      error.code = 'INVALID_SUPPORTED_MODES';
      throw error;
    }
    game.supportedModes = uniqueModes;
  }

  if (updates.subjectId !== undefined) {
    game.subjectId = updates.subjectId || undefined;
  }

  if (updates.defaultDurationMinutes !== undefined) {
    game.defaultDurationMinutes = updates.defaultDurationMinutes;
  }

  if (updates.xpMultiplier !== undefined) {
    game.xpMultiplier = updates.xpMultiplier;
  }

  // Preserve existing config if omitted from update payload
  if (updates.config !== undefined) {
    game.config = updates.config;
  }

  if (updates.isActive !== undefined) {
    game.isActive = updates.isActive;
  }

  await game.save();
  return await game.populate({
    path: 'subjectId',
    select: 'name code icon isActive classId',
    populate: {
      path: 'classId',
      select: 'displayName gradeNumber isActive boardId',
      populate: {
        path: 'boardId',
        select: 'name code isActive',
      },
    },
  });
}

/**
 * Service: Toggle game active status (Admin).
 *
 * @param {string} id
 * @param {boolean} isActive
 * @returns {Promise<Object>}
 */
export async function updateGameStatus(id, isActive) {
  const game = await GameModel.findById(id);
  if (!game) {
    const error = new Error('Game not found.');
    error.statusCode = 404;
    error.code = 'GAME_NOT_FOUND';
    throw error;
  }

  game.isActive = isActive;
  await game.save();

  return await game.populate({
    path: 'subjectId',
    select: 'name code icon isActive classId',
    populate: {
      path: 'classId',
      select: 'displayName gradeNumber isActive boardId',
      populate: {
        path: 'boardId',
        select: 'name code isActive',
      },
    },
  });
}

/**
 * Service: Delete a game safely (Admin).
 * Blocks deletion if session assignments exist in SessionGameAssignmentModel.
 * Never cascade deletes assignments.
 *
 * @param {string} id
 * @returns {Promise<{ message: string, game: Object }>}
 */
export async function deleteGame(id) {
  const game = await GameModel.findById(id);
  if (!game) {
    const error = new Error('Game not found.');
    error.statusCode = 404;
    error.code = 'GAME_NOT_FOUND';
    throw error;
  }

  // Check if assignments exist in SessionGameAssignmentModel
  const assignmentCount = await SessionGameAssignmentModel.countDocuments({
    gameId: id,
  });

  if (assignmentCount > 0) {
    const error = new Error(
      `Cannot delete game "${game.title}". It is assigned to ${assignmentCount} session(s). Remove session assignments first or deactivate the game instead.`,
    );
    error.statusCode = 400;
    error.code = 'GAME_HAS_SESSION_ASSIGNMENTS';
    throw error;
  }

  await GameModel.findByIdAndDelete(id);

  return {
    message: `Game "${game.title}" deleted successfully.`,
    game,
  };
}

/**
 * Service: Browse active games for teachers (Teacher / Read-only).
 * Filters strictly to active games (`isActive: true`).
 * Supports category, subject, and supportedMode filtering.
 *
 * @param {Object} queryParams
 * @returns {Promise<Array>}
 */
export async function getTeacherGames(queryParams = {}) {
  const filter = { isActive: true };

  if (queryParams.category) {
    filter.category = queryParams.category;
  }

  if (queryParams.subjectId) {
    filter.subjectId = queryParams.subjectId;
  }

  if (queryParams.supportedMode) {
    filter.supportedModes = queryParams.supportedMode;
  }

  const games = await GameModel.find(filter)
    .populate({
      path: 'subjectId',
      select: 'name code icon',
    })
    .sort({ title: 1 });

  // Return clean teacher payload omitting internal admin metrics
  return games.map((g) => ({
    id: g._id,
    title: g.title,
    description: g.description,
    category: g.category,
    supportedModes: g.supportedModes,
    subjectId: g.subjectId,
    defaultDurationMinutes: g.defaultDurationMinutes,
    xpMultiplier: g.xpMultiplier,
    config: g.config,
  }));
}

/**
 * Service: Get single active game details by ID (Teacher / Read-only).
 * Only returns active games.
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getTeacherGameById(id) {
  const game = await GameModel.findOne({
    _id: id,
    isActive: true,
  }).populate({
    path: 'subjectId',
    select: 'name code icon',
  });

  if (!game) {
    const error = new Error('Game not found or inactive.');
    error.statusCode = 404;
    error.code = 'GAME_NOT_FOUND';
    throw error;
  }

  return {
    id: game._id,
    title: game.title,
    description: game.description,
    category: game.category,
    supportedModes: game.supportedModes,
    subjectId: game.subjectId,
    defaultDurationMinutes: game.defaultDurationMinutes,
    xpMultiplier: game.xpMultiplier,
    config: game.config,
  };
}
