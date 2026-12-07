import mongoose from 'mongoose';

const ChapterSchema = new mongoose.Schema(
  {
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    chapterNumber: {
      type: Number,
      required: true,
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
    textbookId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Textbook',
      default: null,
      index: true,
    },
    startPage: {
      type: Number,
      min: 1,
    },
    endPage: {
      type: Number,
      min: 1,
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

ChapterSchema.index({ subjectId: 1, chapterNumber: 1 }, { unique: true });

export const ChapterModel = mongoose.model('Chapter', ChapterSchema);
