import mongoose from 'mongoose';
import { SessionModel } from '../models/index.js';
import { TeacherWorkspaceModel } from '../models/teacher-workspace.model.js';

export async function getTeacherWorkspace(req, res) {
  try {
    const { id: sessionId } = req.params;
    const teacherId = req.user?.userId || req.user?.id;

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid session ID.' },
      });
    }

    const session = await SessionModel.findById(sessionId);
    if (!session || session.status !== 'published') {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: 'Published session not found.',
        },
      });
    }

    const workspace = await TeacherWorkspaceModel.findOne({
      teacherId,
      sessionId,
    }).lean();

    return res.status(200).json({
      success: true,
      data: {
        whiteboardScene: workspace?.whiteboardScene || null,
        slideAnnotations: workspace?.slideAnnotations || {},
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'WORKSPACE_FETCH_ERROR',
        message: err.message || 'Failed to load teacher workspace.',
      },
    });
  }
}

export async function saveTeacherWorkspace(req, res) {
  try {
    const { id: sessionId } = req.params;
    const teacherId = req.user?.userId || req.user?.id;

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid session ID.' },
      });
    }

    const session = await SessionModel.findById(sessionId);
    if (!session || session.status !== 'published') {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: 'Published session not found.',
        },
      });
    }

    const update = {};
    if (req.body.whiteboardScene !== undefined) {
      update.whiteboardScene = req.body.whiteboardScene;
    }
    if (req.body.slideAnnotations !== undefined) {
      update.slideAnnotations = req.body.slideAnnotations;
    }

    const workspace = await TeacherWorkspaceModel.findOneAndUpdate(
      { teacherId, sessionId },
      { $set: update },
      { upsert: true, new: true },
    ).lean();

    return res.status(200).json({
      success: true,
      data: {
        whiteboardScene: workspace.whiteboardScene || null,
        slideAnnotations: workspace.slideAnnotations || {},
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'WORKSPACE_SAVE_ERROR',
        message: err.message || 'Failed to save teacher workspace.',
      },
    });
  }
}
