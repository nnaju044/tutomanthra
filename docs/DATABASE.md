# Tutomanthra Database Architecture & Data Models (Phase 1)

## Overview & Principles

- Pure JavaScript (ES6+), Node.js, Express, and MongoDB with Mongoose.
- Strict referential hierarchy: `Board` → `ClassGrade` → `Subject` → `Chapter` → `Session`.
- Reusable `Game` collection for Subject and Icebreaker games, assigned to sessions through `SessionGameAssignment`.
- Role-Based Access Control (`admin`, `teacher`). No student accounts.
- Teachers are created by Admins and have read-only access to published sessions.
- Deleting parent entities with dependent children is prevented; archiving is preferred over cascade deletion.

---

## 1. User Model (`UserModel`)

Collection: `users`

```javascript
const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ['admin', 'teacher'],
      required: true,
      index: true,
    },
    avatarUrl: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    lastLoginAt: {
      type: Date,
    },
  },
  { timestamps: true },
);
```

---

## 2. Curriculum Hierarchy Models

### `BoardModel` (Collection: `boards`)

```javascript
const BoardSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);
```

### `ClassGradeModel` (Collection: `classgrades`)

```javascript
const ClassGradeSchema = new mongoose.Schema(
  {
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Board',
      required: true,
      index: true,
    },
    gradeNumber: { type: Number, required: true },
    displayName: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
ClassGradeSchema.index({ boardId: 1, gradeNumber: 1 }, { unique: true });
```

### `SubjectModel` (Collection: `subjects`)

```javascript
const SubjectSchema = new mongoose.Schema(
  {
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClassGrade',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    icon: { type: String, default: 'menu_book', trim: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
SubjectSchema.index({ classId: 1, name: 1 }, { unique: true });
```

### `ChapterModel` (Collection: `chapters`)

```javascript
const ChapterSchema = new mongoose.Schema(
  {
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    chapterNumber: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
ChapterSchema.index({ subjectId: 1, chapterNumber: 1 }, { unique: true });
```

### `SessionModel` (Collection: `sessions`)

```javascript
const TrajectoryPhaseSchema = new mongoose.Schema(
  {
    phaseNumber: { type: Number, required: true },
    timeRange: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['discussion', 'whiteboard', 'game', 'assessment'],
      required: true,
    },
    description: { type: String, required: true, trim: true },
    teacherCue: { type: String, trim: true },
    stageTrigger: { type: String, trim: true },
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
    sessionNumber: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, default: 45 },
    difficulty: {
      type: String,
      enum: ['Easy', 'Medium', 'Hard'],
      default: 'Medium',
    },
    boardTarget: { type: String, default: 'CBSE Core', trim: true },
    audience: { type: String, default: 'Live Interactive', trim: true },
    status: {
      type: String,
      enum: ['draft', 'in_review', 'published', 'archived'],
      default: 'draft',
      index: true,
    },
    order: { type: Number, default: 0 },
    trajectoryPhases: { type: [TrajectoryPhaseSchema], default: [] },
  },
  { timestamps: true },
);
SessionSchema.index({ chapterId: 1, sessionNumber: 1 }, { unique: true });
```

---

## 3. Session Resources Model

### `SessionResourceModel` (Collection: `sessionresources`)

```javascript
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
      enum: ['presentation', 'lesson_plan', 'external_link', 'attachment'],
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    url: { type: String, required: true, trim: true },
    fileSizeBytes: { type: Number },
    fileMimeType: { type: String, trim: true },
    slideCount: { type: Number },
    isActiveDeck: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true },
);
```

---

## 4. Reusable Game Library & Assignment Models

### `GameModel` (Collection: `games`)

```javascript
const GameSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['subject', 'icebreaker'],
      required: true,
      index: true,
    },
    gameMode: {
      type: String,
      enum: ['individual', 'teacher_vs_student', 'multiplayer'],
      required: true,
      index: true,
    },
    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      index: true,
    },
    defaultDurationMinutes: { type: Number, default: 10 },
    xpMultiplier: { type: Number, default: 1.0 },
    config: { type: mongoose.Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);
```

### `SessionGameAssignmentModel` (Collection: `sessiongameassignments`)

```javascript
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
    phaseNumber: { type: Number },
    order: { type: Number, default: 0 },
    overrideConfig: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true },
);
SessionGameAssignmentSchema.index(
  { sessionId: 1, gameId: 1 },
  { unique: true },
);
```
