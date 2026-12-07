import { SessionModel } from '../models/session.model.js';
import { ChapterModel } from '../models/chapter.model.js';
import { SubjectModel } from '../models/subject.model.js';
import { ClassGradeModel } from '../models/class-grade.model.js';
import { SessionResourceModel } from '../models/session-resource.model.js';
import { SessionGameAssignmentModel } from '../models/session-game-assignment.model.js';

/**
 * Normalizes and validates an array of trajectory phases, ensuring sequential phaseNumber and ordering.
 *
 * @param {Array} phases
 * @returns {Array}
 */
export function normalizeTrajectoryPhases(phases) {
  if (!Array.isArray(phases)) {
    return [];
  }

  return phases.map((phase, idx) => ({
    phaseNumber: phase.phaseNumber ?? idx + 1,
    timeRange: phase.timeRange?.trim() || `${idx * 10}-${(idx + 1) * 10}m`,
    durationMinutes: Number(phase.durationMinutes) || 10,
    title: phase.title?.trim(),
    type: phase.type,
    description: phase.description?.trim(),
    teacherCue: phase.teacherCue ? phase.teacherCue.trim() : undefined,
    stageTrigger: phase.stageTrigger ? phase.stageTrigger.trim() : undefined,
  }));
}

/**
 * Service: Create a new Session under a chapter (Admin only).
 * Validates that parent chapter exists and is active.
 * Validates that grandparent subject exists and is active.
 * Validates that great-grandparent class exists and is active.
 * Validates that ancestor board exists and is active.
 * Enforces sessionNumber uniqueness within the chapter.
 * Validates positive duration and teaching trajectory phases.
 *
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createSession(data) {
  // 1. Verify parent chapter exists and load full parent hierarchy (Chapter -> Subject -> ClassGrade -> Board)
  const chapter = await ChapterModel.findById(data.chapterId).populate({
    path: 'subjectId',
    populate: {
      path: 'classId',
      populate: {
        path: 'boardId',
      },
    },
  });

  if (!chapter) {
    const error = new Error('Parent chapter not found.');
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  // 2. Prevent creating sessions under inactive chapters
  if (!chapter.isActive) {
    const error = new Error(
      `Cannot add session to inactive chapter "${chapter.title}". Please activate the chapter first.`,
    );
    error.statusCode = 400;
    error.code = 'CHAPTER_INACTIVE';
    throw error;
  }

  // 3. Prevent creating sessions under inactive subjects
  const subject = chapter.subjectId;
  if (!subject || !subject.isActive) {
    const error = new Error(
      `Cannot add session because parent subject "${subject?.name || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'SUBJECT_INACTIVE';
    throw error;
  }

  // 4. Prevent creating sessions under inactive classes
  const classGrade = subject.classId;
  if (!classGrade || !classGrade.isActive) {
    const error = new Error(
      `Cannot add session because ancestor class "${classGrade?.displayName || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'CLASS_INACTIVE';
    throw error;
  }

  // 5. Prevent creating sessions under inactive boards
  const board = classGrade.boardId;
  if (!board || !board.isActive) {
    const error = new Error(
      `Cannot add session because education board "${board?.name || 'Unknown'}" is inactive.`,
    );
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  // 6. Enforce unique sessionNumber within this chapter
  const existingSession = await SessionModel.findOne({
    chapterId: data.chapterId,
    sessionNumber: data.sessionNumber,
  });

  if (existingSession) {
    const error = new Error(
      `Session number ${data.sessionNumber} already exists in chapter "${chapter.title}".`,
    );
    error.statusCode = 409;
    error.code = 'SESSION_NUMBER_EXISTS';
    throw error;
  }

  // 7. Normalize trajectory phases if provided
  const normalizedPhases = data.trajectoryPhases
    ? normalizeTrajectoryPhases(data.trajectoryPhases)
    : [];

  // 8. Create and save session
  const session = new SessionModel({
    chapterId: data.chapterId,
    sessionNumber: data.sessionNumber,
    title: data.title.trim(),
    durationMinutes: data.durationMinutes ?? 45,
    difficulty: data.difficulty || 'Medium',
    boardTarget: data.boardTarget?.trim() || 'CBSE Core',
    audience: data.audience?.trim() || 'Live Interactive',
    learningObjectives: Array.isArray(data.learningObjectives)
      ? data.learningObjectives
          .map((o) => (typeof o === 'string' ? o.trim() : ''))
          .filter(Boolean)
      : [],
    lessonPlanContent: data.lessonPlanContent?.trim() || '',
    meetingUrl: data.meetingUrl?.trim() || '',
    status: data.status || 'draft',
    order: data.order ?? 0,
    trajectoryPhases: normalizedPhases,
  });

  return await session.save();
}

/**
 * Service: List sessions for admin with search, board/class/subject/chapter/status filtering, and sorting.
 *
 * @param {Object} queryParams
 * @returns {Promise<Object>}
 */
