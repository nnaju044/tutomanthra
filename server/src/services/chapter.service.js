import { ChapterModel } from '../models/chapter.model.js';
import { SubjectModel } from '../models/subject.model.js';
import { ClassGradeModel } from '../models/class-grade.model.js';
import { SessionModel } from '../models/session.model.js';
import { TextbookModel } from '../models/textbook.model.js';

async function validateChapterTextbookAndPages(
  subjectId,
  textbookId,
  startPage,
  endPage,
) {
  if (textbookId) {
    const textbook = await TextbookModel.findById(textbookId);
    if (!textbook) {
      const error = new Error('Selected textbook not found.');
      error.statusCode = 404;
      error.code = 'TEXTBOOK_NOT_FOUND';
      throw error;
    }
    if (textbook.subjectId.toString() !== subjectId.toString()) {
      const error = new Error(
        'Selected textbook does not belong to this subject.',
      );
      error.statusCode = 400;
      error.code = 'TEXTBOOK_SUBJECT_MISMATCH';
      throw error;
    }
  }

  if (
    startPage !== undefined &&
    startPage !== null &&
    endPage !== undefined &&
    endPage !== null &&
    Number(startPage) > Number(endPage)
  ) {
    const error = new Error(
      'Textbook start page cannot be greater than end page.',
    );
    error.statusCode = 400;
    error.code = 'INVALID_PAGE_RANGE';
    throw error;
  }
}

/**
 * Service: Create a new Chapter under a subject (Admin only).
 * Validates that parent subject exists and is active.
 * Validates that grandparent class exists and is active.
 * Validates that great-grandparent board exists and is active.
 * Enforces chapterNumber uniqueness within the subject.
 * Enforces title validation and trimming.
 *
 * @param {Object} data
 * @param {string} data.subjectId
 * @param {number} data.chapterNumber
 * @param {string} data.title
 * @param {string} [data.description]
 * @param {number} [data.order]
 * @returns {Promise<Object>}
 */
