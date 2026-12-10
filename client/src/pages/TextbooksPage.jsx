import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function TextbooksPage({ initialSubjectId }) {
  const [boards, setBoards] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [chapters, setChapters] = useState([]);

  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    initialSubjectId || '',
  );
  const [selectedChapterId, setSelectedChapterId] = useState('');

  const [textbooks, setTextbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  // Upload / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTextbook, setEditingTextbook] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [formData, setFormData] = useState({
    subjectId: '',
    chapterId: '',
    title: '',
    publisher: '',
    language: 'English',
    academicYear: '',
    description: '',
    status: 'draft',
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStep, setUploadStep] = useState('');

  // Replace PDF Modal
  const [replaceModalOpen, setReplaceModalOpen] = useState(false);
  const [replacingTextbook, setReplacingTextbook] = useState(null);
  const [replaceFile, setReplaceFile] = useState(null);
  const [replaceError, setReplaceError] = useState(null);
  const [replacing, setReplacing] = useState(false);

  // Delete Confirmation
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [textbookToDelete, setTextbookToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // 1. Load Boards on mount
  useEffect(() => {
    async function loadBoards() {
      try {
        const res = await apiRequest('/admin/boards?limit=100');
        setBoards(res?.data?.boards || []);
      } catch (err) {
        console.error('Failed to load boards:', err);
      }
    }
    loadBoards();
  }, []);

  // 2. Load Classes when Board changes
  useEffect(() => {
    if (!selectedBoardId) {
      setClasses([]);
      return;
    }
    async function loadClasses() {
      try {
        const res = await apiRequest(
          `/admin/classes?boardId=${selectedBoardId}&limit=100`,
        );
        setClasses(res?.data?.classes || []);
      } catch (err) {
        console.error('Failed to load classes:', err);
      }
    }
    loadClasses();
  }, [selectedBoardId]);

  // 3. Load Subjects when Class changes
  useEffect(() => {
    if (!selectedClassId) {
      setSubjects([]);
      return;
    }
    async function loadSubjects() {
      try {
        const res = await apiRequest(
          `/admin/subjects?classId=${selectedClassId}&limit=100`,
        );
        setSubjects(res?.data?.subjects || []);
      } catch (err) {
        console.error('Failed to load subjects:', err);
      }
    }
    loadSubjects();
  }, [selectedClassId]);

  // 4. Load Chapters when Subject changes
  useEffect(() => {
    if (!selectedSubjectId) {
      setChapters([]);
      return;
    }
    async function loadChapters() {
      try {
        const res = await apiRequest(
          `/admin/chapters?subjectId=${selectedSubjectId}&limit=100`,
        );
        setChapters(res?.data?.chapters || []);
      } catch (err) {
        console.error('Failed to load chapters:', err);
      }
    }
    loadChapters();
  }, [selectedSubjectId]);

  const handleBoardChange = (boardId) => {
    setSelectedBoardId(boardId);
    setSelectedClassId('');
    setSelectedSubjectId('');
    setSelectedChapterId('');
    setClasses([]);
    setSubjects([]);
    setChapters([]);
  };

  const handleClassChange = (classId) => {
    setSelectedClassId(classId);
    setSelectedSubjectId('');
    setSelectedChapterId('');
    setSubjects([]);
    setChapters([]);
  };

  const handleSubjectChange = (subjectId) => {
    setSelectedSubjectId(subjectId);
    setSelectedChapterId('');
    setChapters([]);
  };

  const fetchTextbooks = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      let query = '?';
      if (selectedBoardId) query += `boardId=${selectedBoardId}&`;
      if (selectedClassId) query += `classId=${selectedClassId}&`;
      if (selectedSubjectId) query += `subjectId=${selectedSubjectId}&`;
      if (selectedChapterId) query += `chapterId=${selectedChapterId}&`;
      if (statusFilter !== 'all') query += `status=${statusFilter}&`;

      const res = await apiRequest(`/admin/textbooks${query}`);
      setTextbooks(res?.data?.textbooks || []);
    } catch (err) {
      setError(err.message || 'Failed to load textbooks.');
    } finally {
      setLoading(false);
    }
  }, [
    selectedBoardId,
    selectedClassId,
    selectedSubjectId,
    selectedChapterId,
    statusFilter,
  ]);

  useEffect(() => {
    fetchTextbooks();
  }, [fetchTextbooks]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0] || null;
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    if (!file) {
      setSelectedFile(null);
      setLocalPreviewUrl('');
      return;
    }
    if (
      file.type !== 'application/pdf' &&
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      setFormError('Only PDF files (.pdf) are allowed.');
      setSelectedFile(null);
      setLocalPreviewUrl('');
      return;
    }
    setFormError(null);
    setSelectedFile(file);
    setLocalPreviewUrl(URL.createObjectURL(file));
    if (!formData.title) {
      setFormData((prev) => ({
        ...prev,
        title: file.name.replace(/\.pdf$/i, ''),
      }));
    }
  };

  const handleOpenCreate = () => {
    setEditingTextbook(null);
    setSelectedFile(null);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl('');
    setUploadStep('');
    setFormData({
      subjectId: selectedSubjectId || '',
      chapterId: selectedChapterId || '',
      title: '',
      publisher: '',
      language: 'English',
      academicYear: '',
      description: '',
      status: 'draft',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (tb) => {
    setEditingTextbook(tb);
    setSelectedFile(null);
    setLocalPreviewUrl('');
    setUploadStep('');
    setFormData({
      subjectId: tb.subjectId?._id || tb.subjectId,
      chapterId: tb.chapterId?._id || tb.chapterId || '',
      title: tb.title,
      publisher: tb.publisher || '',
      language: tb.language || 'English',
      academicYear: tb.academicYear || '',
      description: tb.description || '',
      status: tb.status || 'draft',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError(null);

    try {
      setSubmitting(true);
      if (editingTextbook) {
        await apiRequest(`/admin/textbooks/${editingTextbook._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: formData.title.trim(),
            publisher: formData.publisher.trim(),
            language: formData.language.trim(),
            academicYear: formData.academicYear.trim(),
            description: formData.description.trim(),
            status: formData.status,
          }),
        });
      } else {
        if (!selectedFile) {
          setFormError('Please select a PDF file to upload.');
          setSubmitting(false);
          return;
        }
        if (!formData.subjectId || !formData.chapterId) {
          setFormError('Please select Board, Class, Subject, and Chapter.');
          setSubmitting(false);
          return;
        }

        setUploadStep('Requesting secure upload URL...');
        const initRes = await apiRequest('/admin/textbooks/upload/initiate', {
          method: 'POST',
          body: JSON.stringify({
            subjectId: formData.subjectId,
            chapterId: formData.chapterId,
            fileName: selectedFile.name,
            contentType: 'application/pdf',
            fileSize: selectedFile.size,
          }),
        });

        const { textbookId, r2ObjectKey, uploadUrl } = initRes.data;

        setUploadStep('Uploading PDF to Supabase Storage...');
        const putRes = await fetch(uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/pdf' },
          body: selectedFile,
        });

        if (!putRes.ok) {
          throw new Error(
            `Upload failed with status ${putRes.status}. Please try again.`,
          );
        }

        setUploadStep('Verifying PDF & saving textbook record...');
        await apiRequest('/admin/textbooks/upload/complete', {
          method: 'POST',
          body: JSON.stringify({
            textbookId,
            subjectId: formData.subjectId,
            chapterId: formData.chapterId,
            r2ObjectKey,
            originalFileName: selectedFile.name,
            title: formData.title.trim(),
            publisher: formData.publisher.trim(),
            language: formData.language.trim(),
            academicYear: formData.academicYear.trim(),
            description: formData.description.trim(),
            status: formData.status,
          }),
        });
      }

      setModalOpen(false);
      await fetchTextbooks();
    } catch (err) {
      setFormError(err.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
      setUploadStep('');
    }
  };

  const handleReplaceSubmit = async (e) => {
    e.preventDefault();
    if (!replacingTextbook || !replaceFile) return;
    setReplaceError(null);
    setReplacing(true);

    try {
      const initRes = await apiRequest(
        `/admin/textbooks/${replacingTextbook._id}/replace/initiate`,
        {
          method: 'POST',
          body: JSON.stringify({
            fileName: replaceFile.name,
            contentType: 'application/pdf',
            fileSize: replaceFile.size,
          }),
        },
      );

      const { r2ObjectKey, uploadUrl } = initRes.data;

      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: replaceFile,
      });

      if (!putRes.ok) {
        throw new Error(`Upload failed (${putRes.status}).`);
      }

      await apiRequest(
        `/admin/textbooks/${replacingTextbook._id}/replace/complete`,
        {
          method: 'POST',
          body: JSON.stringify({
            r2ObjectKey,
            originalFileName: replaceFile.name,
          }),
        },
      );

      setReplaceModalOpen(false);
      setReplacingTextbook(null);
      setReplaceFile(null);
      await fetchTextbooks();
    } catch (err) {
      setReplaceError(err.message || 'Failed to replace PDF.');
    } finally {
      setReplacing(false);
    }
  };

  const handleUpdateStatus = async (tb, newStatus) => {
    try {
      await apiRequest(`/admin/textbooks/${tb._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      await fetchTextbooks();
    } catch (err) {
      alert(`Failed to update status: ${err.message}`);
    }
  };

  const handleOpenPdf = async (tb, download = false) => {
    try {
      const res = await apiRequest(
        `/admin/textbooks/${tb._id}/access-url?download=${download}`,
      );
      const url = res?.data?.url;
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      alert(`Could not open textbook PDF: ${err.message}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!textbookToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/textbooks/${textbookToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setTextbookToDelete(null);
      await fetchTextbooks();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Textbooks & PDF Library"
        description="Upload and manage chapter textbook PDFs stored securely in Supabase Storage."
        actionLabel="Upload Textbook"
        actionIcon="upload_file"
        onAction={handleOpenCreate}
      />

      {/* Dependent Hierarchy Filter Bar: Board -> Class -> Subject -> Chapter */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-wrap items-center gap-3">
        <select
          value={selectedBoardId}
          onChange={(e) => handleBoardChange(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-[#292929]"
        >
          <option value="">All Boards</option>
          {boards.map((b) => (
            <option key={b._id} value={b._id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          value={selectedClassId}
          disabled={!selectedBoardId}
          onChange={(e) => handleClassChange(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-[#292929] disabled:opacity-50"
        >
          <option value="">All Classes</option>
          {classes.map((c) => (
            <option key={c._id} value={c._id}>
              {c.displayName}
            </option>
          ))}
        </select>

        <select
          value={selectedSubjectId}
          disabled={!selectedClassId}
          onChange={(e) => handleSubjectChange(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] disabled:opacity-50"
        >
          <option value="">All Subjects</option>
          {subjects.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>

        <select
          value={selectedChapterId}
          disabled={!selectedSubjectId}
          onChange={(e) => setSelectedChapterId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] disabled:opacity-50"
        >
          <option value="">All Chapters</option>
          {chapters.map((ch) => (
            <option key={ch._id} value={ch._id}>
              Ch. {ch.chapterNumber}: {ch.title}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold text-[#292929]"
        >
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading textbooks..." />
      ) : textbooks.length === 0 ? (
        <EmptyState
          icon="menu_book"
          title="No textbooks found"
          description="Select Board → Class → Subject → Chapter and upload a textbook PDF."
          actionLabel="Upload Textbook"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Textbook</th>
                  <th className="py-3.5 px-4">Curriculum</th>
                  <th className="py-3.5 px-4">File</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {textbooks.map((tb) => (
                  <tr
                    key={tb._id}
                    className="hover:bg-[#FFFCE1]/30 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-bold">{tb.title}</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {[tb.publisher, tb.language, tb.academicYear]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold">
                        {tb.subjectId?.name || 'Subject'}
                      </div>
                      {tb.chapterId && (
                        <div className="text-[11px] text-gray-500">
                          Ch. {tb.chapterId.chapterNumber}: {tb.chapterId.title}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600">
                      <div>{tb.originalFileName}</div>
                      <div className="text-gray-400">
                        {formatBytes(tb.fileSize)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={tb.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {tb.status === 'draft' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(tb, 'published')}
                            className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px]"
                          >
                            Publish
                          </button>
                        ) : tb.status === 'published' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(tb, 'archived')}
                            className="px-2 py-1 rounded bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-[11px]"
                          >
                            Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(tb, 'draft')}
                            className="px-2 py-1 rounded bg-gray-100 text-gray-700 hover:bg-gray-200 font-bold text-[11px]"
                          >
                            Revert
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleOpenPdf(tb, false)}
                          title="Open PDF"
                          className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                        >
                          <span className="material-symbols-outlined text-base">
                            picture_as_pdf
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplacingTextbook(tb);
                            setReplaceFile(null);
                            setReplaceError(null);
                            setReplaceModalOpen(true);
                          }}
                          title="Replace PDF"
                          className="p-1.5 rounded-lg text-gray-600 hover:bg-[#CFEBFF]/50"
                        >
                          <span className="material-symbols-outlined text-base">
                            swap_horiz
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(tb)}
                          title="Edit Metadata"
                          className="p-1.5 rounded-lg text-gray-600 hover:bg-[#FFDDB0]/40"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTextbookToDelete(tb);
                            setDeleteConfirmOpen(true);
                          }}
                          title="Delete Textbook"
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                        >
                          <span className="material-symbols-outlined text-base">
                            delete
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Upload / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingTextbook ? 'Edit Textbook Metadata' : 'Upload Textbook PDF'
        }
        description={
          editingTextbook
            ? `Update metadata for "${editingTextbook.title}"`
            : 'Upload a PDF directly to Supabase Storage and link it to a chapter.'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {formError}
            </div>
          )}

          {!editingTextbook && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Board <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={selectedBoardId}
                    onChange={(e) => {
                      handleBoardChange(e.target.value);
                      setFormData((prev) => ({
                        ...prev,
                        subjectId: '',
                        chapterId: '',
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold"
                  >
                    <option value="">Select Board</option>
                    {boards.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Class <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    disabled={!selectedBoardId}
                    value={selectedClassId}
                    onChange={(e) => {
                      handleClassChange(e.target.value);
                      setFormData((prev) => ({
                        ...prev,
                        subjectId: '',
                        chapterId: '',
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold disabled:opacity-50"
                  >
                    <option value="">Select Class</option>
                    {classes.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Subject <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    disabled={!selectedClassId}
                    value={formData.subjectId}
                    onChange={(e) => {
                      handleSubjectChange(e.target.value);
                      setFormData((prev) => ({
                        ...prev,
                        subjectId: e.target.value,
                        chapterId: '',
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold disabled:opacity-50"
                  >
                    <option value="">Select Subject</option>
                    {subjects.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Chapter <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    disabled={!formData.subjectId}
                    value={formData.chapterId}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        chapterId: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold disabled:opacity-50"
                  >
                    <option value="">Select Chapter</option>
                    {chapters.map((ch) => (
                      <option key={ch._id} value={ch._id}>
                        Ch. {ch.chapterNumber}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Textbook PDF (Max 50 MB){' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={handleFileSelect}
                  className="w-full text-xs text-gray-700 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#FFDDB0] file:text-[#292929] hover:file:bg-[#FFBE91]"
                />
                {selectedFile && (
                  <p className="text-[11px] text-gray-500 mt-1 font-mono">
                    Selected: {selectedFile.name} (
                    {formatBytes(selectedFile.size)})
                  </p>
                )}
              </div>

              {localPreviewUrl && (
                <div className="border border-gray-200 rounded-xl overflow-hidden h-48 bg-gray-50">
                  <iframe
                    src={localPreviewUrl}
                    title="PDF Preview"
                    className="w-full h-full"
                  />
                </div>
              )}
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Textbook Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Publisher
              </label>
              <input
                type="text"
                placeholder="e.g. NCERT"
                value={formData.publisher}
                onChange={(e) =>
                  setFormData({ ...formData, publisher: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Language
              </label>
              <input
                type="text"
                value={formData.language}
                onChange={(e) =>
                  setFormData({ ...formData, language: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Academic Year
              </label>
              <input
                type="text"
                placeholder="e.g. 2026-27"
                value={formData.academicYear}
                onChange={(e) =>
                  setFormData({ ...formData, academicYear: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs"
            />
          </div>

          {uploadStep && (
            <div className="text-xs font-semibold text-blue-700 bg-blue-50 p-2.5 rounded-xl">
              {uploadStep}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#FFDDB0]/40">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingTextbook
                  ? 'Save Changes'
                  : 'Upload & Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Replace PDF Modal */}
      <Modal
        isOpen={replaceModalOpen}
        onClose={() => setReplaceModalOpen(false)}
        title="Replace Textbook PDF"
        description={`Upload a new PDF for "${replacingTextbook?.title}". Existing chapter references will be preserved.`}
      >
        <form onSubmit={handleReplaceSubmit} className="space-y-4">
          {replaceError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {replaceError}
            </div>
          )}
          <input
            type="file"
            accept="application/pdf,.pdf"
            required
            onChange={(e) => setReplaceFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-gray-700 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#FFDDB0] file:text-[#292929]"
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setReplaceModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={replacing || !replaceFile}
              className="px-4 py-2 rounded-xl bg-[#FFBE91] text-[#292929] text-xs font-bold disabled:opacity-50"
            >
              {replacing ? 'Replacing...' : 'Replace PDF'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Textbook"
        message={`Are you sure you want to delete "${textbookToDelete?.title}"? Deletion is blocked if chapters reference this textbook.`}
        confirmText="Delete Textbook"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
