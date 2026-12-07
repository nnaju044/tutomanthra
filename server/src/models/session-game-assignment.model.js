import mongoose from 'mongoose';

const SessionGameAssignmentSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      index: true,
    },
    gameId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Game',
      required: true,
      index: true,
    },
    phaseNumber: {
      type: Number,
    },
    order: {
      type: Number,
      default: 0,
    },
    overrideConfig: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
  },
);

SessionGameAssignmentSchema.index(
  { sessionId: 1, gameId: 1 },
  { unique: true },
);

export const SessionGameAssignmentModel = mongoose.model(
  'SessionGameAssignment',
  SessionGameAssignmentSchema,
);
