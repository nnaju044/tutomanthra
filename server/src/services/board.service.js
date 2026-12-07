import { BoardModel } from '../models/board.model.js';
import { ClassGradeModel } from '../models/class-grade.model.js';

/**
 * Service: Create a new Board (Admin only).
 * Ensures code and name uniqueness and normalizes code to uppercase.
 * @param {Object} data
 * @param {string} data.name
 * @param {string} data.code
 * @param {string} [data.description]
 * @param {number} [data.order]
 * @returns {Promise<Object>}
 */
export async function createBoard(data) {
  const normalizedCode = data.code.trim().toUpperCase();
  const trimmedName = data.name.trim();

  // Check unique code
  const existingCode = await BoardModel.findOne({ code: normalizedCode });
  if (existingCode) {
    const error = new Error(
      `Board with code "${normalizedCode}" already exists.`,
    );
    error.statusCode = 409;
    error.code = 'BOARD_CODE_EXISTS';
    throw error;
  }

  // Check unique name (case-insensitive)
  const existingName = await BoardModel.findOne({
    name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
  });
  if (existingName) {
    const error = new Error(`Board with name "${trimmedName}" already exists.`);
    error.statusCode = 409;
    error.code = 'BOARD_NAME_EXISTS';
    throw error;
  }

  const board = new BoardModel({
    name: trimmedName,
    code: normalizedCode,
    description: data.description?.trim(),
    order: data.order ?? 0,
    isActive: true,
  });

  return await board.save();
}

/**
 * Service: List boards for admin with pagination, search, status filtering and ordering.
 * @param {Object} queryParams
 * @returns {Promise<Object>}
 */
export async function getAdminBoards(queryParams = {}) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(queryParams.limit, 10) || 20),
  );
  const skip = (page - 1) * limit;

  const filter = {};

  if (queryParams.status === 'active') {
    filter.isActive = true;
  } else if (queryParams.status === 'inactive') {
    filter.isActive = false;
  }

  if (queryParams.search) {
    const searchRegex = new RegExp(queryParams.search.trim(), 'i');
    filter.$or = [{ name: searchRegex }, { code: searchRegex }];
  }

  const [boards, total] = await Promise.all([
    BoardModel.find(filter)
      .sort({ order: 1, name: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    BoardModel.countDocuments(filter),
  ]);

  return {
    boards,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Service: List active boards for teachers.
 * Returns only active boards sorted by display order.
 * @returns {Promise<Array>}
 */
export async function getTeacherBoards() {
  return await BoardModel.find({ isActive: true }).sort({
    order: 1,
    name: 1,
  });
}

/**
 * Service: Get single board by ID.
 * @param {string} id
 * @param {Object} [options]
 * @param {boolean} [options.activeOnly=false]
 * @returns {Promise<Object>}
 */
export async function getBoardById(id, { activeOnly = false } = {}) {
  const filter = { _id: id };
  if (activeOnly) {
    filter.isActive = true;
  }

  const board = await BoardModel.findOne(filter);
  if (!board) {
    const error = new Error('Board not found.');
    error.statusCode = 404;
    error.code = 'BOARD_NOT_FOUND';
    throw error;
  }

  return board;
}

/**
 * Service: Update board details.
 * Validates uniqueness of code and name if changed.
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateBoard(id, updates) {
  const board = await BoardModel.findById(id);
  if (!board) {
    const error = new Error('Board not found.');
    error.statusCode = 404;
    error.code = 'BOARD_NOT_FOUND';
    throw error;
  }

  // Check code uniqueness if changing
  if (updates.code) {
    const normalizedCode = updates.code.trim().toUpperCase();
    if (normalizedCode !== board.code) {
      const existingCode = await BoardModel.findOne({
        code: normalizedCode,
        _id: { $ne: id },
      });
      if (existingCode) {
        const error = new Error(
          `Board with code "${normalizedCode}" already exists.`,
        );
        error.statusCode = 409;
        error.code = 'BOARD_CODE_EXISTS';
        throw error;
      }
      board.code = normalizedCode;
    }
  }

  // Check name uniqueness if changing
  if (updates.name) {
    const trimmedName = updates.name.trim();
    if (trimmedName.toLowerCase() !== board.name.toLowerCase()) {
      const existingName = await BoardModel.findOne({
        name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
        _id: { $ne: id },
      });
      if (existingName) {
        const error = new Error(
          `Board with name "${trimmedName}" already exists.`,
        );
        error.statusCode = 409;
        error.code = 'BOARD_NAME_EXISTS';
        throw error;
      }
    }
    board.name = trimmedName;
  }

  if (updates.description !== undefined) {
    board.description = updates.description?.trim();
  }

  if (updates.order !== undefined) {
    board.order = updates.order;
  }

  if (updates.isActive !== undefined) {
    board.isActive = updates.isActive;
  }

  return await board.save();
}

/**
 * Service: Toggle board active status.
 * @param {string} id
 * @param {boolean} isActive
 * @returns {Promise<Object>}
 */
export async function updateBoardStatus(id, isActive) {
  const board = await BoardModel.findById(id);
  if (!board) {
    const error = new Error('Board not found.');
    error.statusCode = 404;
    error.code = 'BOARD_NOT_FOUND';
    throw error;
  }

  board.isActive = isActive;
  return await board.save();
}

/**
 * Service: Delete board safely.
 * Prevents deletion if the board contains dependent classes.
 * @param {string} id
 * @returns {Promise<{ message: string, board: Object }>}
 */
export async function deleteBoard(id) {
  const board = await BoardModel.findById(id);
  if (!board) {
    const error = new Error('Board not found.');
    error.statusCode = 404;
    error.code = 'BOARD_NOT_FOUND';
    throw error;
  }

  // Check parent-child referential integrity
  const classCount = await ClassGradeModel.countDocuments({ boardId: id });
  if (classCount > 0) {
    const error = new Error(
      `Cannot delete board "${board.name}". It contains ${classCount} active class grade(s). Please remove or reassign classes first, or deactivate the board instead.`,
    );
    error.statusCode = 400;
    error.code = 'BOARD_HAS_DEPENDENT_CLASSES';
    throw error;
  }

  await BoardModel.findByIdAndDelete(id);

  return {
    message: `Board "${board.name}" (${board.code}) deleted successfully.`,
    board,
  };
}
