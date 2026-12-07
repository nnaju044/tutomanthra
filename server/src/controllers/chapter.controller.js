import * as chapterService from '../services/chapter.service.js';

/**
 * Controller: Create chapter (Admin).
 */
export async function createChapter(req, res) {
  try {
    const chapter = await chapterService.createChapter(req.body);
    return res.status(201).json({
      success: true,
      data: { chapter },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_CREATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List chapters with filtering, search, and pagination (Admin).
 */
export async function getAdminChapters(req, res) {
  try {
    const result = await chapterService.getAdminChapters(req.query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get chapter by ID (Admin).
 */
export async function getAdminChapterById(req, res) {
  try {
    const chapter = await chapterService.getAdminChapterById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { chapter },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_NOT_FOUND',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update chapter information (Admin).
 */
export async function updateChapter(req, res) {
  try {
    const chapter = await chapterService.updateChapter(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { chapter },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_UPDATE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Toggle chapter active status (Admin).
 */
export async function updateChapterStatus(req, res) {
  try {
    const chapter = await chapterService.updateChapterStatus(
      req.params.id,
      req.body.isActive,
    );
    return res.status(200).json({
      success: true,
      data: { chapter },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_STATUS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Delete chapter (Admin).
 */
export async function deleteChapter(req, res) {
  try {
    const result = await chapterService.deleteChapter(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_DELETE_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get active chapters under a subject (Teacher / Read-only).
 */
export async function getTeacherChaptersBySubject(req, res) {
  try {
    const chapters = await chapterService.getTeacherChaptersBySubject(
      req.params.subjectId,
    );
    return res.status(200).json({
      success: true,
      data: { chapters },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_FETCH_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single active chapter details by ID (Teacher / Read-only).
 */
export async function getTeacherChapterById(req, res) {
  try {
    const chapter = await chapterService.getTeacherChapterById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { chapter },
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      error: {
        code: err.code || 'CHAPTER_NOT_FOUND',
        message: err.message,
      },
    });
  }
}
