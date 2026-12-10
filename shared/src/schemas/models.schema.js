import { z } from 'zod';
import {
  SESSION_DIFFICULTIES,
  SESSION_STATUSES,
  TRAJECTORY_PHASE_TYPES,
  SESSION_RESOURCE_TYPES,
  GAME_CATEGORIES,
  GAME_MODES,
  CLASSROOM_STATUSES,
  PARTICIPANT_STATUSES,
  TEXTBOOK_STATUSES,
} from '../constants/index.js';
import { userRoleSchema } from './roles.schema.js';

// Regex for standard 24-character hexadecimal MongoDB ObjectId
export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId format');

export const sessionDifficultySchema = z.enum(SESSION_DIFFICULTIES);
export const sessionStatusSchema = z.enum(SESSION_STATUSES);
export const trajectoryPhaseTypeSchema = z.enum(TRAJECTORY_PHASE_TYPES);
export const sessionResourceTypeSchema = z.enum(SESSION_RESOURCE_TYPES);
export const gameCategorySchema = z.enum(GAME_CATEGORIES);
export const gameModeSchema = z.enum(GAME_MODES);
export const classroomStatusSchema = z.enum(CLASSROOM_STATUSES);
export const participantStatusSchema = z.enum(PARTICIPANT_STATUSES);

// --- User Schemas ---
export const userSchema = z.object({
  id: objectIdSchema,
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  role: userRoleSchema,
  avatarUrl: z.string().url().optional(),
  isActive: z.boolean().default(true),
  createdBy: objectIdSchema.optional(),
  lastLoginAt: z.string().datetime().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const createTeacherSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
});

export const updateTeacherStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive status is required' }),
});

export const resetTeacherPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long'),
});

