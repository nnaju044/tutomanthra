import { SessionGameAssignmentModel } from '../models/session-game-assignment.model.js';
import { SessionModel } from '../models/session.model.js';
import { GameModel } from '../models/game.model.js';

/**
 * Computes the effective configuration by shallow-merging the base game config with any overrideConfig,
 * without mutating either stored object.
 *
 * @param {Object} [baseConfig={}]
 * @param {Object} [overrideConfig={}]
 * @returns {Object}
 */
export function computeEffectiveConfig(baseConfig = {}, overrideConfig = {}) {
  return {
    ...(baseConfig || {}),
    ...(overrideConfig || {}),
  };
}

/**
 * Service: Assign a game to a session (Admin only).
 * Validates that session exists.
 * Validates that the session's complete ancestor hierarchy (chapter, subject, class, board) is active.
 * Validates that the game exists and is active.
 * For subject games, validates that the game's subject matches the session's subject.
 * Icebreakers can be assigned to any session.
 * If phaseNumber is provided, validates that it matches one of the session's trajectoryPhases.
 * Enforces compound uniqueness { sessionId, gameId }.
 *
 * @param {string} sessionId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function assignGameToSession(sessionId, data) {
  // 1. Verify session exists and load full parent hierarchy
  const session = await SessionModel.findById(sessionId).populate({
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
    const error = new Error('Session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 2. Validate complete session ancestor hierarchy is active
  const chapter = session.chapterId;
  if (!chapter || !chapter.isActive) {
    const error = new Error(
      `Cannot assign game because chapter "${chapter?.title || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'CHAPTER_INACTIVE';
    throw error;
  }

  const subject = chapter.subjectId;
  if (!subject || !subject.isActive) {
    const error = new Error(
      `Cannot assign game because subject "${subject?.name || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'SUBJECT_INACTIVE';
    throw error;
  }

  const classGrade = subject.classId;
  if (!classGrade || !classGrade.isActive) {
    const error = new Error(
      `Cannot assign game because class "${classGrade?.displayName || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'CLASS_INACTIVE';
    throw error;
  }

  const board = classGrade.boardId;
  if (!board || !board.isActive) {
    const error = new Error(
      `Cannot assign game because education board "${board?.name || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  // 3. Verify game exists and is active
  const game = await GameModel.findById(data.gameId);
  if (!game) {
    const error = new Error('Game not found.');
    error.statusCode = 404;
    error.code = 'GAME_NOT_FOUND';
    throw error;
  }

  if (!game.isActive) {
    const error = new Error(
      `Cannot assign inactive game "${game.title}". Please activate the game in the Game Library first.`,
    );
    error.statusCode = 400;
    error.code = 'GAME_INACTIVE';
    throw error;
  }

  // 4. Verify subject compatibility: subject games must match the session's subject
  if (game.category === 'subject') {
    const sessionSubjectId = subject._id.toString();
    const gameSubjectId = game.subjectId ? game.subjectId.toString() : null;

    if (gameSubjectId !== sessionSubjectId) {
      const error = new Error(
        `Subject mismatch: Game "${game.title}" belongs to a different subject and cannot be assigned to this session.`,
      );
      error.statusCode = 400;
      error.code = 'GAME_SUBJECT_MISMATCH';
      throw error;
    }
  }

  // 5. Validate phaseNumber against session trajectoryPhases if provided
  if (data.phaseNumber !== undefined && data.phaseNumber !== null) {
    const validPhaseNumbers = (session.trajectoryPhases || []).map(
      (p) => p.phaseNumber,
    );
    if (!validPhaseNumbers.includes(data.phaseNumber)) {
      const error = new Error(
        `Invalid phaseNumber ${data.phaseNumber}. Session trajectory phases available: [${validPhaseNumbers.join(', ')}].`,
      );
      error.statusCode = 400;
      error.code = 'INVALID_PHASE_NUMBER';
      throw error;
    }
  }

  // 6. Check unique constraint for { sessionId, gameId }
  const existingAssignment = await SessionGameAssignmentModel.findOne({
    sessionId,
    gameId: data.gameId,
  });

  if (existingAssignment) {
    const error = new Error(
      `Game "${game.title}" is already assigned to this session. Duplicate assignments are not permitted.`,
    );
    error.statusCode = 409;
    error.code = 'GAME_ALREADY_ASSIGNED';
    throw error;
  }

  // 7. Calculate display order if not specified
  let order = data.order;
  if (order === undefined) {
    const highestOrder = await SessionGameAssignmentModel.findOne({ sessionId })
      .sort({ order: -1 })
      .select('order');
    order = highestOrder ? (highestOrder.order ?? 0) + 1 : 0;
  }

  // 8. Create assignment record
  const assignment = new SessionGameAssignmentModel({
    sessionId,
    gameId: data.gameId,
    phaseNumber: data.phaseNumber ?? undefined,
    order,
    overrideConfig: data.overrideConfig ?? {},
  });

  await assignment.save();

  return await assignment.populate({
    path: 'gameId',
    select:
      'title description category supportedModes defaultDurationMinutes xpMultiplier config isActive subjectId',
  });
}

/**
 * Service: List all game assignments for a session (Admin).
 *
 * @param {string} sessionId
 * @returns {Promise<Object>}
 */
