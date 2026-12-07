import * as classGradeService from '../services/class-grade.service.js';

/**
 * Controller: Create Class (Admin).
 */
export async function createClassGrade(req, res) {
  try {
    const classGrade = await classGradeService.createClassGrade(req.body);
    return res.status(201).json({
      success: true,
      data: { class: classGrade },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'CREATE_CLASS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List all classes (Admin).
 */
export async function getAdminClassGrades(req, res) {
  try {
    const result = await classGradeService.getAdminClassGrades(req.query);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'GET_CLASSES_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single class details by ID (Admin).
 */
export async function getAdminClassGradeById(req, res) {
  try {
    const classGrade = await classGradeService.getAdminClassGradeById(
      req.params.id,
    );
    return res.status(200).json({
      success: true,
      data: { class: classGrade },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_CLASS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Update class details (Admin).
 */
export async function updateClassGrade(req, res) {
  try {
    const classGrade = await classGradeService.updateClassGrade(
      req.params.id,
      req.body,
    );
    return res.status(200).json({
      success: true,
      data: { class: classGrade },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'UPDATE_CLASS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Activate/deactivate class (Admin).
 */
export async function updateClassGradeStatus(req, res) {
  try {
    const classGrade = await classGradeService.updateClassGradeStatus(
      req.params.id,
      req.body.isActive,
    );
    return res.status(200).json({
      success: true,
      data: {
        class: classGrade,
        message: `Class "${classGrade.displayName}" is now ${classGrade.isActive ? 'active' : 'inactive'}.`,
      },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'UPDATE_CLASS_STATUS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Delete class safely (Admin).
 */
export async function deleteClassGrade(req, res) {
  try {
    const result = await classGradeService.deleteClassGrade(req.params.id);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'DELETE_CLASS_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: List active classes under an active board (Teacher).
 */
export async function getTeacherClassesByBoard(req, res) {
  try {
    const classes = await classGradeService.getTeacherClassesByBoard(
      req.params.boardId,
    );
    return res.status(200).json({
      success: true,
      data: { classes },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_CLASSES_BY_BOARD_ERROR',
        message: err.message,
      },
    });
  }
}

/**
 * Controller: Get single active class details by ID (Teacher).
 */
export async function getTeacherClassGradeById(req, res) {
  try {
    const classGrade = await classGradeService.getTeacherClassGradeById(
      req.params.id,
    );
    return res.status(200).json({
      success: true,
      data: { class: classGrade },
    });
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      error: {
        code: err.code || 'GET_CLASS_ERROR',
        message: err.message,
      },
    });
  }
}
