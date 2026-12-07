import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

export default function ChaptersPage({ initialSubjectId, onNavigate }) {
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    initialSubjectId || '',
  );
  const [textbooks, setTextbooks] = useState([]);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState(null);
  const [formData, setFormData] = useState({
    subjectId: '',
    chapterNumber: 1,
    title: '',
    description: '',
    textbookId: '',
    startPage: '',
    endPage: '',
    order: 0,
    isActive: true,
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Deletion State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [chapterToDelete, setChapterToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Load Subjects for selection
  useEffect(() => {
    async function loadSubjects() {
      try {
        const res = await apiRequest('/admin/subjects?limit=100');
        const list = res?.data?.subjects || [];
        setSubjects(list);
        if (list.length > 0 && !selectedSubjectId) {
          setSelectedSubjectId(list[0]._id);
        }
      } catch (err) {
        console.error('Failed to load subjects:', err);
      }
    }
    loadSubjects();
  }, []);

  const fetchChapters = async () => {
    try {
      setLoading(true);
      setError(null);
      let query = `?limit=100`;
      if (selectedSubjectId) query += `&subjectId=${selectedSubjectId}`;
      if (search.trim())
        query += `&search=${encodeURIComponent(search.trim())}`;
      if (statusFilter !== 'all') query += `&status=${statusFilter}`;

      const res = await apiRequest(`/admin/chapters${query}`);
      setChapters(res?.data?.chapters || []);
    } catch (err) {
      setError(err.message || 'Failed to load chapters.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchChapters();
  }, [selectedSubjectId, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchChapters();
  };

  useEffect(() => {
    async function loadTextbooksForSubject() {
      const subId = formData.subjectId || selectedSubjectId;
      if (!subId) {
        setTextbooks([]);
        return;
      }
      try {
        const res = await apiRequest(`/admin/textbooks?subjectId=${subId}`);
        setTextbooks(res?.data?.textbooks || []);
      } catch {
        setTextbooks([]);
      }
    }
    loadTextbooksForSubject();
  }, [selectedSubjectId, formData.subjectId]);

  const handleOpenCreate = () => {
    setEditingChapter(null);
    setFormData({
      subjectId: selectedSubjectId || (subjects[0] ? subjects[0]._id : ''),
      chapterNumber: chapters.length + 1,
      title: '',
      description: '',
      textbookId: '',
      startPage: '',
      endPage: '',
      order: chapters.length,
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingChapter(item);
    setFormData({
      subjectId: item.subjectId?._id || item.subjectId,
      chapterNumber: item.chapterNumber,
      title: item.title,
      description: item.description || '',
      textbookId: item.textbookId?._id || item.textbookId || '',
      startPage: item.startPage || '',
      endPage: item.endPage || '',
      order: item.order || 0,
      isActive: item.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const textbookPayload = {
        textbookId: formData.textbookId || null,
        startPage: formData.startPage ? Number(formData.startPage) : null,
        endPage: formData.endPage ? Number(formData.endPage) : null,
      };

      if (editingChapter) {
        await apiRequest(`/admin/chapters/${editingChapter._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: formData.title.trim(),
            chapterNumber: Number(formData.chapterNumber),
            description: formData.description.trim(),
            ...textbookPayload,
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      } else {
        await apiRequest('/admin/chapters', {
          method: 'POST',
          body: JSON.stringify({
            subjectId: formData.subjectId,
            chapterNumber: Number(formData.chapterNumber),
            title: formData.title.trim(),
            description: formData.description.trim(),
            ...textbookPayload,
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      }

      setModalOpen(false);
      await fetchChapters();
    } catch (err) {
      setFormError(err.message || 'Operation failed. Please check inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await apiRequest(`/admin/chapters/${item._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await fetchChapters();
    } catch (err) {
      alert(`Could not update status: ${err.message}`);
    }
  };

  const handleDeleteClick = (item) => {
    setChapterToDelete(item);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!chapterToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/chapters/${chapterToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setChapterToDelete(null);
      await fetchChapters();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Chapter Management"
        description="Organize syllabus units under academic subjects."
        actionLabel="Add Chapter"
        actionIcon="add"
        onAction={handleOpenCreate}
      />

      {/* Filter and Subject Selection Bar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-bold">Subject:</span>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] cursor-pointer max-w-xs"
            >
              <option value="">All Subjects</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.code}) - {s.classId?.displayName || 'Grade'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs text-[#292929] font-medium focus:outline-none focus:border-[#FFBE91] cursor-pointer"
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="w-full md:w-72 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-gray-400 text-lg">
              search
            </span>
            <input
              type="text"
              placeholder="Search chapter title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-[#FFDDB0]/60 hover:bg-[#FFDDB0] text-[#292929] text-xs font-bold transition-all cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* Main Content Area */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">error</span>
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading chapters..." />
      ) : chapters.length === 0 ? (
        <EmptyState
          icon="auto_stories"
          title="No chapters found"
          description="Create your first chapter under this subject to attach teaching sessions and game trajectories."
          actionLabel="Create Chapter"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Chapter #</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4">Subject & Grade</th>
                  <th className="py-3.5 px-4">Description</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {chapters.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-700">
                      Ch. {item.chapterNumber}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#292929]">
                      {item.title}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-gray-700">
                        {item.subjectId?.name || 'Subject'}
                      </span>
                      {item.subjectId?.classId && (
                        <span className="ml-1.5 text-[11px] text-gray-500 font-medium">
                          ({item.subjectId.classId.displayName || 'Grade'})
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 max-w-xs truncate">
                      {item.description || '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge isActive={item.isActive} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate?.('sessions', {
                              chapterId: item._id,
                              subjectId: item.subjectId?._id,
                            })
                          }
                          title="View Sessions in this Chapter"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#CFEBFF]/50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            co_present
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          title={item.isActive ? 'Deactivate' : 'Activate'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            item.isActive
                              ? 'text-emerald-700 hover:bg-emerald-50'
                              : 'text-gray-400 hover:bg-gray-100'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">
                            {item.isActive ? 'toggle_on' : 'toggle_off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          title="Edit Chapter"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#FFDDB0]/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item)}
                          title="Delete Chapter"
                          className="p-1.5 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 transition-colors"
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

      {/* Modal Form */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingChapter ? 'Edit Chapter' : 'Add New Chapter'}
        description={
          editingChapter
            ? `Update details for "${editingChapter.title}"`
            : 'Register a chapter under the selected academic subject'
        }
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Academic Subject <span className="text-red-500">*</span>
            </label>
            <select
              disabled={!!editingChapter}
              value={formData.subjectId}
              onChange={(e) =>
                setFormData({ ...formData, subjectId: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold disabled:opacity-60 focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            >
              <option value="">Select Subject</option>
              {subjects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.code}) - {s.classId?.displayName || 'Grade'}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Chapter Number <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                required
                value={formData.chapterNumber}
                onChange={(e) =>
                  setFormData({ ...formData, chapterNumber: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Display Order
              </label>
              <input
                type="number"
                min={0}
                value={formData.order}
                onChange={(e) =>
                  setFormData({ ...formData, order: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Chapter Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Linear Equations in Two Variables"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Brief summary of concepts and curriculum goals covered"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/70 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-[#292929]">
                Linked Textbook & Page Range (Optional)
              </label>
              {formData.textbookId && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await apiRequest(
                        `/admin/textbooks/${formData.textbookId}/access-url`,
                      );
                      if (res?.data?.url) {
                        window.open(
                          res.data.url,
                          '_blank',
                          'noopener,noreferrer',
                        );
                      }
                    } catch (err) {
                      alert(`Could not preview textbook: ${err.message}`);
                    }
                  }}
                  className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1"
                >
                  <span>Preview Textbook</span>
                  <span className="material-symbols-outlined text-xs">
                    open_in_new
                  </span>
                </button>
              )}
            </div>

            <select
              value={formData.textbookId}
              onChange={(e) =>
                setFormData({ ...formData, textbookId: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold"
            >
              <option value="">No textbook linked</option>
              {textbooks.map((tb) => (
                <option key={tb._id} value={tb._id}>
                  {tb.title} ({tb.status})
                </option>
              ))}
            </select>

            {formData.textbookId && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Start Page
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="e.g. 12"
                    value={formData.startPage}
                    onChange={(e) =>
                      setFormData({ ...formData, startPage: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    End Page
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="e.g. 28"
                    value={formData.endPage}
                    onChange={(e) =>
                      setFormData({ ...formData, endPage: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Status
            </label>
            <select
              value={formData.isActive ? 'true' : 'false'}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  isActive: e.target.value === 'true',
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#FFDDB0]/40">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {submitting && (
                <span className="material-symbols-outlined text-sm animate-spin">
                  progress_activity
                </span>
              )}
              <span>{editingChapter ? 'Save Changes' : 'Create Chapter'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Chapter"
        message={`Are you sure you want to delete chapter "${chapterToDelete?.title}"? Chapters with child teaching sessions cannot be deleted.`}
        confirmText="Delete Chapter"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
