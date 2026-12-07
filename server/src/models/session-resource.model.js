import mongoose from 'mongoose';
import { SESSION_RESOURCE_TYPES } from '@tutomanthra/shared';

const SessionResourceSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      index: true,
    },
    resourceType: {
      type: String,
      enum: SESSION_RESOURCE_TYPES,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    fileSizeBytes: {
      type: Number,
    },
    fileMimeType: {
      type: String,
      trim: true,
    },
    slideCount: {
      type: Number,
    },
    content: {
      type: String,
      trim: true,
    },
    isActiveDeck: {
      type: Boolean,
      default: false,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

export const SessionResourceModel = mongoose.model(
  'SessionResource',
  SessionResourceSchema,
);
