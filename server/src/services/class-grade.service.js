import { ClassGradeModel } from '../models/class-grade.model.js';
import { BoardModel } from '../models/board.model.js';
import { SubjectModel } from '../models/subject.model.js';

/**
 * Service: Create a new ClassGrade under a selected board (Admin only).
 * Validates that parent board exists and is active.
 * Enforces grade number uniqueness within the board.
 * @param {Object} data
 * @param {string} data.boardId
 * @param {number} data.gradeNumber
 * @param {string} data.displayName
 * @param {number} [data.order]
 * @returns {Promise<Object>}
 */
export async function createClassGrade(data) {
  // 1. Verify parent board exists
  const board = await BoardModel.findById(data.boardId);
  if (!board) {
    const error = new Error('Parent education board not found.');
    error.statusCode = 404;
    error.code = 'BOARD_NOT_FOUND';
    throw error;
  }

  // 2. Prevent creating classes under inactive boards
  if (!board.isActive) {
    const error = new Error(
      `Cannot add class to inactive board "${board.name}". Please activate the board first.`,
    );
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  // 3. Enforce unique grade number within this board
  const existingGrade = await ClassGradeModel.findOne({
    boardId: data.boardId,
    gradeNumber: data.gradeNumber,
  });
  if (existingGrade) {
    const error = new Error(
      `Class ${data.gradeNumber} already exists under "${board.name}".`,
    );
    error.statusCode = 409;
    error.code = 'GRADE_NUMBER_EXISTS';
    throw error;
  }

  const classGrade = new ClassGradeModel({
    boardId: data.boardId,
    gradeNumber: data.gradeNumber,
    displayName: data.displayName.trim(),
    order: data.order ?? data.gradeNumber,
    isActive: true,
  });

  return await classGrade.save();
}

/**
 * Service: List classes for admin with search, board filtering, status filtering, and sorting.
 * @param {Object} queryParams
 * @returns {Promise<Object>}
 */
export async function getAdminClassGrades(queryParams = {}) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(queryParams.limit, 10) || 20),
  );
  const skip = (page - 1) * limit;

  const filter = {};

  if (queryParams.boardId) {
    filter.boardId = queryParams.boardId;
  }

  if (queryParams.status === 'active') {
    filter.isActive = true;
  } else if (queryParams.status === 'inactive') {
    filter.isActive = false;
  }

  if (queryParams.search) {
    const searchRegex = new RegExp(queryParams.search.trim(), 'i');
    filter.$or = [
      { displayName: searchRegex },
      ...(isNaN(Number(queryParams.search))
        ? []
        : [{ gradeNumber: Number(queryParams.search) }]),
    ];
  }

  // Sorting: support 'gradeNumber' or 'order' (default: order ascending, then gradeNumber)
  const sort = {};
  if (queryParams.sortBy === 'gradeNumber') {
    sort.gradeNumber = queryParams.sortOrder === 'desc' ? -1 : 1;
  } else {
    sort.order = queryParams.sortOrder === 'desc' ? -1 : 1;
    sort.gradeNumber = 1;
  }

  const [classes, total] = await Promise.all([
    ClassGradeModel.find(filter)
      .populate('boardId', 'name code isActive')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    ClassGradeModel.countDocuments(filter),
  ]);

  return {
    classes,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Service: Get single class details by ID (Admin).
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getAdminClassGradeById(id) {
  const classGrade = await ClassGradeModel.findById(id).populate(
    'boardId',
    'name code isActive',
  );

  if (!classGrade) {
    const error = new Error('Class not found.');
    error.statusCode = 404;
    error.code = 'CLASS_NOT_FOUND';
    throw error;
  }

  return classGrade;
}

/**
 * Service: Update class details (Admin).
 * Supports updating displayName, gradeNumber, order, and isActive.
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateClassGrade(id, updates) {
  const classGrade = await ClassGradeModel.findById(id);
  if (!classGrade) {
    const error = new Error('Class not found.');
    error.statusCode = 404;
    error.code = 'CLASS_NOT_FOUND';
    throw error;
  }

  // If changing gradeNumber, check uniqueness within the same board
  if (
    updates.gradeNumber !== undefined &&
    updates.gradeNumber !== classGrade.gradeNumber
  ) {
    const existing = await ClassGradeModel.findOne({
      boardId: classGrade.boardId,
      gradeNumber: updates.gradeNumber,
      _id: { $ne: id },
    });
    if (existing) {
      const error = new Error(
        `Class ${updates.gradeNumber} already exists under this board.`,
      );
      error.statusCode = 409;
      error.code = 'GRADE_NUMBER_EXISTS';
      throw error;
    }
    classGrade.gradeNumber = updates.gradeNumber;
  }

  if (updates.displayName !== undefined) {
    classGrade.displayName = updates.displayName.trim();
  }

  if (updates.order !== undefined) {
    classGrade.order = updates.order;
  }

  if (updates.isActive !== undefined) {
    classGrade.isActive = updates.isActive;
  }

  await classGrade.save();
  return await classGrade.populate('boardId', 'name code isActive');
}

/**
 * Service: Toggle class active status (Admin).
 * @param {string} id
 * @param {boolean} isActive
 * @returns {Promise<Object>}
 */
export async function updateClassGradeStatus(id, isActive) {
  const classGrade = await ClassGradeModel.findById(id);
  if (!classGrade) {
    const error = new Error('Class not found.');
    error.statusCode = 404;
    error.code = 'CLASS_NOT_FOUND';
    throw error;
  }

  classGrade.isActive = isActive;
  await classGrade.save();
  return await classGrade.populate('boardId', 'name code isActive');
}

/**
 * Service: Delete class safely (Admin).
 * Blocks deletion if the class contains dependent academic subjects.
 * @param {string} id
 * @returns {Promise<{ message: string, classGrade: Object }>}
 */
export async function deleteClassGrade(id) {
  const classGrade = await ClassGradeModel.findById(id);
  if (!classGrade) {
    const error = new Error('Class not found.');
    error.statusCode = 404;
    error.code = 'CLASS_NOT_FOUND';
    throw error;
  }

  // Check parent-child referential integrity against dependent subjects
  const subjectCount = await SubjectModel.countDocuments({ classId: id });
  if (subjectCount > 0) {
    const error = new Error(
      `Cannot delete class "${classGrade.displayName}". It contains ${subjectCount} active subject(s). Please remove or reassign subjects first, or deactivate the class instead.`,
    );
    error.statusCode = 400;
    error.code = 'CLASS_HAS_DEPENDENT_SUBJECTS';
    throw error;
  }

  await ClassGradeModel.findByIdAndDelete(id);

  return {
    message: `Class "${classGrade.displayName}" deleted successfully.`,
    classGrade,
  };
}

/**
 * Service: List active classes under a specific active board (Teacher).
 * @param {string} boardId
 * @returns {Promise<Array>}
 */
export async function getTeacherClassesByBoard(boardId) {
  // Verify board exists and is active
  const board = await BoardModel.findOne({ _id: boardId, isActive: true });
  if (!board) {
    const error = new Error('Active education board not found.');
    error.statusCode = 404;
    error.code = 'BOARD_NOT_FOUND';
    throw error;
  }

  return await ClassGradeModel.find({
    boardId,
    isActive: true,
  }).sort({ order: 1, gradeNumber: 1 });
}

/**
 * Service: Get single active class details by ID (Teacher).
 * Ensures both the class and its parent board are active.
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getTeacherClassGradeById(id) {
  const classGrade = await ClassGradeModel.findOne({
    _id: id,
    isActive: true,
  }).populate('boardId', 'name code isActive');

  if (!classGrade || !classGrade.boardId?.isActive) {
    const error = new Error('Class not found or inactive.');
    error.statusCode = 404;
    error.code = 'CLASS_NOT_FOUND';
    throw error;
  }

  return classGrade;
}
