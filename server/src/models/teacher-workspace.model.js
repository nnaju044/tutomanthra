import mongoose from 'mongoose';

const TeacherWorkspaceSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      index: true,
    },
    whiteboardScene: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    slideAnnotations: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true },
);

TeacherWorkspaceSchema.index({ teacherId: 1, sessionId: 1 }, { unique: true });

export const TeacherWorkspaceModel = mongoose.model(
  'TeacherWorkspace',
  TeacherWorkspaceSchema,
);
