import mongoose from 'mongoose';
import { TextbookModel } from '../models/textbook.model.js';
import { SubjectModel } from '../models/subject.model.js';
import { ChapterModel } from '../models/chapter.model.js';
import {
  getMaxTextbookFileSizeBytes,
  generateTextbookObjectKey,
  createSignedUploadUrl,
  createSignedGetUrl,
  verifyUploadedPdfInStorage,
  deleteStorageObject,
} from './supabase-storage.service.js';

async function validateActiveSubjectHierarchy(subjectId) {
  const subject = await SubjectModel.findById(subjectId).populate({
    path: 'classId',
    populate: {
      path: 'boardId',
    },
  });

  if (!subject || !subject.isActive) {
    const error = new Error('Subject not found or inactive.');
    error.statusCode = 404;
    error.code = 'SUBJECT_NOT_FOUND';
    throw error;
  }

  const classGrade = subject.classId;
  if (!classGrade || !classGrade.isActive) {
    const error = new Error('Parent class is inactive or missing.');
    error.statusCode = 400;
    error.code = 'CLASS_INACTIVE';
    throw error;
  }

  const board = classGrade.boardId;
  if (!board || !board.isActive) {
    const error = new Error('Parent education board is inactive or missing.');
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  return { subject, classGrade, board };
}

async function validateActiveChapterHierarchy(chapterId, expectedSubjectId) {
  const chapter = await ChapterModel.findById(chapterId).populate({
    path: 'subjectId',
    populate: {
      path: 'classId',
      populate: {
        path: 'boardId',
      },
    },
  });

  if (!chapter || !chapter.isActive) {
    const error = new Error('Chapter not found or inactive.');
    error.statusCode = 404;
    error.code = 'CHAPTER_NOT_FOUND';
    throw error;
  }

  const subject = chapter.subjectId;
  if (!subject || !subject.isActive) {
    const error = new Error('Parent subject is inactive or missing.');
    error.statusCode = 400;
    error.code = 'SUBJECT_INACTIVE';
    throw error;
  }

  if (
    expectedSubjectId &&
    subject._id.toString() !== expectedSubjectId.toString()
  ) {
    const error = new Error(
      'Selected chapter does not belong to the selected subject.',
    );
    error.statusCode = 400;
    error.code = 'CHAPTER_SUBJECT_MISMATCH';
    throw error;
  }

  const classGrade = subject.classId;
  if (!classGrade || !classGrade.isActive) {
    const error = new Error('Parent class is inactive or missing.');
    error.statusCode = 400;
    error.code = 'CLASS_INACTIVE';
    throw error;
  }

  const board = classGrade.boardId;
  if (!board || !board.isActive) {
    const error = new Error('Parent education board is inactive or missing.');
    error.statusCode = 400;
    error.code = 'BOARD_INACTIVE';
    throw error;
  }

  return { chapter, subject, classGrade, board };
}

export async function initiateTextbookUpload(data) {
  if (data.chapterId) {
    await validateActiveChapterHierarchy(data.chapterId, data.subjectId);
  } else {
    await validateActiveSubjectHierarchy(data.subjectId);
  }

  const maxBytes = getMaxTextbookFileSizeBytes();
  if (data.fileSize > maxBytes) {
    const error = new Error(
      `File size exceeds maximum allowed limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
    error.statusCode = 400;
    error.code = 'FILE_TOO_LARGE';
    throw error;
  }

  const textbookId = new mongoose.Types.ObjectId().toString();
  const r2ObjectKey = generateTextbookObjectKey(
    data.subjectId,
    textbookId,
    data.fileName,
  );

  const uploadUrl = await createSignedUploadUrl(r2ObjectKey);

  return {
    textbookId,
    r2ObjectKey,
    uploadUrl,
    expiresInSeconds: 300,
    maxFileSizeBytes: maxBytes,
  };
}

export async function completeTextbookUpload(data, adminUserId) {
  const expectedPrefix = `textbooks/${data.subjectId}/${data.textbookId}/`;
  if (!data.r2ObjectKey.startsWith(expectedPrefix)) {
    const error = new Error('Invalid R2 object key for this textbook.');
    error.statusCode = 400;
    error.code = 'INVALID_OBJECT_KEY';
    throw error;
  }

  const { subject, classGrade, board } = data.chapterId
    ? await validateActiveChapterHierarchy(data.chapterId, data.subjectId)
    : await validateActiveSubjectHierarchy(data.subjectId);

  const actualSize = await verifyUploadedPdfInStorage(data.r2ObjectKey);

  try {
    const textbook = new TextbookModel({
      _id: data.textbookId,
      title: data.title.trim(),
      subjectId: subject._id,
      classId: classGrade._id,
      boardId: board._id,
      chapterId: data.chapterId || null,
      publisher: data.publisher?.trim() || '',
      language: data.language?.trim() || 'English',
      academicYear: data.academicYear?.trim() || '',
      description: data.description?.trim() || '',
      r2ObjectKey: data.r2ObjectKey,
      originalFileName: data.originalFileName.trim(),
      fileSize: actualSize,
      mimeType: 'application/pdf',
      status: data.status || 'draft',
      uploadedBy: adminUserId,
    });

    return await textbook.save();
  } catch (err) {
    await deleteStorageObject(data.r2ObjectKey);
    throw err;
  }
}

export async function initiateTextbookReplace(textbookId, data) {
  const textbook = await TextbookModel.findById(textbookId);
  if (!textbook) {
    const error = new Error('Textbook not found.');
    error.statusCode = 404;
    error.code = 'TEXTBOOK_NOT_FOUND';
    throw error;
  }

  const maxBytes = getMaxTextbookFileSizeBytes();
  if (data.fileSize > maxBytes) {
    const error = new Error(
      `File size exceeds maximum allowed limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
    );
    error.statusCode = 400;
    error.code = 'FILE_TOO_LARGE';
    throw error;
  }

  const r2ObjectKey = generateTextbookObjectKey(
    textbook.subjectId.toString(),
    textbook._id.toString(),
    data.fileName,
  );

  const uploadUrl = await createSignedUploadUrl(r2ObjectKey);

  return {
    textbookId: textbook._id.toString(),
    r2ObjectKey,
    uploadUrl,
    expiresInSeconds: 300,
    maxFileSizeBytes: maxBytes,
  };
}

export async function completeTextbookReplace(textbookId, data) {
  const textbook = await TextbookModel.findById(textbookId);
  if (!textbook) {
    const error = new Error('Textbook not found.');
    error.statusCode = 404;
    error.code = 'TEXTBOOK_NOT_FOUND';
    throw error;
  }

  const expectedPrefix = `textbooks/${textbook.subjectId.toString()}/${textbook._id.toString()}/`;
  if (!data.r2ObjectKey.startsWith(expectedPrefix)) {
    const error = new Error('Invalid R2 object key for this textbook.');
    error.statusCode = 400;
    error.code = 'INVALID_OBJECT_KEY';
    throw error;
  }

  const actualSize = await verifyUploadedPdfInStorage(data.r2ObjectKey);
  const previousKey = textbook.r2ObjectKey;

  textbook.r2ObjectKey = data.r2ObjectKey;
  textbook.originalFileName = data.originalFileName.trim();
  textbook.fileSize = actualSize;
  textbook.mimeType = 'application/pdf';

  await textbook.save();

  // Delete previous storage object only after MongoDB update succeeds
  if (previousKey && previousKey !== data.r2ObjectKey) {
    await deleteStorageObject(previousKey);
  }

  return textbook;
}

export async function getAdminTextbooks(queryParams = {}) {
  const filter = {};
  if (queryParams.boardId) filter.boardId = queryParams.boardId;
  if (queryParams.classId) filter.classId = queryParams.classId;
  if (queryParams.subjectId) filter.subjectId = queryParams.subjectId;
  if (queryParams.chapterId) filter.chapterId = queryParams.chapterId;
  if (queryParams.status && queryParams.status !== 'all') {
    filter.status = queryParams.status;
  }
  if (queryParams.search?.trim()) {
    filter.title = { $regex: queryParams.search.trim(), $options: 'i' };
  }

  const textbooks = await TextbookModel.find(filter)
    .populate('boardId', 'name code')
    .populate('classId', 'displayName gradeNumber')
    .populate('subjectId', 'name code')
    .populate('chapterId', 'chapterNumber title')
    .populate('uploadedBy', 'name email')
    .sort({ createdAt: -1 });

  return { textbooks, total: textbooks.length };
}

export async function updateTextbook(id, updates) {
  const textbook = await TextbookModel.findById(id);
  if (!textbook) {
    const error = new Error('Textbook not found.');
    error.statusCode = 404;
    error.code = 'TEXTBOOK_NOT_FOUND';
    throw error;
  }

  if (updates.title !== undefined) textbook.title = updates.title.trim();
  if (updates.publisher !== undefined)
    textbook.publisher = updates.publisher.trim();
  if (updates.language !== undefined)
    textbook.language = updates.language.trim();
  if (updates.academicYear !== undefined)
    textbook.academicYear = updates.academicYear.trim();
  if (updates.description !== undefined)
    textbook.description = updates.description.trim();
  if (updates.status !== undefined) textbook.status = updates.status;

  return await textbook.save();
}

export async function updateTextbookStatus(id, status) {
  const textbook = await TextbookModel.findById(id);
  if (!textbook) {
    const error = new Error('Textbook not found.');
    error.statusCode = 404;
    error.code = 'TEXTBOOK_NOT_FOUND';
    throw error;
  }

  textbook.status = status;
  return await textbook.save();
}

export async function deleteTextbook(id) {
  const textbook = await TextbookModel.findById(id);
  if (!textbook) {
    const error = new Error('Textbook not found.');
    error.statusCode = 404;
    error.code = 'TEXTBOOK_NOT_FOUND';
    throw error;
  }

  const chapterCount = await ChapterModel.countDocuments({ textbookId: id });
  if (chapterCount > 0) {
    const error = new Error(
      `Cannot delete textbook "${textbook.title}". It is referenced by ${chapterCount} chapter(s). Unlink or reassign those chapters first.`,
    );
    error.statusCode = 400;
    error.code = 'TEXTBOOK_HAS_CHAPTERS';
    throw error;
  }

  await TextbookModel.findByIdAndDelete(id);
  await deleteStorageObject(textbook.r2ObjectKey);

  return {
    message: `Textbook "${textbook.title}" deleted successfully.`,
    textbook,
  };
}

export async function getTeacherSubjectTextbooks(subjectId) {
  await validateActiveSubjectHierarchy(subjectId);

  const textbooks = await TextbookModel.find({
    subjectId,
    status: 'published',
  })
    .select('-r2ObjectKey -uploadedBy')
    .sort({ createdAt: -1 });

  return textbooks;
}

export async function getTeacherChapterTextbooks(chapterId) {
  const { chapter } = await validateActiveChapterHierarchy(chapterId);

  const orConditions = [{ chapterId }];
  if (chapter.textbookId) {
    orConditions.push({ _id: chapter.textbookId });
  }

  const textbooks = await TextbookModel.find({
    $or: orConditions,
    status: 'published',
  })
    .select('-r2ObjectKey -uploadedBy')
    .sort({ createdAt: -1 });

  return textbooks;
}

export async function getTextbookAccessUrl(
  id,
  { download = false, requirePublished = true } = {},
) {
  const textbook = await TextbookModel.findById(id);
  if (!textbook) {
    const error = new Error('Textbook not found.');
    error.statusCode = 404;
    error.code = 'TEXTBOOK_NOT_FOUND';
    throw error;
  }

  if (requirePublished) {
    if (textbook.status !== 'published') {
      const error = new Error('This textbook is not published.');
      error.statusCode = 403;
      error.code = 'TEXTBOOK_NOT_PUBLISHED';
      throw error;
    }
    await validateActiveSubjectHierarchy(textbook.subjectId);
  }

  const url = await createSignedGetUrl({
    key: textbook.r2ObjectKey,
    fileName: textbook.originalFileName,
    download,
    expiresIn: 300,
  });

  return {
    url,
    expiresInSeconds: 300,
    fileName: textbook.originalFileName,
  };
}
