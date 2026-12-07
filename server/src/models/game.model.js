import mongoose from 'mongoose';
import { GAME_CATEGORIES, GAME_MODES } from '@tutomanthra/shared';

const GameSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: GAME_CATEGORIES,
      required: true,
      index: true,
    },
    supportedModes: {
      type: [
        {
          type: String,
          enum: GAME_MODES,
        },
      ],
      required: true,
      validate: {
        validator: function (modes) {
          return Array.isArray(modes) && modes.length > 0;
        },
        message: 'A game must support at least one game mode.',
      },
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      index: true,
      required: function () {
        return this.category === 'subject';
      },
    },
    defaultDurationMinutes: {
      type: Number,
      default: 10,
    },
    xpMultiplier: {
      type: Number,
      default: 1.0,
    },
    config: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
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

export const GameModel = mongoose.model('Game', GameSchema);