export async function createChapter(data) {
  // 1. Verify parent subject exists and load full parent hierarchy (Subject -> ClassGrade -> Board)
  const subject = await SubjectModel.findById(data.subjectId).populate({
    path: 'classId',
    populate: {
      path: 'boardId',
    },
  });

  if (!subject) {
    const error = new Error('Parent subject not found.');
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  // 2. Prevent creating chapters under inactive subjects
  if (!subject.isActive) {
    const error = new Error(
      `Cannot add chapter to inactive subject "${subject.name}". Please activate the subject first.`,
    );
    error.statusCode = 400;
    error.code = 'SUBJECT_INACTIVE';
    throw error;
  }

  // 3. Prevent creating chapters under inactive classes
  const classGrade = subject.classId;
  if (!classGrade || !classGrade.isActive) {
    const error = new Error(
      `Cannot add chapter because parent class "${classGrade?.displayName || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'CLASS_INACTIVE';
    throw error;
  }

  // 4. Prevent creating chapters under inactive boards
  const board = classGrade.boardId;
  if (!board || !board.isActive) {
    const error = new Error(
      `Cannot add chapter because education board "${board?.name || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  // 5. Enforce unique chapterNumber within this subject
  const existingChapter = await ChapterModel.findOne({
    subjectId: data.subjectId,
    chapterNumber: data.chapterNumber,
  });

  if (existingChapter) {
    const error = new Error(
      `Chapter number ${data.chapterNumber} already exists in subject "${subject.name}".`,
    );
    error.statusCode = 409;
    error.code = 'CHAPTER_NUMBER_EXISTS';
    throw error;
  }

  // 6. Validate optional textbook & page range
  await validateChapterTextbookAndPages(
    data.subjectId,
    data.textbookId,
    data.startPage,
    data.endPage,
  );

  // 7. Create and save chapter
  const chapter = new ChapterModel({
    subjectId: data.subjectId,
    chapterNumber: data.chapterNumber,
    title: data.title.trim(),
    description: data.description?.trim(),
    textbookId: data.textbookId || null,
    startPage: data.startPage ?? undefined,
    endPage: data.endPage ?? undefined,
    order: data.order ?? 0,
    isActive: true,
  });

  return await chapter.save();
}

/**
 * Service: List chapters for admin with search, board/class/subject filtering, status filtering, and sorting.
 *
 * @param {Object} queryParams
 * @returns {Promise<Object>}
 */
export async function getAdminChapters(queryParams = {}) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(queryParams.limit, 10) || 20),
  );
  const skip = (page - 1) * limit;

  const filter = {};

  // Hierarchy filter cascade: boardId -> classId -> subjectId
  if (queryParams.subjectId) {
    filter.subjectId = queryParams.subjectId;
  } else if (queryParams.classId) {
    const subjects = await SubjectModel.find({
      classId: queryParams.classId,
    }).select('_id');
    const subjectIds = subjects.map((s) => s._id);
    filter.subjectId = { $in: subjectIds };
  } else if (queryParams.boardId) {
    const boardClasses = await ClassGradeModel.find({
      boardId: queryParams.boardId,
    }).select('_id');
    const classIds = boardClasses.map((c) => c._id);
    const subjects = await SubjectModel.find({
      classId: { $in: classIds },
    }).select('_id');
    const subjectIds = subjects.map((s) => s._id);
    filter.subjectId = { $in: subjectIds };
  }

  if (queryParams.status === 'active') {
    filter.isActive = true;
  } else if (queryParams.status === 'inactive') {
    filter.isActive = false;
  }

  if (queryParams.search) {
    const searchTrimmed = queryParams.search.trim();
    const searchRegex = new RegExp(searchTrimmed, 'i');
    const searchConditions = [{ title: searchRegex }];

    const numericSearch = Number(searchTrimmed);
    if (
      !isNaN(numericSearch) &&
      Number.isInteger(numericSearch) &&
      numericSearch > 0
    ) {
      searchConditions.push({ chapterNumber: numericSearch });
    }

    filter.$or = searchConditions;
  }

  // Sorting: support 'chapterNumber', 'order' (default), or 'title'
  const sort = {};
  if (queryParams.sortBy === 'chapterNumber') {
    sort.chapterNumber = queryParams.sortOrder === 'desc' ? -1 : 1;
  } else if (queryParams.sortBy === 'title') {
    sort.title = queryParams.sortOrder === 'desc' ? -1 : 1;
  } else {
    sort.order = queryParams.sortOrder === 'desc' ? -1 : 1;
    sort.chapterNumber = 1;
  }

  const [chapters, total] = await Promise.all([
    ChapterModel.find(filter)
      .populate({
        path: 'subjectId',
        select: 'name code icon order isActive classId',
        populate: {
          path: 'classId',
          select: 'displayName gradeNumber order isActive boardId',
          populate: {
            path: 'boardId',
            select: 'name code isActive',
          },
        },
      })
      .sort(sort)
      .skip(skip)
      .limit(limit),
    ChapterModel.countDocuments(filter),
  ]);

  return {
    chapters,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Service: Get single chapter details by ID (Admin).
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getAdminChapterById(id) {
  const chapter = await ChapterModel.findById(id).populate({
    path: 'subjectId',
    select: 'name code icon order isActive classId',
    populate: {
      path: 'classId',
      select: 'displayName gradeNumber order isActive boardId',
      populate: {
        path: 'boardId',
        select: 'name code isActive',
      },
    },
  });

  if (!chapter) {
    const error = new Error('Chapter not found.');
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  return chapter;
}

/**
 * Service: Update chapter information (Admin).
 * Supports updating chapterNumber (verifies uniqueness within the subject), title, description, order, and isActive.
 *
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateChapter(id, updates) {
  const chapter = await ChapterModel.findById(id);
  if (!chapter) {
    const error = new Error('Chapter not found.');
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  // If changing chapterNumber, check uniqueness within the same subject
  if (
    updates.chapterNumber !== undefined &&
    updates.chapterNumber !== chapter.chapterNumber
  ) {
    const existing = await ChapterModel.findOne({
      subjectId: chapter.subjectId,
      chapterNumber: updates.chapterNumber,
      _id: { $ne: id },
    });
    if (existing) {
      const error = new Error(
        `Chapter number ${updates.chapterNumber} already exists in this subject.`,
      );
      error.statusCode = 409;
      error.code = 'CHAPTER_NUMBER_EXISTS';
      throw error;
    }
    chapter.chapterNumber = updates.chapterNumber;
  }

  if (updates.title) {
    chapter.title = updates.title.trim();
  }

  if (updates.description !== undefined) {
    chapter.description = updates.description?.trim();
  }

  if (updates.order !== undefined) {
    chapter.order = updates.order;
  }

  if (updates.isActive !== undefined) {
    chapter.isActive = updates.isActive;
  }

  const nextTextbookId =
    updates.textbookId !== undefined ? updates.textbookId : chapter.textbookId;
  const nextStartPage =
    updates.startPage !== undefined ? updates.startPage : chapter.startPage;
  const nextEndPage =
    updates.endPage !== undefined ? updates.endPage : chapter.endPage;

  await validateChapterTextbookAndPages(
    chapter.subjectId,
    nextTextbookId,
    nextStartPage,
    nextEndPage,
  );

  if (updates.textbookId !== undefined) {
    chapter.textbookId = updates.textbookId || null;
  }
  if (updates.startPage !== undefined) {
    chapter.startPage = updates.startPage ?? undefined;
  }
  if (updates.endPage !== undefined) {
    chapter.endPage = updates.endPage ?? undefined;
  }

  await chapter.save();
  return await chapter.populate({
    path: 'subjectId',
    select: 'name code icon order isActive classId',
    populate: {
      path: 'classId',
      select: 'displayName gradeNumber order isActive boardId',
      populate: {
        path: 'boardId',
        select: 'name code isActive',
      },
    },
  });
}

/**
 * Service: Toggle chapter active status (Admin).
 * Deactivating a chapter preserves all dependent sessions.
 *
 * @param {string} id
 * @param {boolean} isActive
 * @returns {Promise<Object>}
 */
export async function updateChapterStatus(id, isActive) {
  const chapter = await ChapterModel.findById(id);
  if (!chapter) {
    const error = new Error('Chapter not found.');
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  chapter.isActive = isActive;
  await chapter.save();
  return await chapter.populate({
    path: 'subjectId',
    select: 'name code icon order isActive classId',
    populate: {
      path: 'classId',
      select: 'displayName gradeNumber order isActive boardId',
      populate: {
        path: 'boardId',
        select: 'name code isActive',
      },
    },
  });
}

/**
 * Service: Delete chapter safely (Admin).
 * Blocks deletion if the chapter contains dependent sessions.
 * Never cascade deletes.
 *
 * @param {string} id
 * @returns {Promise<{ message: string, chapter: Object }>}
 */
export async function deleteChapter(id) {
  const chapter = await ChapterModel.findById(id);
  if (!chapter) {
    const error = new Error('Chapter not found.');
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  // Check parent-child referential integrity against dependent sessions
  const sessionCount = await SessionModel.countDocuments({ chapterId: id });
  if (sessionCount > 0) {
    const error = new Error(
      `Cannot delete chapter "${chapter.title}". It contains ${sessionCount} dependent session(s). Please remove sessions first, or deactivate the chapter instead.`,
    );
    error.statusCode = 400;
    error.code = 'CHAPTER_HAS_DEPENDENT_SESSIONS';
    throw error;
  }

  await ChapterModel.findByIdAndDelete(id);

  return {
    message: `Chapter "${chapter.title}" deleted successfully.`,
    chapter,
  };
}

/**
 * Service: List active chapters under an active subject (Teacher).
 * Verifies that subject, parent class, and grandparent board are all active.
 *
 * @param {string} subjectId
 * @returns {Promise<Array>}
 */
export async function getTeacherChaptersBySubject(subjectId) {
  // Verify subject exists, is active, and its class and board are active
  const subject = await SubjectModel.findOne({
    _id: subjectId,
    isActive: true,
  }).populate({
    path: 'classId',
    populate: {
      path: 'boardId',
    },
  });

  if (
    !subject ||
    !subject.classId?.isActive ||
    !subject.classId?.boardId?.isActive
  ) {
    const error = new Error(
      'Active subject, class or education board not found.',
    );
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  return await ChapterModel.find({
    subjectId,
    isActive: true,
  }).sort({ chapterNumber: 1, order: 1 });
}

/**
 * Service: Get single active chapter details by ID (Teacher).
 * Ensures chapter, parent subject, class, and board are all active.
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getTeacherChapterById(id) {
  const chapter = await ChapterModel.findOne({
    _id: id,
    isActive: true,
  }).populate({
    path: 'subjectId',
    select: 'name code icon order isActive classId',
    populate: {
      path: 'classId',
      select: 'displayName gradeNumber order isActive boardId',
      populate: {
        path: 'boardId',
        select: 'name code isActive',
      },
    },
  });

  if (
    !chapter ||
    !chapter.subjectId?.isActive ||
    !chapter.subjectId?.classId?.isActive ||
    !chapter.subjectId?.classId?.boardId?.isActive
  ) {
    const error = new Error('Chapter not found or inactive.');
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  return chapter;
}
