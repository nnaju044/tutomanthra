import { SubjectModel } from '../models/subject.model.js';
import { ClassGradeModel } from '../models/class-grade.model.js';
import { ChapterModel } from '../models/chapter.model.js';

/**
 * Service: Create a new Subject under a selected class (Admin only).
 * Validates that parent class exists and is active.
 * Validates that grandparent board exists and is active.
 * Enforces subject name uniqueness within the class (case-insensitive).
 * Normalizes subject code to uppercase.
 * @param {Object} data
 * @param {string} data.classId
 * @param {string} data.name
 * @param {string} data.code
 * @param {string} [data.icon]
 * @param {number} [data.order]
 * @returns {Promise<Object>}
 */
export async function createSubject(data) {
  // 1. Verify parent class exists and load with board
  const classGrade = await ClassGradeModel.findById(data.classId).populate(
    'boardId',
  );
  if (!classGrade) {
    const error = new Error('Parent class not found.');
    error.statusCode = 404;
    error.code = 'CLASS_NOT_FOUND';
    throw error;
  }

  // 2. Prevent creating subjects under inactive classes
  if (!classGrade.isActive) {
    const error = new Error(
      `Cannot add subject to inactive class "${classGrade.displayName}". Please activate the class first.`,
    );
    error.statusCode = 400;
    error.code = 'CLASS_INACTIVE';
    throw error;
  }

  // 3. Prevent creating subjects under inactive boards
  const board = classGrade.boardId;
  if (!board || !board.isActive) {
    const error = new Error(
      `Cannot add subject because the parent education board "${board?.name || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  const trimmedName = data.name.trim();
  const normalizedCode = data.code.trim().toUpperCase();

  // 4. Enforce unique subject name within this class (case-insensitive)
  const existingName = await SubjectModel.findOne({
    classId: data.classId,
    name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
  });
  if (existingName) {
    const error = new Error(
      `Subject "${trimmedName}" already exists in class "${classGrade.displayName}".`,
    );
    error.statusCode = 409;
    error.code = 'SUBJECT_NAME_EXISTS';
    throw error;
  }

  // 5. Create and save subject
  const subject = new SubjectModel({
    classId: data.classId,
    name: trimmedName,
    code: normalizedCode,
    icon: data.icon?.trim() || 'menu_book',
    order: data.order ?? 0,
    isActive: true,
  });

  return await subject.save();
}

/**
 * Service: List subjects for admin with search, board/class filtering, status filtering, and sorting.
 * @param {Object} queryParams
 * @returns {Promise<Object>}
 */
export async function getAdminSubjects(queryParams = {}) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(queryParams.limit, 10) || 20),
  );
  const skip = (page - 1) * limit;

  const filter = {};

  // If boardId filter is provided, find all classes under that board first
  if (queryParams.boardId) {
    const boardClasses = await ClassGradeModel.find({
      boardId: queryParams.boardId,
    }).select('_id');
    const classIds = boardClasses.map((c) => c._id);
    if (queryParams.classId) {
      // If both boardId and classId are given, verify classId belongs to that board
      filter.classId = classIds.some(
        (id) => id.toString() === queryParams.classId,
      )
        ? queryParams.classId
        : null;
    } else {
      filter.classId = { $in: classIds };
    }
  } else if (queryParams.classId) {
    filter.classId = queryParams.classId;
  }

  if (queryParams.status === 'active') {
    filter.isActive = true;
  } else if (queryParams.status === 'inactive') {
    filter.isActive = false;
  }

  if (queryParams.search) {
    const searchRegex = new RegExp(queryParams.search.trim(), 'i');
    filter.$or = [{ name: searchRegex }, { code: searchRegex }];
  }

  // Sorting: support 'order' (default) or 'name'
  const sort = {};
  if (queryParams.sortBy === 'name') {
    sort.name = queryParams.sortOrder === 'desc' ? -1 : 1;
  } else {
    sort.order = queryParams.sortOrder === 'desc' ? -1 : 1;
    sort.name = 1;
  }

  const [subjects, total] = await Promise.all([
    SubjectModel.find(filter)
      .populate({
        path: 'classId',
        select: 'displayName gradeNumber order isActive boardId',
        populate: {
          path: 'boardId',
          select: 'name code isActive',
        },
      })
      .sort(sort)
      .skip(skip)
      .limit(limit),
    SubjectModel.countDocuments(filter),
  ]);

  return {
    subjects,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Service: Get single subject details by ID (Admin).
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getAdminSubjectById(id) {
  const subject = await SubjectModel.findById(id).populate({
    path: 'classId',
    select: 'displayName gradeNumber order isActive boardId',
    populate: {
      path: 'boardId',
      select: 'name code isActive',
    },
  });

  if (!subject) {
    const error = new Error('Subject not found.');
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  return subject;
}

/**
 * Service: Update subject information (Admin).
 * Supports updating name (verifies uniqueness within the class), code, icon, order, and isActive.
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateSubject(id, updates) {
  const subject = await SubjectModel.findById(id);
  if (!subject) {
    const error = new Error('Subject not found.');
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  // If changing name, check uniqueness within the same class
  if (updates.name) {
    const trimmedName = updates.name.trim();
    if (trimmedName.toLowerCase() !== subject.name.toLowerCase()) {
      const existing = await SubjectModel.findOne({
        classId: subject.classId,
        name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
        _id: { $ne: id },
      });
      if (existing) {
        const error = new Error(
          `Subject "${trimmedName}" already exists in this class.`,
        );
        error.statusCode = 409;
        error.code = 'SUBJECT_NAME_EXISTS';
        throw error;
      }
    }
    subject.name = trimmedName;
  }

  if (updates.code) {
    subject.code = updates.code.trim().toUpperCase();
  }

  if (updates.icon !== undefined) {
    subject.icon = updates.icon.trim() || 'menu_book';
  }

  if (updates.order !== undefined) {
    subject.order = updates.order;
  }

  if (updates.isActive !== undefined) {
    subject.isActive = updates.isActive;
  }

  await subject.save();
  return await subject.populate({
    path: 'classId',
    select: 'displayName gradeNumber order isActive boardId',
    populate: {
      path: 'boardId',
      select: 'name code isActive',
    },
  });
}

/**
 * Service: Toggle subject active status (Admin).
 * @param {string} id
 * @param {boolean} isActive
 * @returns {Promise<Object>}
 */
export async function updateSubjectStatus(id, isActive) {
  const subject = await SubjectModel.findById(id);
  if (!subject) {
    const error = new Error('Subject not found.');
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  subject.isActive = isActive;
  await subject.save();
  return await subject.populate({
    path: 'classId',
    select: 'displayName gradeNumber order isActive boardId',
    populate: {
      path: 'boardId',
      select: 'name code isActive',
    },
  });
}

/**
 * Service: Delete subject safely (Admin).
 * Blocks deletion if the subject contains dependent chapters.
 * @param {string} id
 * @returns {Promise<{ message: string, subject: Object }>}
 */
export async function deleteSubject(id) {
  const subject = await SubjectModel.findById(id);
  if (!subject) {
    const error = new Error('Subject not found.');
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  // Check parent-child referential integrity against dependent chapters
  const chapterCount = await ChapterModel.countDocuments({ subjectId: id });
  if (chapterCount > 0) {
    const error = new Error(
      `Cannot delete subject "${subject.name}". It contains ${chapterCount} active chapter(s). Please remove or reassign chapters first, or deactivate the subject instead.`,
    );
    error.statusCode = 400;
    error.code = 'SUBJECT_HAS_DEPENDENT_CHAPTERS';
    throw error;
  }

  await SubjectModel.findByIdAndDelete(id);

  return {
    message: `Subject "${subject.name}" deleted successfully.`,
    subject,
  };
}

/**
 * Service: List active subjects under an active class belonging to an active board (Teacher).
 * @param {string} classId
 * @returns {Promise<Array>}
 */
export async function getTeacherSubjectsByClass(classId) {
  // Verify class exists and is active, and its board is active
  const classGrade = await ClassGradeModel.findOne({
    _id: classId,
    isActive: true,
  }).populate('boardId');

  if (!classGrade || !classGrade.boardId?.isActive) {
    const error = new Error('Active class or education board not found.');
    error.statusCode = 404;
    error.code = 'CLASS_NOT_FOUND';
    throw error;
  }

  return await SubjectModel.find({
    classId,
    isActive: true,
  }).sort({ order: 1, name: 1 });
}

/**
 * Service: Get single active subject details by ID (Teacher).
 * Ensures subject, parent class, and grandparent board are all active.
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getTeacherSubjectById(id) {
  const subject = await SubjectModel.findOne({
    _id: id,
    isActive: true,
  }).populate({
    path: 'classId',
    select: 'displayName gradeNumber order isActive boardId',
    populate: {
      path: 'boardId',
      select: 'name code isActive',
    },
  });

  if (
    !subject ||
    !subject.classId?.isActive ||
    !subject.classId?.boardId?.isActive
  ) {
    const error = new Error('Subject not found or inactive.');
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  return subject;
}
