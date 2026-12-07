import mongoose from 'mongoose';
import { PARTICIPANT_STATUSES } from '@tutomanthra/shared';

const ClassroomParticipantSchema = new mongoose.Schema(
  {
    classroomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Classroom',
      required: true,
      index: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    participantTokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    status: {
      type: String,
      enum: PARTICIPANT_STATUSES,
      default: 'connected',
      index: true,
    },
    socketId: {
      type: String,
      index: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

export const ClassroomParticipantModel = mongoose.model(
  'ClassroomParticipant',
  ClassroomParticipantSchema,
);
