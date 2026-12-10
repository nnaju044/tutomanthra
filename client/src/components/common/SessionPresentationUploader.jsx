import { useState } from 'react';
import {
  deleteSessionPresentation,
  formatBytes,
  getAdminPresentationSignedUrl,
  uploadSessionPresentation,
  validatePresentationClientFile,
} from '../../services/presentation-upload.service.js';

export default function SessionPresentationUploader({
  sessionId,
  existingPresentation,
  selectedFile,
  onSelectFile,
  onPresentationChange,
  mode = 'inline',
}) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationErr = validatePresentationClientFile(file);
    if (validationErr) {
      setError(validationErr);
      setSuccess(null);
      return;
    }

    setError(null);
    setSuccess(null);

    if (mode === 'deferred' && !sessionId) {
      onSelectFile?.(file);
      return;
    }

    if (sessionId) {
      await runUpload(file);
    }
  };

  const runUpload = async (file) => {
    setUploading(true);
    setProgress(0);
    setError(null);
    setSuccess(null);
    try {
      const updated = await uploadSessionPresentation(
        sessionId,
        file,
        setProgress,
      );
      onSelectFile?.(null);
      onPresentationChange?.(updated);
      setSuccess(`Uploaded "${updated.originalFilename}" successfully.`);
    } catch (err) {
      setError(err.message || 'Presentation upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    if (!sessionId) {
      onSelectFile?.(null);
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteSessionPresentation(sessionId);
      onPresentationChange?.(null);
      setSuccess('Presentation removed.');
    } catch (err) {
      setError(err.message || 'Failed to remove presentation.');
    } finally {
      setUploading(false);
    }
  };

  const handlePreview = async () => {
    if (!sessionId) return;
    setError(null);
    try {
      const res = await getAdminPresentationSignedUrl(sessionId);
      if (res.data?.signedUrl) {
        window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(err.message || 'Failed to generate preview link.');
    }
  };

  return (
    <div className="p-3.5 rounded-xl bg-[#FFFCE1]/50 border border-[#FFDDB0] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#292929]">
            Session Presentation (PPT / PPTX / PDF)
          </p>
          <p className="text-[11px] text-gray-500">
            Stored securely in private Supabase bucket (max 50 MB). Optional.
          </p>
        </div>
        <label className="px-3 py-1.5 rounded-lg bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5">
          <span className="material-symbols-outlined text-sm">upload_file</span>
          <span>
            {existingPresentation || selectedFile ? 'Replace' : 'Choose File'}
          </span>
          <input
            type="file"
            accept=".ppt,.pptx,.pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/pdf"
            onChange={handleFilePick}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>

      {selectedFile && !sessionId && (
        <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-gray-200 text-xs">
          <div className="truncate">
            <span className="font-semibold text-[#292929]">
              {selectedFile.name}
            </span>{' '}
            <span className="text-gray-500">
              ({formatBytes(selectedFile.size)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectFile?.(null)}
            className="text-red-600 hover:underline font-semibold ml-2 cursor-pointer"
          >
            Clear
          </button>
        </div>
      )}

      {existingPresentation?.storagePath && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-gray-200 text-xs">
          <div className="truncate">
            <span className="font-semibold text-[#292929]">
              {existingPresentation.originalFilename}
            </span>{' '}
            <span className="text-gray-500">
              ({formatBytes(existingPresentation.fileSize)})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePreview}
              disabled={uploading}
              className="text-blue-600 hover:underline font-semibold cursor-pointer"
            >
              Preview / Download
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={uploading}
              className="text-red-600 hover:underline font-semibold cursor-pointer"
            >
              Remove
            </button>
          </div>
        </div>
      )}

      {uploading && (
        <div className="space-y-1">
          <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FFBE91] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[11px] text-gray-600 font-medium">
            Uploading presentation... {progress}%
          </p>
        </div>
      )}

      {error && (
        <p className="text-[11px] text-red-600 font-semibold">{error}</p>
      )}
      {success && (
        <p className="text-[11px] text-emerald-700 font-semibold">{success}</p>
      )}
    </div>
  );
}
