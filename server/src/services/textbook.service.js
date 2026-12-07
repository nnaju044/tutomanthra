import mongoose from 'mongoose';
import { TextbookModel } from '../models/textbook.model.js';
import { SubjectModel } from '../models/subject.model.js';
import { ChapterModel } from '../models/chapter.model.js';
import {
  getMaxTextbookFileSizeBytes,
  generateTextbookObjectKey,
  createPresignedPutUrl,
  createPresignedGetUrl,
  headR2Object,
  verifyPdfSignature,
  deleteR2Object,
} from './r2.service.js';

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

async function verifyUploadedPdfInR2(r2ObjectKey) {
  const maxBytes = getMaxTextbookFileSizeBytes();
  let head;
  try {
    head = await headR2Object(r2ObjectKey);
  } catch {
    const error = new Error(
      'Uploaded PDF object was not found in Cloudflare R2. Upload may have failed or expired.',
    );
    error.statusCode = 400;
    error.code = 'R2_OBJECT_MISSING';
    throw error;
  }

  const actualSize = Number(head.ContentLength || 0);
  if (actualSize <= 0 || actualSize > maxBytes) {
    await deleteR2Object(r2ObjectKey);
    const error = new Error(
      `Uploaded file size (${actualSize} bytes) is invalid or exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
    );
    error.statusCode = 400;
    error.code = 'INVALID_FILE_SIZE';
    throw error;
  }

  if (head.ContentType && head.ContentType !== 'application/pdf') {
    await deleteR2Object(r2ObjectKey);
    const error = new Error(
      'Uploaded file content type must be application/pdf.',
    );
    error.statusCode = 400;
    error.code = 'INVALID_CONTENT_TYPE';
    throw error;
  }

  const isPdf = await verifyPdfSignature(r2ObjectKey);
  if (!isPdf) {
    await deleteR2Object(r2ObjectKey);
    const error = new Error(
      'Uploaded file failed PDF signature verification (%PDF- header missing).',
    );
    error.statusCode = 400;
    error.code = 'INVALID_PDF_SIGNATURE';
    throw error;
  }

  return actualSize;
}

export async function initiateTextbookUpload(data) {
  await validateActiveSubjectHierarchy(data.subjectId);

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

  const uploadUrl = await createPresignedPutUrl({
    key: r2ObjectKey,
    contentType: 'application/pdf',
    contentLength: data.fileSize,
    expiresIn: 300,
  });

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

  const { subject, classGrade, board } = await validateActiveSubjectHierarchy(
    data.subjectId,
  );

  const actualSize = await verifyUploadedPdfInR2(data.r2ObjectKey);

  try {
    const textbook = new TextbookModel({
      _id: data.textbookId,
      title: data.title.trim(),
      subjectId: subject._id,
      classId: classGrade._id,
      boardId: board._id,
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
    await deleteR2Object(data.r2ObjectKey);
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

  const uploadUrl = await createPresignedPutUrl({
    key: r2ObjectKey,
    contentType: 'application/pdf',
    contentLength: data.fileSize,
    expiresIn: 300,
  });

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

  const actualSize = await verifyUploadedPdfInR2(data.r2ObjectKey);
  const previousKey = textbook.r2ObjectKey;

  textbook.r2ObjectKey = data.r2ObjectKey;
  textbook.originalFileName = data.originalFileName.trim();
  textbook.fileSize = actualSize;
  textbook.mimeType = 'application/pdf';

  await textbook.save();

  // Delete previous R2 object only after MongoDB update succeeds
  if (previousKey && previousKey !== data.r2ObjectKey) {
    await deleteR2Object(previousKey);
  }

  return textbook;
}

export async function getAdminTextbooks(queryParams = {}) {
  const filter = {};
  if (queryParams.boardId) filter.boardId = queryParams.boardId;
  if (queryParams.classId) filter.classId = queryParams.classId;
  if (queryParams.subjectId) filter.subjectId = queryParams.subjectId;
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
  await deleteR2Object(textbook.r2ObjectKey);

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

  const url = await createPresignedGetUrl({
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
