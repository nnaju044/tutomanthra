import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

export default function SubjectsPage({ initialClassId, onNavigate }) {
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState('');
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(initialClassId || '');
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [formData, setFormData] = useState({
    classId: '',
    name: '',
    code: '',
    icon: 'menu_book',
    order: 0,
    isActive: true,
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Deletion State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [subjectToDelete, setSubjectToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Load Boards
  useEffect(() => {
    async function loadBoards() {
      try {
        const res = await apiRequest('/admin/boards?limit=100');
        const list = res?.data?.boards || [];
        setBoards(list);
        if (list.length > 0 && !selectedBoardId) {
          setSelectedBoardId(list[0]._id);
        }
      } catch (err) {
        console.error('Failed to load boards:', err);
      }
    }
    loadBoards();
  }, []);

  // Load Classes whenever Board changes
  useEffect(() => {
    async function loadClasses() {
      if (!selectedBoardId) return;
      try {
        const res = await apiRequest(
          `/admin/classes?boardId=${selectedBoardId}&limit=100`,
        );
        const list = res?.data?.classes || [];
        setClasses(list);
        if (list.length > 0) {
          if (
            !selectedClassId ||
            !list.some((c) => c._id === selectedClassId)
          ) {
            setSelectedClassId(list[0]._id);
          }
        } else {
          setSelectedClassId('');
        }
      } catch (err) {
        console.error('Failed to load classes:', err);
      }
    }
    loadClasses();
  }, [selectedBoardId]);

  const fetchSubjects = async () => {
    try {
      setLoading(true);
      setError(null);
      let query = `?limit=100`;
      if (selectedClassId) query += `&classId=${selectedClassId}`;
      if (search.trim())
        query += `&search=${encodeURIComponent(search.trim())}`;
      if (statusFilter !== 'all') query += `&status=${statusFilter}`;

      const res = await apiRequest(`/admin/subjects${query}`);
      setSubjects(res?.data?.subjects || []);
    } catch (err) {
      setError(err.message || 'Failed to load subjects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, [selectedClassId, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchSubjects();
  };

  const handleOpenCreate = () => {
    setEditingSubject(null);
    setFormData({
      classId: selectedClassId || (classes[0] ? classes[0]._id : ''),
      name: '',
      code: '',
      icon: 'menu_book',
      order: subjects.length,
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingSubject(item);
    setFormData({
      classId: item.classId?._id || item.classId,
      name: item.name,
      code: item.code,
      icon: item.icon || 'menu_book',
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
      if (editingSubject) {
        await apiRequest(`/admin/subjects/${editingSubject._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: formData.name.trim(),
            icon: formData.icon.trim(),
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      } else {
        await apiRequest('/admin/subjects', {
          method: 'POST',
          body: JSON.stringify({
            classId: formData.classId,
            name: formData.name.trim(),
            code: formData.code.trim().toUpperCase(),
            icon: formData.icon.trim(),
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      }

      setModalOpen(false);
      await fetchSubjects();
    } catch (err) {
      setFormError(err.message || 'Operation failed. Please check inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await apiRequest(`/admin/subjects/${item._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await fetchSubjects();
    } catch (err) {
      alert(`Could not update status: ${err.message}`);
    }
  };

  const handleDeleteClick = (item) => {
    setSubjectToDelete(item);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!subjectToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/subjects/${subjectToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setSubjectToDelete(null);
      await fetchSubjects();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subject Management"
        description="Configure academic disciplines (e.g. Mathematics, Science) under class grades."
        actionLabel="Add Subject"
        actionIcon="add"
        onAction={handleOpenCreate}
      />

      {/* Filter and Class Selection Bar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-bold">Board:</span>
            <select
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] cursor-pointer"
            >
              {boards.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-bold">Class:</span>
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] cursor-pointer"
            >
              <option value="">All Classes in Board</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.displayName} (Grade {c.gradeNumber})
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
              placeholder="Search subject name or code..."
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
        <LoadingState message="Loading subjects..." />
      ) : subjects.length === 0 ? (
        <EmptyState
          icon="menu_book"
          title="No subjects found"
          description="Register subjects under this grade to assign syllabus chapters and lesson plans."
          actionLabel="Create Subject"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Class</th>
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {subjects.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FFDDB0]/40 text-[#292929] flex items-center justify-center">
                          <span className="material-symbols-outlined text-lg">
                            {item.icon || 'menu_book'}
                          </span>
                        </div>
                        <span className="font-bold text-[#292929]">
                          {item.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-bold text-[11px]">
                        {item.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-gray-700">
                        {item.classId?.displayName || 'Grade'}
                      </span>
                      {item.classId?.boardId && (
                        <span className="ml-1 text-[11px] text-gray-500">
                          (
                          {item.classId.boardId.code ||
                            item.classId.boardId.name}
                          )
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-gray-500">
                      #{item.order ?? 0}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge isActive={item.isActive} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate?.('chapters', {
                              subjectId: item._id,
                              classId: item.classId?._id,
                            })
                          }
                          title="View Chapters in this Subject"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#CFEBFF]/50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            auto_stories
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
                          title="Edit Subject"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#FFDDB0]/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item)}
                          title="Delete Subject"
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
        title={editingSubject ? 'Edit Subject' : 'Add New Subject'}
        description={
          editingSubject
            ? `Update details for ${editingSubject.name}`
            : 'Register a subject under the selected class'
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
              Class Grade <span className="text-red-500">*</span>
            </label>
            <select
              disabled={!!editingSubject}
              value={formData.classId}
              onChange={(e) =>
                setFormData({ ...formData, classId: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold disabled:opacity-60 focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            >
              <option value="">Select Class</option>
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.displayName} (Grade {c.gradeNumber})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Subject Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Mathematics or Physics"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Subject Code{' '}
                {!editingSubject && <span className="text-red-500">*</span>}
              </label>
              <input
                type="text"
                disabled={!!editingSubject}
                required={!editingSubject}
                placeholder="e.g. MATH-8"
                value={formData.code}
                onChange={(e) =>
                  setFormData({ ...formData, code: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs uppercase font-mono disabled:opacity-60 focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Icon (Material Symbol)
              </label>
              <input
                type="text"
                placeholder="e.g. calculate, science"
                value={formData.icon}
                onChange={(e) =>
                  setFormData({ ...formData, icon: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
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
              <span>{editingSubject ? 'Save Changes' : 'Create Subject'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Subject"
        message={`Are you sure you want to delete "${subjectToDelete?.name}" (${subjectToDelete?.code})? Subjects with child chapters cannot be deleted.`}
        confirmText="Delete Subject"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