// --- Board Schemas ---
export const boardSchema = z.object({
  id: objectIdSchema,
  name: z.string().trim().min(2, 'Board name is required').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Board code is required')
    .max(20)
    .toUpperCase(),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().default(true),
  order: z.number().int().nonnegative().default(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createBoardSchema = z.object({
  name: z.string().trim().min(2, 'Board name is required').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Board code is required')
    .max(20)
    .toUpperCase(),
  description: z.string().trim().max(500).optional(),
  order: z.number().int().nonnegative().default(0),
});

export const updateBoardSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Board name is required')
      .max(100)
      .optional(),
    code: z
      .string()
      .trim()
      .min(2, 'Board code is required')
      .max(20)
      .toUpperCase()
      .optional(),
    description: z.string().trim().max(500).optional(),
    order: z.number().int().nonnegative().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const updateBoardStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean flag is required' }),
});

// --- ClassGrade Schemas ---
export const classGradeSchema = z.object({
  id: objectIdSchema,
  boardId: objectIdSchema,
  gradeNumber: z
    .number()
    .int()
    .positive('Grade number must be a positive integer'),
  displayName: z.string().trim().min(1, 'Display name is required').max(50),
  order: z.number().int().nonnegative().default(0),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createClassGradeSchema = z.object({
  boardId: objectIdSchema,
  gradeNumber: z
    .number()
    .int()
    .positive('Grade number must be a positive integer'),
  displayName: z.string().trim().min(1, 'Display name is required').max(50),
  order: z.number().int().nonnegative().default(0),
});

export const updateClassGradeSchema = z
  .object({
    gradeNumber: z
      .number()
      .int()
      .positive('Grade number must be a positive integer')
      .optional(),
    displayName: z
      .string()
      .trim()
      .min(1, 'Display name cannot be empty')
      .max(50)
      .optional(),
    order: z.number().int().nonnegative().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const updateClassGradeStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean flag is required' }),
});

// --- Subject Schemas ---
export const subjectSchema = z.object({
  id: objectIdSchema,
  classId: objectIdSchema,
  name: z.string().trim().min(2, 'Subject name is required').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Subject code is required')
    .max(20)
    .toUpperCase(),
  icon: z.string().trim().default('menu_book'),
  order: z.number().int().nonnegative().default(0),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createSubjectSchema = z.object({
  classId: objectIdSchema,
  name: z.string().trim().min(2, 'Subject name is required').max(100),
  code: z
    .string()
    .trim()
    .min(2, 'Subject code is required')
    .max(20)
    .toUpperCase(),
  icon: z.string().trim().default('menu_book'),
  order: z.number().int().nonnegative().default(0),
});

export const updateSubjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Subject name must be at least 2 characters')
      .max(100)
      .optional(),
    code: z
      .string()
      .trim()
      .min(2, 'Subject code must be at least 2 characters')
      .max(20)
      .toUpperCase()
      .optional(),
    icon: z.string().trim().optional(),
    order: z.number().int().nonnegative().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const updateSubjectStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean flag is required' }),
});

// --- Chapter Schemas ---
export const chapterSchema = z.object({
  id: objectIdSchema,
  subjectId: objectIdSchema,
  chapterNumber: z
    .number()
    .int()
    .positive('Chapter number must be a positive integer'),
  title: z.string().trim().min(2, 'Chapter title is required').max(200),
  description: z.string().trim().max(1000).optional(),
  order: z.number().int().nonnegative().default(0),
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createChapterSchema = z.object({
  subjectId: objectIdSchema,
  chapterNumber: z
    .number()
    .int()
    .positive('Chapter number must be a positive integer'),
  title: z.string().trim().min(2, 'Chapter title is required').max(200),
  description: z.string().trim().max(1000).optional(),
  textbookId: objectIdSchema.nullable().optional(),
  startPage: z.number().int().positive().nullable().optional(),
  endPage: z.number().int().positive().nullable().optional(),
  order: z.number().int().nonnegative().default(0),
});

export const updateChapterSchema = z
  .object({
    chapterNumber: z
      .number()
      .int()
      .positive('Chapter number must be a positive integer')
      .optional(),
    title: z
      .string()
      .trim()
      .min(2, 'Chapter title must be at least 2 characters')
      .max(200)
      .optional(),
    description: z.string().trim().max(1000).optional(),
    textbookId: objectIdSchema.nullable().optional(),
    startPage: z.number().int().positive().nullable().optional(),
    endPage: z.number().int().positive().nullable().optional(),
    order: z.number().int().nonnegative().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const updateChapterStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean flag is required' }),
});

// --- Trajectory Phase Schema ---
export const trajectoryPhaseSchema = z.object({
  phaseNumber: z
    .number()
    .int()
    .positive('Phase number must be a positive integer'),
  timeRange: z.string().trim().min(1, 'Time range is required').max(30),
  durationMinutes: z
    .number()
    .int()
    .positive('Duration minutes must be positive')
    .max(120),
  title: z.string().trim().min(2, 'Phase title is required').max(200),
  type: trajectoryPhaseTypeSchema,
  description: z.string().trim().min(2, 'Description is required').max(2000),
  teacherCue: z.string().trim().max(1000).optional(),
  stageTrigger: z.string().trim().max(500).optional(),
});

// --- Session Schemas ---
export const sessionSchema = z.object({
  id: objectIdSchema,
  chapterId: objectIdSchema,
  sessionNumber: z
    .number()
    .int()
    .positive('Session number must be a positive integer'),
  title: z.string().trim().min(2, 'Session title is required').max(200),
  durationMinutes: z
    .number()
    .int()
    .positive('Duration must be a positive integer')
    .max(240)
    .default(45),
  difficulty: sessionDifficultySchema.default('Medium'),
  boardTarget: z.string().trim().default('CBSE Core'),
  audience: z.string().trim().default('Live Interactive'),
  learningObjectives: z.array(z.string().trim()).default([]),
  lessonPlanContent: z.string().trim().max(50000).optional(),
  meetingUrl: z.string().trim().max(1000).optional(),
  status: sessionStatusSchema.default('draft'),
  order: z.number().int().nonnegative().default(0),
  trajectoryPhases: z.array(trajectoryPhaseSchema).default([]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createSessionSchema = z.object({
  chapterId: objectIdSchema,
  sessionNumber: z
    .number()
    .int()
    .positive('Session number must be a positive integer'),
  title: z.string().trim().min(2, 'Session title is required').max(200),
  durationMinutes: z
    .number()
    .int()
    .positive('Duration must be a positive integer')
    .max(240)
    .default(45),
  difficulty: sessionDifficultySchema.default('Medium'),
  boardTarget: z.string().trim().default('CBSE Core'),
  audience: z.string().trim().default('Live Interactive'),
  learningObjectives: z.array(z.string().trim()).default([]).optional(),
  lessonPlanContent: z.string().trim().max(50000).optional(),
  meetingUrl: z.string().trim().max(1000).optional(),
  status: sessionStatusSchema.default('draft'),
  order: z.number().int().nonnegative().default(0),
  trajectoryPhases: z.array(trajectoryPhaseSchema).default([]),
});

export const updateSessionSchema = z
  .object({
    sessionNumber: z
      .number()
      .int()
      .positive('Session number must be a positive integer')
      .optional(),
    title: z
      .string()
      .trim()
      .min(2, 'Session title must be at least 2 characters')
      .max(200)
      .optional(),
    durationMinutes: z
      .number()
      .int()
      .positive('Duration must be a positive integer')
      .max(240)
      .optional(),
    difficulty: sessionDifficultySchema.optional(),
    boardTarget: z.string().trim().optional(),
    audience: z.string().trim().optional(),
    learningObjectives: z.array(z.string().trim()).optional(),
    lessonPlanContent: z.string().trim().max(50000).optional(),
    meetingUrl: z.string().trim().max(1000).optional(),
    status: sessionStatusSchema.optional(),
    order: z.number().int().nonnegative().optional(),
    trajectoryPhases: z.array(trajectoryPhaseSchema).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const updateSessionStatusSchema = z.object({
  status: sessionStatusSchema,
});

// --- Session Resource Schemas ---
export const sessionResourceSchema = z.object({
  id: objectIdSchema,
  sessionId: objectIdSchema,
  resourceType: sessionResourceTypeSchema,
  title: z
    .string()
    .trim()
    .min(2, 'Resource title must be at least 2 characters')
    .max(200),
  description: z.string().trim().max(1000).optional(),
  url: z.string().trim().min(1, 'Resource URL or file path is required'),
  fileSizeBytes: z
    .number()
    .int()
    .nonnegative('File size must be a non-negative integer')
    .optional(),
  fileMimeType: z.string().trim().optional(),
  slideCount: z
    .number()
    .int()
    .positive('Slide count must be a positive integer')
    .optional(),
  content: z.string().trim().max(50000).optional(),
  isActiveDeck: z.boolean().default(false),
  order: z.number().int().nonnegative().default(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createSessionResourceSchema = z.object({
  resourceType: sessionResourceTypeSchema,
  title: z
    .string()
    .trim()
    .min(2, 'Resource title must be at least 2 characters')
    .max(200),
  description: z.string().trim().max(1000).optional(),
  url: z.string().trim().min(1, 'Resource URL or file reference is required'),
  fileSizeBytes: z
    .number()
    .int()
    .nonnegative('File size must be a non-negative integer')
    .optional(),
  fileMimeType: z.string().trim().optional(),
  slideCount: z
    .number()
    .int()
    .positive('Slide count must be a positive integer')
    .optional(),
  content: z.string().trim().max(50000).optional(),
  isActiveDeck: z.boolean().default(false),
  order: z.number().int().nonnegative().default(0),
});

export const updateSessionResourceSchema = z
  .object({
    resourceType: sessionResourceTypeSchema.optional(),
    title: z
      .string()
      .trim()
      .min(2, 'Resource title must be at least 2 characters')
      .max(200)
      .optional(),
    description: z.string().trim().max(1000).optional(),
    url: z
      .string()
      .trim()
      .min(1, 'Resource URL or file reference cannot be empty')
      .optional(),
    fileSizeBytes: z
      .number()
      .int()
      .nonnegative('File size must be a non-negative integer')
      .optional(),
    fileMimeType: z.string().trim().optional(),
    slideCount: z
      .number()
      .int()
      .positive('Slide count must be a positive integer')
      .optional(),
    content: z.string().trim().max(50000).optional(),
    isActiveDeck: z.boolean().optional(),
    order: z.number().int().nonnegative().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const updateSessionResourceStatusSchema = z.object({
  isActiveDeck: z.boolean({
    required_error: 'isActiveDeck boolean flag is required',
  }),
});

export const reorderSessionResourcesSchema = z.object({
  resourceIds: z
    .array(objectIdSchema)
    .min(1, 'resourceIds must contain at least one resource ID'),
});

// --- Game Schemas (Reusable Game Library with supportedModes array & subject validation) ---
const baseGameSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Game title must be at least 2 characters')
    .max(150),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(1000),
  category: gameCategorySchema,
  supportedModes: z
    .array(gameModeSchema)
    .min(1, 'Game must support at least one game mode')
    .refine(
      (modes) => new Set(modes).size === modes.length,
      'Duplicate game modes are not allowed in supportedModes',
    ),
  subjectId: objectIdSchema.optional(),
  defaultDurationMinutes: z
    .number()
    .int()
    .positive('Default duration must be positive')
    .max(120)
    .default(10),
  xpMultiplier: z
    .number()
    .positive('XP multiplier must be positive')
    .max(10)
    .default(1.0),
  config: z.record(z.string(), z.unknown()).default({}),
});

export const createGameSchema = baseGameSchema.refine(
  (data) => {
    if (data.category === 'subject') {
      return !!data.subjectId;
    }
    return true;
  },
  {
    message: 'Subject games require a valid subjectId',
    path: ['subjectId'],
  },
);

export const gameSchema = baseGameSchema.extend({
  id: objectIdSchema,
  isActive: z.boolean().default(true),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const updateGameSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Game title must be at least 2 characters')
      .max(150)
      .optional(),
    description: z
      .string()
      .trim()
      .min(5, 'Description must be at least 5 characters')
      .max(1000)
      .optional(),
    category: gameCategorySchema.optional(),
    supportedModes: z
      .array(gameModeSchema)
      .min(1, 'Game must support at least one game mode')
      .refine(
        (modes) => new Set(modes).size === modes.length,
        'Duplicate game modes are not allowed in supportedModes',
      )
      .optional(),
    subjectId: objectIdSchema.optional().nullable(),
    defaultDurationMinutes: z
      .number()
      .int()
      .positive('Default duration must be positive')
      .max(120)
      .optional(),
    xpMultiplier: z
      .number()
      .positive('XP multiplier must be positive')
      .max(10)
      .optional(),
    config: z.record(z.string(), z.unknown()).optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  )
  .refine(
    (data) => {
      if (data.category === 'subject') {
        return !!data.subjectId;
      }
      return true;
    },
    {
      message: 'Subject games require a valid subjectId',
      path: ['subjectId'],
    },
  );

export const updateGameStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive boolean flag is required' }),
});

// --- Session Game Assignment Schemas ---
export const sessionGameAssignmentSchema = z.object({
  id: objectIdSchema,
  sessionId: objectIdSchema,
  gameId: objectIdSchema,
  phaseNumber: z
    .number()
    .int()
    .positive('Phase number must be a positive integer')
    .optional()
    .nullable(),
  order: z
    .number()
    .int()
    .nonnegative('Order must be a non-negative integer')
    .default(0),
  overrideConfig: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const assignGameToSessionSchema = z.object({
  gameId: objectIdSchema,
  phaseNumber: z
    .number()
    .int()
    .positive('Phase number must be a positive integer')
    .optional()
    .nullable(),
  order: z
    .number()
    .int()
    .nonnegative('Order must be a non-negative integer')
    .default(0),
  overrideConfig: z.record(z.string(), z.unknown()).optional(),
});

export const updateSessionGameAssignmentSchema = z
  .object({
    phaseNumber: z
      .number()
      .int()
      .positive('Phase number must be a positive integer')
      .optional()
      .nullable(),
    order: z
      .number()
      .int()
      .nonnegative('Order must be a non-negative integer')
      .optional(),
    overrideConfig: z.record(z.string(), z.unknown()).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const reorderSessionGameAssignmentsSchema = z.object({
  assignmentIds: z
    .array(objectIdSchema)
    .min(1, 'assignmentIds must contain at least one assignment ID'),
});

// --- Classroom Schemas ---
export const createClassroomSchema = z.object({
  sessionId: objectIdSchema,
});

export const studentJoinClassroomSchema = z.object({
  joinToken: z
    .string()
    .trim()
    .min(16, 'Invalid or malformed join token')
    .max(128),
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(50, 'Display name cannot exceed 50 characters')
    .regex(
      /^[\p{L}\p{N}\s._'-]+$/u,
      'Display name contains invalid characters',
    ),
});

export const studentReconnectClassroomSchema = z.object({
  participantToken: z
    .string()
    .trim()
    .min(16, 'Invalid participant token')
    .max(128),
});

// --- Textbook Schemas ---
export const textbookStatusSchema = z.enum(TEXTBOOK_STATUSES);

export const initiateTextbookUploadSchema = z.object({
  subjectId: objectIdSchema,
  chapterId: objectIdSchema,
  fileName: z
    .string()
    .trim()
    .min(1, 'File name is required')
    .max(255)
    .refine((name) => name.toLowerCase().endsWith('.pdf'), {
      message: 'Only .pdf files are allowed',
    }),
  contentType: z
    .string()
    .trim()
    .refine((type) => type === 'application/pdf', {
      message: 'Content type must be application/pdf',
    }),
  fileSize: z.number().int().positive('File size must be a positive integer'),
});

export const completeTextbookUploadSchema = z.object({
  textbookId: objectIdSchema,
  subjectId: objectIdSchema,
  chapterId: objectIdSchema,
  r2ObjectKey: z.string().trim().min(10, 'Invalid object key'),
  originalFileName: z.string().trim().min(1).max(255),
  title: z.string().trim().min(2, 'Textbook title is required').max(200),
  publisher: z.string().trim().max(150).optional(),
  language: z.string().trim().max(60).optional(),
  academicYear: z.string().trim().max(40).optional(),
  description: z.string().trim().max(1000).optional(),
  status: textbookStatusSchema.default('draft'),
});

export const replaceTextbookCompleteSchema = z.object({
  r2ObjectKey: z.string().trim().min(10, 'Invalid object key'),
  originalFileName: z.string().trim().min(1).max(255),
});

export const updateTextbookSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Textbook title must be at least 2 characters')
      .max(200)
      .optional(),
    publisher: z.string().trim().max(150).optional(),
    language: z.string().trim().max(60).optional(),
    academicYear: z.string().trim().max(40).optional(),
    description: z.string().trim().max(1000).optional(),
    status: textbookStatusSchema.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided to update',
  );

export const updateTextbookStatusSchema = z.object({
  status: textbookStatusSchema,
});