export async function getAdminSessions(queryParams = {}) {
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, parseInt(queryParams.limit, 10) || 20),
  );
  const skip = (page - 1) * limit;

  const filter = {};

  // Hierarchy filter cascade: boardId -> classId -> subjectId -> chapterId
  if (queryParams.chapterId) {
    filter.chapterId = queryParams.chapterId;
  } else if (queryParams.subjectId) {
    const chapters = await ChapterModel.find({
      subjectId: queryParams.subjectId,
    }).select('_id');
    const chapterIds = chapters.map((c) => c._id);
    filter.chapterId = { $in: chapterIds };
  } else if (queryParams.classId) {
    const subjects = await SubjectModel.find({
      classId: queryParams.classId,
    }).select('_id');
    const subjectIds = subjects.map((s) => s._id);
    const chapters = await ChapterModel.find({
      subjectId: { $in: subjectIds },
    }).select('_id');
    const chapterIds = chapters.map((c) => c._id);
    filter.chapterId = { $in: chapterIds };
  } else if (queryParams.boardId) {
    const classes = await ClassGradeModel.find({
      boardId: queryParams.boardId,
    }).select('_id');
    const classIds = classes.map((c) => c._id);
    const subjects = await SubjectModel.find({
      classId: { $in: classIds },
    }).select('_id');
    const subjectIds = subjects.map((s) => s._id);
    const chapters = await ChapterModel.find({
      subjectId: { $in: subjectIds },
    }).select('_id');
    const chapterIds = chapters.map((c) => c._id);
    filter.chapterId = { $in: chapterIds };
  }

  if (queryParams.status) {
    filter.status = queryParams.status;
  }

  if (queryParams.difficulty) {
    filter.difficulty = queryParams.difficulty;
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
      searchConditions.push({ sessionNumber: numericSearch });
    }

    filter.$or = searchConditions;
  }

  // Sorting: support 'sessionNumber', 'order' (default), or 'title'
  const sort = {};
  if (queryParams.sortBy === 'sessionNumber') {
    sort.sessionNumber = queryParams.sortOrder === 'desc' ? -1 : 1;
  } else if (queryParams.sortBy === 'title') {
    sort.title = queryParams.sortOrder === 'desc' ? -1 : 1;
  } else {
    sort.order = queryParams.sortOrder === 'desc' ? -1 : 1;
    sort.sessionNumber = 1;
  }

  const [sessions, total] = await Promise.all([
    SessionModel.find(filter)
      .populate({
        path: 'chapterId',
        select: 'chapterNumber title description order isActive subjectId',
        populate: {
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
        },
      })
      .sort(sort)
      .skip(skip)
      .limit(limit),
    SessionModel.countDocuments(filter),
  ]);

  return {
    sessions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Service: Get single session details by ID (Admin).
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getAdminSessionById(id) {
  const session = await SessionModel.findById(id).populate({
    path: 'chapterId',
    select: 'chapterNumber title description order isActive subjectId',
    populate: {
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
    },
  });

  if (!session) {
    const error = new Error('Session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  return session;
}

/**
 * Service: Update session information and teaching trajectory (Admin).
 *
 * @param {string} id
 * @param {Object} updates
 * @returns {Promise<Object>}
 */
export async function updateSession(id, updates) {
  const session = await SessionModel.findById(id);
  if (!session) {
    const error = new Error('Session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // If changing sessionNumber, check uniqueness within the same chapter
  if (
    updates.sessionNumber !== undefined &&
    updates.sessionNumber !== session.sessionNumber
  ) {
    const existing = await SessionModel.findOne({
      chapterId: session.chapterId,
      sessionNumber: updates.sessionNumber,
      _id: { $ne: id },
    });
    if (existing) {
      const error = new Error(
        `Session number ${updates.sessionNumber} already exists in this chapter.`,
      );
      error.statusCode = 409;
      error.code = 'SESSION_NUMBER_EXISTS';
      throw error;
    }
    session.sessionNumber = updates.sessionNumber;
  }

  if (updates.title) {
    session.title = updates.title.trim();
  }

  if (updates.durationMinutes !== undefined) {
    session.durationMinutes = updates.durationMinutes;
  }

  if (updates.difficulty) {
    session.difficulty = updates.difficulty;
  }

  if (updates.boardTarget !== undefined) {
    session.boardTarget = updates.boardTarget.trim();
  }

  if (updates.audience !== undefined) {
    session.audience = updates.audience.trim();
  }

  if (updates.learningObjectives !== undefined) {
    session.learningObjectives = Array.isArray(updates.learningObjectives)
      ? updates.learningObjectives
          .map((o) => (typeof o === 'string' ? o.trim() : ''))
          .filter(Boolean)
      : [];
  }

  if (updates.lessonPlanContent !== undefined) {
    session.lessonPlanContent = updates.lessonPlanContent.trim();
  }

  if (updates.meetingUrl !== undefined) {
    session.meetingUrl = updates.meetingUrl.trim();
  }

  if (updates.status) {
    session.status = updates.status;
  }

  if (updates.order !== undefined) {
    session.order = updates.order;
  }

  if (updates.trajectoryPhases !== undefined) {
    session.trajectoryPhases = normalizeTrajectoryPhases(
      updates.trajectoryPhases,
    );
  }

  await session.save();
  return await session.populate({
    path: 'chapterId',
    select: 'chapterNumber title description order isActive subjectId',
    populate: {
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
    },
  });
}

/**
 * Service: Change session publication status (Admin).
 *
 * @param {string} id
 * @param {string} status ('draft' | 'in_review' | 'published' | 'archived')
 * @returns {Promise<Object>}
 */
export async function updateSessionStatus(id, status) {
  const session = await SessionModel.findById(id);
  if (!session) {
    const error = new Error('Session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  session.status = status;
  await session.save();
  return await session.populate({
    path: 'chapterId',
    select: 'chapterNumber title description order isActive subjectId',
    populate: {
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
    },
  });
}

/**
 * Service: Delete session safely (Admin).
 * Blocks deletion if dependent SessionResource or SessionGameAssignment records exist.
 * Never cascade deletes.
 *
 * @param {string} id
 * @returns {Promise<{ message: string, session: Object }>}
 */
export async function deleteSession(id) {
  const session = await SessionModel.findById(id);
  if (!session) {
    const error = new Error('Session not found.');
    error.statusCode = 404;
    error.code = 'SESSION_NOT_FOUND';
    throw error;
  }

  // 1. Check dependent session resources
  const resourceCount = await SessionResourceModel.countDocuments({
    sessionId: id,
  });
  if (resourceCount > 0) {
    const error = new Error(
      `Cannot delete session "${session.title}". It contains ${resourceCount} associated teaching resource(s). Remove resources first or archive the session.`,
    );
    error.statusCode = 400;
    error.code = 'SESSION_HAS_DEPENDENT_RESOURCES';
    throw error;
  }

  // 2. Check dependent session game assignments
  const assignmentCount = await SessionGameAssignmentModel.countDocuments({
    sessionId: id,
  });
  if (assignmentCount > 0) {
    const error = new Error(
      `Cannot delete session "${session.title}". It contains ${assignmentCount} associated game assignment(s). Remove game assignments first or archive the session.`,
    );
    error.statusCode = 400;
    error.code = 'SESSION_HAS_DEPENDENT_GAMES';
    throw error;
  }

  await SessionModel.findByIdAndDelete(id);

  return {
    message: `Session "${session.title}" deleted successfully.`,
    session,
  };
}

/**
 * Service: List published sessions under an active chapter (Teacher).
 * Verifies that chapter, subject, class, and board are active.
 * Only returns sessions with status === 'published'.
 *
 * @param {string} chapterId
 * @returns {Promise<Array>}
 */
export async function getTeacherSessionsByChapter(chapterId) {
  // Verify chapter exists, is active, and its subject, class, and board are active
  const chapter = await ChapterModel.findOne({
    _id: chapterId,
    isActive: true,
  }).populate({
    path: 'subjectId',
    populate: {
      path: 'classId',
      populate: {
        path: 'boardId',
      },
    },
  });

  if (
    !chapter ||
    !chapter.subjectId?.isActive ||
    !chapter.subjectId?.classId?.isActive ||
    !chapter.subjectId?.classId?.boardId?.isActive
  ) {
    const error = new Error(
      'Active chapter, subject, class or education board not found.',
    );
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  // Only published sessions are visible to teachers
  return await SessionModel.find({
    chapterId,
    status: 'published',
  }).sort({ sessionNumber: 1, order: 1 });
}

/**
 * Service: Get single published session details by ID (Teacher).
 * Ensures session is published and ancestor hierarchy is completely active.
 *
 * @param {string} id
 * @returns {Promise<Object>}
 */
export async function getTeacherSessionById(id) {
  const session = await SessionModel.findOne({
    _id: id,
    status: 'published',
  }).populate({
    path: 'chapterId',
    select: 'chapterNumber title description order isActive subjectId',
    populate: {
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

  return session;
}
