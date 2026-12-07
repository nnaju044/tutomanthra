import { UserModel } from '../models/user.model.js';
import { hashPassword, sanitizeUser } from '../utils/auth.js';

/**
 * Controller: Create a new teacher account (Admin only).
 */
export async function createTeacher(req, res) {
  try {
    const { email, password, name } = req.body;

    const existingUser = await UserModel.findOne({
      email: email.toLowerCase(),
    });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'An account with this email address already exists.',
        },
      });
    }

    const passwordHash = await hashPassword(password);

    const teacher = new UserModel({
      email: email.toLowerCase(),
      passwordHash,
      name,
      role: 'teacher',
      isActive: true,
      tokenVersion: 0,
      createdBy: req.user._id,
    });

    await teacher.save();

    return res.status(201).json({
      success: true,
      data: {
        teacher: sanitizeUser(teacher),
      },
    });
  } catch (err) {
    console.error('Create teacher error:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An error occurred while creating the teacher account.',
      },
    });
  }
}

/**
 * Controller: List all teacher accounts (Admin only).
 */
export async function getTeachers(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 20),
    );
    const skip = (page - 1) * limit;

    const filter = { role: 'teacher' };
    if (req.query.status === 'active') {
      filter.isActive = true;
    } else if (req.query.status === 'inactive') {
      filter.isActive = false;
    }

    if (req.query.search) {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: searchRegex }, { email: searchRegex }];
    }

    const [teachers, total] = await Promise.all([
      UserModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'name email'),
      UserModel.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        teachers: teachers.map(sanitizeUser),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (err) {
    console.error('Get teachers error:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An error occurred while fetching teacher accounts.',
      },
    });
  }
}

/**
 * Controller: Update teacher active status (Admin only).
 * If deactivating, increments tokenVersion to revoke all active sessions.
 */
export async function updateTeacherStatus(req, res) {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const teacher = await UserModel.findOne({ _id: id, role: 'teacher' });
    if (!teacher) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'TEACHER_NOT_FOUND',
          message: 'Teacher account not found.',
        },
      });
    }

    teacher.isActive = isActive;
    if (!isActive) {
      // Invalidate existing sessions immediately
      teacher.tokenVersion = (teacher.tokenVersion || 0) + 1;
    }
    await teacher.save();

    return res.status(200).json({
      success: true,
      data: {
        teacher: sanitizeUser(teacher),
        message: `Teacher account ${isActive ? 'activated' : 'deactivated'} successfully.`,
      },
    });
  } catch (err) {
    console.error('Update teacher status error:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An error occurred while updating the teacher status.',
      },
    });
  }
}

/**
 * Controller: Reset teacher password (Admin only).
 * Increments tokenVersion to revoke all existing sessions immediately.
 */
export async function resetTeacherPassword(req, res) {
  try {
    const { id } = req.params;
    const { password } = req.body;

    const teacher = await UserModel.findOne({ _id: id, role: 'teacher' });
    if (!teacher) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'TEACHER_NOT_FOUND',
          message: 'Teacher account not found.',
        },
      });
    }

    teacher.passwordHash = await hashPassword(password);
    // Invalidate existing sessions immediately
    teacher.tokenVersion = (teacher.tokenVersion || 0) + 1;
    await teacher.save();

    return res.status(200).json({
      success: true,
      data: {
        message: 'Teacher password has been reset successfully.',
      },
    });
  } catch (err) {
    console.error('Reset teacher password error:', err);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An error occurred while resetting the teacher password.',
      },
    });
  }
}
