import crypto from 'crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const DEFAULT_MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export function getMaxTextbookFileSizeBytes() {
  const configured = Number(process.env.MAX_TEXTBOOK_FILE_SIZE_BYTES);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : DEFAULT_MAX_FILE_SIZE_BYTES;
}

export function getR2BucketName() {
  return process.env.R2_BUCKET_NAME || 'tutomanthra-textbooks';
}

export function isR2Configured() {
  return Boolean(
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    (process.env.R2_ENDPOINT || process.env.R2_ACCOUNT_ID),
  );
}

let cachedClient = null;

export function getR2Client() {
  if (cachedClient) {
    return cachedClient;
  }

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint =
    process.env.R2_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
  const region = process.env.R2_REGION || 'auto';

  if (!accessKeyId || !secretAccessKey || !endpoint) {
    const error = new Error(
      'Cloudflare R2 storage is not configured. Missing R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, or R2_ENDPOINT/R2_ACCOUNT_ID.',
    );
    error.statusCode = 503;
    error.code = 'R2_NOT_CONFIGURED';
    throw error;
  }

  cachedClient = new S3Client({
    region,
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return cachedClient;
}

/**
 * Generates a safe, unique R2 object key for a textbook PDF:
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
 * Generates a short-lived presigned PUT URL for direct browser-to-R2 PDF upload.
 */
export async function createPresignedPutUrl({
  key,
  contentType = 'application/pdf',
  contentLength,
  expiresIn = 300,
}) {
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: getR2BucketName(),
    Key: key,
    ContentType: contentType,
    ...(contentLength ? { ContentLength: contentLength } : {}),
  });

  return await getSignedUrl(client, command, { expiresIn });
}

/**
 * Generates a short-lived presigned GET URL for authorized teacher viewing or downloading.
 */
export async function createPresignedGetUrl({
  key,
  fileName = 'textbook.pdf',
  download = false,
  expiresIn = 300,
}) {
  const client = getR2Client();
  const safeFileName = fileName.replace(/"/g, '');
  const disposition = download
    ? `attachment; filename="${safeFileName}"`
    : `inline; filename="${safeFileName}"`;

  const command = new GetObjectCommand({
    Bucket: getR2BucketName(),
    Key: key,
    ResponseContentType: 'application/pdf',
    ResponseContentDisposition: disposition,
  });

  return await getSignedUrl(client, command, { expiresIn });
}

/**
 * Verifies that an uploaded object exists in R2 and returns its metadata.
 */
export async function headR2Object(key) {
  const client = getR2Client();
  const command = new HeadObjectCommand({
    Bucket: getR2BucketName(),
    Key: key,
  });

  return await client.send(command);
}

/**
 * Verifies the first 5 bytes of the R2 object match the PDF magic header (%PDF-).
 */
export async function verifyPdfSignature(key) {
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: getR2BucketName(),
    Key: key,
    Range: 'bytes=0-4',
  });

  const response = await client.send(command);
  if (!response.Body) {
    return false;
  }

  const chunks = [];
  for await (const chunk of response.Body) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const header = Buffer.concat(chunks).toString('ascii');
  return header.startsWith('%PDF-');
}

/**
 * Safely deletes an object from R2. Logs and swallows errors if cleanup fails.
 */
export async function deleteR2Object(key) {
  if (!key) return;
  try {
    const client = getR2Client();
    const command = new DeleteObjectCommand({
      Bucket: getR2BucketName(),
      Key: key,
    });
    await client.send(command);
  } catch (err) {
    console.error(`Failed to delete R2 object "${key}":`, err.message);
  }
}
