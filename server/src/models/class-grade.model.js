import mongoose from 'mongoose';

const ClassGradeSchema = new mongoose.Schema(
  {
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Board',
      required: true,
      index: true,
    },
    gradeNumber: {
      type: Number,
      required: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

ClassGradeSchema.index({ boardId: 1, gradeNumber: 1 }, { unique: true });

export const ClassGradeModel = mongoose.model('ClassGrade', ClassGradeSchema);
