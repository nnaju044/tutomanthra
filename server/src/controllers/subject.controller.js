import * as subjectService from '../services/subject.service.js';

/**
 * Controller: Create Subject (Admin).
 */
export async function createSubject(req, res) {
  try {
    const subject = await subjectService.createSubject(req.body);
    return res.status(201).json({
      success: true,
      data: { subject },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'CREATE_SUBJECT_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List all subjects (Admin).
 */
export async function getAdminSubjects(req, res) {
  try {
    const result = await subjectService.getAdminSubjects(req.query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'GET_SUBJECTS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single subject details by ID (Admin).
 */
export async function getAdminSubjectById(req, res) {
  try {
    const subject = await subjectService.getAdminSubjectById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { subject },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_SUBJECT_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update subject information (Admin).
 */
export async function updateSubject(req, res) {
  try {
    const subject = await subjectService.updateSubject(req.params.id, req.body);
    return res.status(200).json({
      success: true,
      data: { subject },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'UPDATE_SUBJECT_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Activate/deactivate subject (Admin).
 */
export async function updateSubjectStatus(req, res) {
  try {
    const subject = await subjectService.updateSubjectStatus(
      req.params.id,
      req.body.isActive,
    );
    return res.status(200).json({
      success: true,
      data: {
        subject,
        message: `Subject "${subject.name}" is now ${subject.isActive ? 'active' : 'inactive'}.`,
      },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'UPDATE_SUBJECT_STATUS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Delete subject safely (Admin).
 */
export async function deleteSubject(req, res) {
  try {
    const result = await subjectService.deleteSubject(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'DELETE_SUBJECT_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List active subjects under an active class (Teacher).
 */
export async function getTeacherSubjectsByClass(req, res) {
  try {
    const subjects = await subjectService.getTeacherSubjectsByClass(
      req.params.classId,
    );
    return res.status(200).json({
      success: true,
      data: { subjects },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_SUBJECTS_BY_CLASS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single active subject details by ID (Teacher).
 */
export async function getTeacherSubjectById(req, res) {
  try {
    const subject = await subjectService.getTeacherSubjectById(req.params.id);
    return res.status(200).json({
      success: true,
      data: { subject },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_SUBJECT_ERROR',
        message: err.message,
      },
    });
  }
}
