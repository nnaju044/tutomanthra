import { apiRequest } from './api.js';

export const MAX_PRESENTATION_BYTES = 50 * 1024 * 1024;
export const ALLOWED_PRESENTATION_EXTS = ['.ppt', '.pptx', '.pdf'];

export function validatePresentationClientFile(file) {
  if (!file) return 'Please select a file.';
  const name = file.name.toLowerCase();
  const hasValidExt = ALLOWED_PRESENTATION_EXTS.some((ext) =>
    name.endsWith(ext),
  );
  if (!hasValidExt) {
    return 'Invalid file type. Only .ppt, .pptx, and .pdf files are supported.';
  }
  if (file.size <= 0 || file.size > MAX_PRESENTATION_BYTES) {
    return 'File size must be between 1 byte and 50 MB.';
  }
  return null;
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function uploadSessionPresentation(sessionId, file, onProgress) {
  const mimeType =
    file.type ||
    (file.name.toLowerCase().endsWith('.pdf')
      ? 'application/pdf'
      : file.name.toLowerCase().endsWith('.ppt')
        ? 'application/vnd.ms-powerpoint'
        : 'application/vnd.openxmlformats-officedocument.presentationml.presentation');

  const initRes = await apiRequest(
    `/admin/sessions/${sessionId}/presentation/initiate`,
    {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        mimeType,
        fileSize: file.size,
      }),
    },
  );

  const { uploadUrl, storagePath } = initRes.data;

  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Storage upload failed with status ${xhr.status}.`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during file upload.'));
    xhr.send(file);
  });

  const completeRes = await apiRequest(
    `/admin/sessions/${sessionId}/presentation/complete`,
    {
      method: 'POST',
      body: JSON.stringify({
        originalFilename: file.name,
        storagePath,
        mimeType,
        fileSize: file.size,
      }),
    },
  );

  return completeRes.data.presentation;
}

export async function deleteSessionPresentation(sessionId) {
  return apiRequest(`/admin/sessions/${sessionId}/presentation`, {
    method: 'DELETE',
  });
}

export async function getAdminPresentationSignedUrl(sessionId) {
  return apiRequest(`/admin/sessions/${sessionId}/presentation/signed-url`);
}
