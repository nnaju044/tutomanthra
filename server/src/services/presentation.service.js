import mongoose from 'mongoose';
import { SessionModel } from '../models/index.js';
import {
  createPresentationSignedUploadUrl,
  createPresentationSignedViewUrl,
  deletePresentationObject,
  generatePresentationObjectKey,
  getMaxPresentationFileSizeBytes,
  validatePresentationFile,
} from './presentation-storage.service.js';

function assertValidObjectId(id, label = 'Session ID') {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    const err = new Error(`Invalid ${label}.`);
    err.statusCode = 400;
    err.code = 'INVALID_ID';
    throw err;
  }
}

export async function initiatePresentationUpload(
  sessionId,
  { fileName, mimeType, fileSize },
) {
  assertValidObjectId(sessionId);

  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const err = new Error('Session not found.');
    err.statusCode = 404;
    err.code = 'SESSION_NOT_FOUND';
    throw err;
  }

  validatePresentationFile({ fileName, mimeType, fileSize });

  const storagePath = generatePresentationObjectKey(sessionId, fileName);
  const uploadUrl = await createPresentationSignedUploadUrl(storagePath);

  return {
    uploadUrl,
    storagePath,
    maxFileSizeBytes: getMaxPresentationFileSizeBytes(),
  };
}

export async function completePresentationUpload(
  sessionId,
  userId,
  { originalFilename, storagePath, mimeType, fileSize },
) {
  assertValidObjectId(sessionId);

  if (
    !storagePath ||
    typeof storagePath !== 'string' ||
    !storagePath.startsWith(`presentations/${sessionId}/`) ||
    storagePath.includes('..')
  ) {
    const err = new Error(
      'Invalid presentation storage path for this session.',
    );
    err.statusCode = 400;
    err.code = 'INVALID_STORAGE_PATH';
    throw err;
  }

  validatePresentationFile({
    fileName: originalFilename,
    mimeType,
    fileSize,
  });

  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const err = new Error('Session not found.');
    err.statusCode = 404;
    err.code = 'SESSION_NOT_FOUND';
    throw err;
  }

  const oldStoragePath = session.presentation?.storagePath || null;

  session.presentation = {
    originalFilename: String(originalFilename).trim(),
    storagePath,
    mimeType,
    fileSize,
    uploadedAt: new Date(),
    uploadedBy: userId || undefined,
  };

  try {
    await session.save();
  } catch (saveErr) {
    // Prevent orphaned file if metadata save fails
    await deletePresentationObject(storagePath).catch(() => {});
    throw saveErr;
  }

  // Only delete old file after new metadata is safely persisted
  if (oldStoragePath && oldStoragePath !== storagePath) {
    await deletePresentationObject(oldStoragePath).catch(() => {});
  }

  return session.presentation;
}

export async function getPresentationMetadata(
  sessionId,
  { teacherOnly = false } = {},
) {
  assertValidObjectId(sessionId);

  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const err = new Error('Session not found.');
    err.statusCode = 404;
    err.code = 'SESSION_NOT_FOUND';
    throw err;
  }

  if (teacherOnly && session.status !== 'published') {
    const err = new Error('Session is not published.');
    err.statusCode = 403;
    err.code = 'SESSION_NOT_PUBLISHED';
    throw err;
  }

  return session.presentation?.storagePath ? session.presentation : null;
}

export async function getPresentationSignedUrl(
  sessionId,
  { teacherOnly = false } = {},
) {
  const presentation = await getPresentationMetadata(sessionId, {
    teacherOnly,
  });
  if (!presentation) {
    const err = new Error('No presentation uploaded for this session.');
    err.statusCode = 404;
    err.code = 'PRESENTATION_NOT_FOUND';
    throw err;
  }

  const signedUrl = await createPresentationSignedViewUrl(
    presentation.storagePath,
    300,
  );

  return {
    signedUrl,
    presentation,
  };
}

export async function deletePresentation(sessionId) {
  assertValidObjectId(sessionId);

  const session = await SessionModel.findById(sessionId);
  if (!session) {
    const err = new Error('Session not found.');
    err.statusCode = 404;
    err.code = 'SESSION_NOT_FOUND';
    throw err;
  }

  const storagePath = session.presentation?.storagePath;
  session.presentation = undefined;
  await session.save();

  if (storagePath) {
    await deletePresentationObject(storagePath).catch(() => {});
  }

  return { deleted: true };
}
