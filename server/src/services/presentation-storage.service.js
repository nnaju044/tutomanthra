import crypto from 'crypto';
import path from 'path';
import { getSupabaseClient } from './supabase-storage.service.js';

const DEFAULT_MAX_PRESENTATION_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_PRESENTATION_EXTENSIONS = new Set([
  '.ppt',
  '.pptx',
  '.pdf',
]);

export const ALLOWED_PRESENTATION_MIME_TYPES = new Set([
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/pdf',
]);

export function getPresentationsBucketName() {
  return (
    process.env.SUPABASE_PRESENTATIONS_BUCKET?.trim() ||
    'tutomanthra-presentations'
  );
}

export function getMaxPresentationFileSizeBytes() {
  const configured = Number(process.env.MAX_PRESENTATION_FILE_SIZE_BYTES);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_MAX_PRESENTATION_SIZE_BYTES;
}

export function validatePresentationFile({ fileName, mimeType, fileSize }) {
  const ext = path.extname(String(fileName || '')).toLowerCase();
  if (!ALLOWED_PRESENTATION_EXTENSIONS.has(ext)) {
    const err = new Error(
      'Invalid presentation file type. Only .ppt, .pptx, and .pdf files are allowed.',
    );
    err.statusCode = 400;
    err.code = 'INVALID_FILE_TYPE';
    throw err;
  }

  if (mimeType && !ALLOWED_PRESENTATION_MIME_TYPES.has(mimeType)) {
    const err = new Error(
      'Invalid MIME type for presentation. Only PowerPoint (.ppt, .pptx) or PDF files are allowed.',
    );
    err.statusCode = 400;
    err.code = 'INVALID_MIME_TYPE';
    throw err;
  }

  const maxBytes = getMaxPresentationFileSizeBytes();
  if (typeof fileSize !== 'number' || fileSize <= 0 || fileSize > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    const err = new Error(
      `Presentation file size must be between 1 byte and ${maxMb} MB.`,
    );
    err.statusCode = 400;
    err.code = 'FILE_TOO_LARGE';
    throw err;
  }
}

export function generatePresentationObjectKey(
  sessionId,
  originalFilename = 'presentation.pptx',
) {
  const ext = path.extname(String(originalFilename)).toLowerCase() || '.pptx';
  const rawBase = path.basename(String(originalFilename), ext);
  const safeBase =
    rawBase.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'presentation';
  const uniqueSuffix = crypto.randomBytes(8).toString('hex');
  return `presentations/${sessionId}/${safeBase}_${uniqueSuffix}${ext}`;
}

export async function createPresentationSignedUploadUrl(key) {
  const supabase = getSupabaseClient();
  const bucket = getPresentationsBucketName();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(key);

  if (error || !data?.signedUrl) {
    console.error('[PresentationStorage] createSignedUploadUrl failed:', {
      bucket,
      message: error?.message,
      statusCode: error?.statusCode,
    });
    const isMissingBucket = /resource does not exist|bucket not found/i.test(
      error?.message || '',
    );
    const err = new Error(
      isMissingBucket
        ? `Storage bucket "${bucket}" does not exist in Supabase Storage. Please create the private bucket "${bucket}" in your Supabase Dashboard.`
        : error?.message ||
            'Failed to generate Supabase signed upload URL for presentation.',
    );
    err.statusCode = 502;
    err.code = isMissingBucket
      ? 'SUPABASE_BUCKET_NOT_FOUND'
      : 'SUPABASE_UPLOAD_URL_ERROR';
    throw err;
  }

  return data.signedUrl;
}

export async function createPresentationSignedViewUrl(key, expiresIn = 300) {
  const supabase = getSupabaseClient();
  const bucket = getPresentationsBucketName();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(key, expiresIn);

  if (error || !data?.signedUrl) {
    console.error('[PresentationStorage] createSignedUrl failed:', {
      bucket,
      message: error?.message,
      statusCode: error?.statusCode,
    });
    const err = new Error(
      error?.message ||
        'Failed to generate Supabase signed viewing URL for presentation.',
    );
    err.statusCode = 502;
    err.code = 'SUPABASE_SIGNED_URL_ERROR';
    throw err;
  }

  return data.signedUrl;
}

export async function deletePresentationObject(key) {
  if (!key) return;
  const supabase = getSupabaseClient();
  const { error } = await supabase.storage
    .from(getPresentationsBucketName())
    .remove([key]);

  if (error) {
    throw new Error(
      error.message || 'Failed to delete presentation object from storage.',
    );
  }
}