export async function getAdminSessionGameAssignments(sessionId) {
  // 1. Verify session exists
  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const error = new Error('Session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 2. Fetch assignments sorted by order ascending, then createdAt ascending
  const assignments = await SessionGameAssignmentModel.find({ sessionId })
    .populate({
      path: 'gameId',
      select:
        'title description category supportedModes defaultDurationMinutes xpMultiplier config isActive subjectId',
    })
    .sort({ order: 1, createdAt: 1 });

  const formatted = assignments.map((a) => {
    const game = a.gameId;
    const effectiveConfig = computeEffectiveConfig(
      game?.config,
      a.overrideConfig,
    );
    return {
      ...a.toObject(),
      effectiveConfig,
    };
  });

  return {
    assignments: formatted,
    total: formatted.length,
  };
}

/**
 * Service: Get single game assignment by ID (Admin).
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getAdminGameAssignmentById(id) {
  const assignment = await SessionGameAssignmentModel.findById(id).populate([
    {
      path: 'gameId',
      select:
        'title description category supportedModes defaultDurationMinutes xpMultiplier config isActive subjectId',
    },
    {
      path: 'sessionId',
      select:
        'sessionNumber title difficulty status trajectoryPhases chapterId',
    },
  ]);

  if (!assignment) {
    const error = new Error('Game assignment not found.');
    error.statusCode = 404;
    error.code = 'ASSIGNMENT_NOT_FOUND';
    throw error;
  }

  const effectiveConfig = computeEffectiveConfig(
    assignment.gameId?.config,
    assignment.overrideConfig,
  );

  return {
    ...assignment.toObject(),
    effectiveConfig,
  };
}

/**
 * Service: Update assignment details (phaseNumber, order, overrideConfig) (Admin).
 * Preserves existing overrideConfig when omitted from update payload.
 * Does not modify base Game config.
 *
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateSessionGameAssignment(id, updates) {
  const assignment = await SessionGameAssignmentModel.findById(id);
  if (!assignment) {
    const error = new Error('Game assignment not found.');
    error.statusCode = 404;
    error.code = 'ASSIGNMENT_NOT_FOUND';
    throw error;
  }

  // If phaseNumber is updated, validate against session's trajectoryPhases
  if (updates.phaseNumber !== undefined) {
    if (updates.phaseNumber === null) {
      assignment.phaseNumber = undefined;
    } else {
      const session = await SessionModel.findById(assignment.sessionId).select(
        'trajectoryPhases',
      );
      if (session) {
        const validPhases = (session.trajectoryPhases || []).map(
          (p) => p.phaseNumber,
        );
        if (!validPhases.includes(updates.phaseNumber)) {
          const error = new Error(
            `Invalid phaseNumber ${updates.phaseNumber}. Available session phases: [${validPhases.join(', ')}].`,
          );
          error.statusCode = 400;
          error.code = 'INVALID_PHASE_NUMBER';
          throw error;
        }
      }
      assignment.phaseNumber = updates.phaseNumber;
    }
  }

  if (updates.order !== undefined) {
    assignment.order = updates.order;
  }

  // Preserve existing overrideConfig if omitted
  if (updates.overrideConfig !== undefined) {
    assignment.overrideConfig = updates.overrideConfig;
  }

  await assignment.save();

  return await assignment.populate({
    path: 'gameId',
    select:
      'title description category supportedModes defaultDurationMinutes xpMultiplier config isActive subjectId',
  });
}

/**
 * Service: Reorder all assignments within a session (Admin).
 * Enforces that all provided assignment IDs belong strictly to the target session.
 *
 * @param {string} sessionId
 * @param {string[]} assignmentIds
 * @returns {Promise<Array>}
 */
export async function reorderSessionGameAssignments(sessionId, assignmentIds) {
  // 1. Verify session exists
  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const error = new Error('Session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 2. Fetch existing assignments for this session
  const existingAssignments = await SessionGameAssignmentModel.find({
    sessionId,
  }).select('_id');

  const existingIdSet = new Set(
    existingAssignments.map((a) => a._id.toString()),
  );

  // 3. Verify all passed assignmentIds belong to this session
  for (const id of assignmentIds) {
    if (!existingIdSet.has(id)) {
      const error = new Error(
        `Assignment "${id}" does not belong to session "${sessionId}". Reordering rejected.`,
      );
      error.statusCode = 400;
      error.code = 'INVALID_ASSIGNMENT_FOR_SESSION';
      throw error;
    }
  }

  // 4. Update orders sequentially
  const updatePromises = assignmentIds.map((id, index) =>
    SessionGameAssignmentModel.findByIdAndUpdate(
      id,
      { order: index + 1 },
      { new: true },
    ),
  );

  await Promise.all(updatePromises);

  // 5. Return updated list populated with game details
  return await SessionGameAssignmentModel.find({ sessionId })
    .populate({
      path: 'gameId',
      select:
        'title description category supportedModes defaultDurationMinutes xpMultiplier config isActive subjectId',
    })
    .sort({ order: 1 });
}

/**
 * Service: Remove a game assignment from a session (Admin).
 * Deletes only the assignment record; never deletes the referenced Game.
 *
 * @param {string} id
 * @returns {Promise<{ message: string, assignment: Object }>}
 */
export async function deleteSessionGameAssignment(id) {
  const assignment = await SessionGameAssignmentModel.findById(id);
  if (!assignment) {
    const error = new Error('Game assignment not found.');
    error.statusCode = 404;
    error.code = 'ASSIGNMENT_NOT_FOUND';
    throw error;
  }

  await SessionGameAssignmentModel.findByIdAndDelete(id);

  return {
    message: 'Game assignment removed from session successfully.',
    assignment,
  };
}

/**
 * Service: List game assignments for teachers (Teacher / Read-only).
 * Verifies that the session has status === 'published' and ancestor hierarchy is completely active.
 * Only returns assignments where the referenced Game is active (`isActive: true`).
 * Calculates and returns effectiveConfig without mutating stored data.
 * Sanitizes admin-only fields.
 *
 * @param {string} sessionId
 * @returns {Promise<Array>}
 */
export async function getTeacherSessionGames(sessionId) {
  // 1. Verify session is published and ancestor tree is active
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

  if (
    !session ||
    !session.chapterId?.isActive ||
    !session.chapterId?.subjectId?.isActive ||
    !session.chapterId?.subjectId?.classId?.isActive ||
    !session.chapterId?.subjectId?.classId?.boardId?.isActive
  ) {
    const error = new Error('Published session not found or inactive.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 2. Fetch assignments populated with game details
  const assignments = await SessionGameAssignmentModel.find({ sessionId })
    .populate({
      path: 'gameId',
      match: { isActive: true }, // Filter to only active games
      select:
        'title description category supportedModes defaultDurationMinutes xpMultiplier config subjectId',
    })
    .sort({ order: 1, createdAt: 1 });

  // 3. Filter out any assignments where the game was inactive or missing
  const activeAssignments = assignments.filter((a) => Boolean(a.gameId));

  // 4. Return sanitized teacher representation with non-mutating effectiveConfig
  return activeAssignments.map((a) => {
    const game = a.gameId;
    const effectiveConfig = computeEffectiveConfig(
      game.config,
      a.overrideConfig,
    );

    return {
      id: a._id,
      sessionId: a.sessionId,
      gameId: game._id,
      gameTitle: game.title,
      gameDescription: game.description,
      category: game.category,
      supportedModes: game.supportedModes,
      defaultDurationMinutes: game.defaultDurationMinutes,
      xpMultiplier: game.xpMultiplier,
      phaseNumber: a.phaseNumber,
      order: a.order,
      effectiveConfig,
    };
  });
}
