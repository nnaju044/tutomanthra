import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const DEFAULT_MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export function getMaxTextbookFileSizeBytes() {
  const configured = Number(process.env.MAX_TEXTBOOK_FILE_SIZE_BYTES);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_MAX_FILE_SIZE_BYTES;
}

export function getStorageBucketName() {
  return process.env.SUPABASE_STORAGE_BUCKET || 'tutomanthra-textbooks';
}

let cachedSupabase = null;

export function getSupabaseClient() {
  if (cachedSupabase) {
    return cachedSupabase;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    const error = new Error(
      'Supabase Storage is not configured. Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.',
    );
    error.statusCode = 503;
    error.code = 'SUPABASE_NOT_CONFIGURED';
    throw error;
  }

  cachedSupabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedSupabase;
}

/**
 * Generates a safe, unique storage object key for a textbook PDF:
 * textbooks/{subjectId}/{textbookId}/{uniqueFileName}.pdf
 */
export function generateTextbookObjectKey(
  subjectId,
  textbookId,
  originalFileName = 'textbook.pdf',
) {
  const baseName =
    originalFileName
      .replace(/\.pdf$/i, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 60) || 'textbook';
  const uniqueSuffix = crypto.randomBytes(8).toString('hex');
  return `textbooks/${subjectId}/${textbookId}/${baseName}_${uniqueSuffix}.pdf`;
}

/**
 * Generates a short-lived signed PUT URL for direct browser-to-Supabase PDF upload.
 */
export async function createSignedUploadUrl(key) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(getStorageBucketName())
    .createSignedUploadUrl(key);

  if (error || !data?.signedUrl) {
    const err = new Error(
      error?.message || 'Failed to generate Supabase signed upload URL.',
    );
    err.statusCode = 502;
    err.code = 'SUPABASE_UPLOAD_URL_ERROR';
    throw err;
  }

  return data.signedUrl;
}

/**
 * Generates a short-lived signed GET URL for authorized teacher viewing or downloading.
 */
export async function createSignedGetUrl({
  key,
  fileName = 'textbook.pdf',
  download = false,
  expiresIn = 300,
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(getStorageBucketName())
    .createSignedUrl(key, expiresIn, {
      download: download ? fileName : false,
    });

  if (error || !data?.signedUrl) {
    const err = new Error(
      error?.message || 'Failed to generate Supabase signed download URL.',
    );
    err.statusCode = 502;
    err.code = 'SUPABASE_SIGNED_URL_ERROR';
    throw err;
  }

  return data.signedUrl;
}

/**
 * Verifies that an uploaded PDF exists in Supabase Storage, is within size limits,
 * and starts with the %PDF- magic header. Deletes invalid objects automatically.
 */
export async function verifyUploadedPdfInStorage(key) {
  const supabase = getSupabaseClient();
  const maxBytes = getMaxTextbookFileSizeBytes();

  const { data: blob, error } = await supabase.storage
    .from(getStorageBucketName())
    .download(key);

  if (error || !blob) {
    const err = new Error(
      'Uploaded PDF object was not found in Supabase Storage. Upload may have failed or expired.',
    );
    err.statusCode = 400;
    err.code = 'STORAGE_OBJECT_MISSING';
    throw err;
  }

  const actualSize = blob.size;
  if (actualSize <= 0 || actualSize > maxBytes) {
    await deleteStorageObject(key);
    const err = new Error(
      `Uploaded file size (${actualSize} bytes) is invalid or exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
    );
    err.statusCode = 400;
    err.code = 'INVALID_FILE_SIZE';
    throw err;
  }

  const headerSlice = blob.slice(0, 5);
  const headerText = await headerSlice.text();
  if (!headerText.startsWith('%PDF-')) {
    await deleteStorageObject(key);
    const err = new Error(
      'Uploaded file failed PDF signature verification (%PDF- header missing).',
    );
    err.statusCode = 400;
    err.code = 'INVALID_PDF_SIGNATURE';
    throw err;
  }

  return actualSize;
}

/**
 * Safely deletes an object from Supabase Storage. Logs and swallows errors if cleanup fails.
 */
export async function deleteStorageObject(key) {
  if (!key) return;
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.storage
      .from(getStorageBucketName())
      .remove([key]);
    if (error) {
      console.error(
        `Failed to delete Supabase Storage object "${key}":`,
        error.message,
      );
    }
  } catch (err) {
    console.error(
      `Failed to delete Supabase Storage object "${key}":`,
      err.message,
    );
  }
}
