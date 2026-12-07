import mongoose from 'mongoose';
import { CLASSROOM_STATUSES } from '@tutomanthra/shared';

const ClassroomSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      index: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    joinTokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    status: {
      type: String,
      enum: CLASSROOM_STATUSES,
      default: 'waiting',
      index: true,
    },
    startedAt: {
      type: Date,
    },
    pausedAt: {
      type: Date,
    },
    endedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

export const ClassroomModel = mongoose.model('Classroom', ClassroomSchema);
