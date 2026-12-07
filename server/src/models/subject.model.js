import mongoose from 'mongoose';

const SubjectSchema = new mongoose.Schema(
  {
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassGrade',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    icon: {
      type: String,
      default: 'menu_book',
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

SubjectSchema.index({ classId: 1, name: 1 }, { unique: true });

export const SubjectModel = mongoose.model('Subject', SubjectSchema);
