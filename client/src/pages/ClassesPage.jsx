import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

export default function ClassesPage({ initialBoardId, onNavigate }) {
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState(initialBoardId || '');
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [formData, setFormData] = useState({
    boardId: '',
    gradeNumber: 1,
    displayName: '',
    order: 0,
    isActive: true,
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Deletion State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [classToDelete, setClassToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Load Boards for dropdown
  useEffect(() => {
    async function loadBoards() {
      try {
        const res = await apiRequest('/admin/boards?limit=100');
        const list = res?.data?.boards || [];
        setBoards(list);
        if (!selectedBoardId && list.length > 0) {
          setSelectedBoardId(list[0]._id);
        }
      } catch (err) {
        console.error('Failed to load boards:', err);
      }
    }
    loadBoards();
  }, []);

  const fetchClasses = async () => {
    try {
      setLoading(true);
      setError(null);
      let query = `?limit=100`;
      if (selectedBoardId) query += `&boardId=${selectedBoardId}`;
      if (search.trim())
        query += `&search=${encodeURIComponent(search.trim())}`;
      if (statusFilter !== 'all') query += `&status=${statusFilter}`;

      const res = await apiRequest(`/admin/classes${query}`);
      setClasses(res?.data?.classes || []);
    } catch (err) {
      setError(err.message || 'Failed to load classes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClasses();
  }, [selectedBoardId, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchClasses();
  };

  const handleOpenCreate = () => {
    setEditingClass(null);
    setFormData({
      boardId: selectedBoardId || (boards[0] ? boards[0]._id : ''),
      gradeNumber: classes.length + 1,
      displayName: `Class ${classes.length + 1}`,
      order: classes.length,
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingClass(item);
    setFormData({
      boardId: item.boardId?._id || item.boardId,
      gradeNumber: item.gradeNumber,
      displayName: item.displayName,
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
      if (editingClass) {
        await apiRequest(`/admin/classes/${editingClass._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            displayName: formData.displayName.trim(),
            gradeNumber: Number(formData.gradeNumber),
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      } else {
        await apiRequest('/admin/classes', {
          method: 'POST',
          body: JSON.stringify({
            boardId: formData.boardId,
            gradeNumber: Number(formData.gradeNumber),
            displayName: formData.displayName.trim(),
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      }

      setModalOpen(false);
      await fetchClasses();
    } catch (err) {
      setFormError(err.message || 'Operation failed. Please check inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await apiRequest(`/admin/classes/${item._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await fetchClasses();
    } catch (err) {
      alert(`Could not update status: ${err.message}`);
    }
  };

  const handleDeleteClick = (item) => {
    setClassToDelete(item);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!classToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/classes/${classToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setClassToDelete(null);
      await fetchClasses();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Class & Grade Management"
        description="Manage grade levels (e.g. Class 1 to 12) under education boards."
        actionLabel="Add Class"
        actionIcon="add"
        onAction={handleOpenCreate}
      />

      {/* Filter and Board Selection Bar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-bold">
              Select Board:
            </span>
            <select
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] cursor-pointer"
            >
              <option value="">All Boards</option>
              {boards.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.code})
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
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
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
              placeholder="Search class name..."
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
        <LoadingState message="Loading classes..." />
      ) : classes.length === 0 ? (
        <EmptyState
          icon="school"
          title="No classes found"
          description="Create grade levels under this educational board to organize subjects and chapters."
          actionLabel="Create Class"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Grade #</th>
                  <th className="py-3.5 px-4">Display Name</th>
                  <th className="py-3.5 px-4">Board</th>
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {classes.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-700">
                      Grade {item.gradeNumber}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#292929]">
                      {item.displayName}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-gray-600">
                        {item.boardId?.name || 'Board'}
                      </span>
                      {item.boardId?.code && (
                        <span className="ml-1.5 font-mono text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 font-bold">
                          {item.boardId.code}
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
                            onNavigate?.('subjects', {
                              classId: item._id,
                              boardId: item.boardId?._id,
                            })
                          }
                          title="View Subjects in this Class"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#CFEBFF]/50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            menu_book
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
                          title="Edit Class"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#FFDDB0]/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item)}
                          title="Delete Class"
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
        title={editingClass ? 'Edit Class' : 'Add New Class'}
        description={
          editingClass
            ? `Update grade level settings for ${editingClass.displayName}`
            : 'Register a grade level under the selected board'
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
              Educational Board <span className="text-red-500">*</span>
            </label>
            <select
              disabled={!!editingClass}
              value={formData.boardId}
              onChange={(e) =>
                setFormData({ ...formData, boardId: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold disabled:opacity-60 focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            >
              <option value="">Select Board</option>
              {boards.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Grade Number <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={15}
                required
                value={formData.gradeNumber}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    gradeNumber: e.target.value,
                    displayName:
                      formData.displayName || `Class ${e.target.value}`,
                  })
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
              Display Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Class 10"
              value={formData.displayName}
              onChange={(e) =>
                setFormData({ ...formData, displayName: e.target.value })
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
              <span>{editingClass ? 'Save Changes' : 'Create Class'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Class"
        message={`Are you sure you want to delete "${classToDelete?.displayName}"? Classes with child subjects cannot be deleted.`}
        confirmText="Delete Class"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
