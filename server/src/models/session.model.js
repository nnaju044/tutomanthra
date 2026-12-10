import mongoose from 'mongoose';
import {
  SESSION_DIFFICULTIES,
  SESSION_STATUSES,
  TRAJECTORY_PHASE_TYPES,
} from '@tutomanthra/shared';

const TrajectoryPhaseSchema = new mongoose.Schema(
  {
    phaseNumber: {
      type: Number,
      required: true,
    },
    timeRange: {
      type: String,
      required: true,
      trim: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: TRAJECTORY_PHASE_TYPES,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    teacherCue: {
      type: String,
      trim: true,
    },
    stageTrigger: {
      type: String,
      trim: true,
    },
  },
  { _id: false },
);

const SessionSchema = new mongoose.Schema(
  {
    chapterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Chapter',
      required: true,
      index: true,
    },
    sessionNumber: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    durationMinutes: {
      type: Number,
      default: 45,
    },
    difficulty: {
      type: String,
      enum: SESSION_DIFFICULTIES,
      default: 'Medium',
    },
    boardTarget: {
      type: String,
      default: 'CBSE Core',
      trim: true,
    },
    audience: {
      type: String,
      default: 'Live Interactive',
      trim: true,
    },
    learningObjectives: {
      type: [String],
      default: [],
    },
    lessonPlanContent: {
      type: String,
      trim: true,
      default: '',
    },
    meetingUrl: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: SESSION_STATUSES,
      default: 'draft',
      index: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    trajectoryPhases: {
      type: [TrajectoryPhaseSchema],
      default: [],
    },
    presentation: {
      originalFilename: { type: String, trim: true },
      storagePath: { type: String, trim: true },
      mimeType: { type: String, trim: true },
      fileSize: { type: Number },
      uploadedAt: { type: Date },
      uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
  },
  {
    timestamps: true,
  },
);

SessionSchema.index({ chapterId: 1, sessionNumber: 1 }, { unique: true });

export const SessionModel = mongoose.model('Session', SessionSchema);
