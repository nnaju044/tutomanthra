import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

export default function BoardsPage({ onNavigate }) {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    order: 0,
    isActive: true,
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Deletion State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [boardToDelete, setBoardToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBoards = async () => {
    try {
      setLoading(true);
      setError(null);
      let query = `?limit=100`;
      if (search.trim())
        query += `&search=${encodeURIComponent(search.trim())}`;
      if (statusFilter !== 'all') query += `&status=${statusFilter}`;

      const res = await apiRequest(`/admin/boards${query}`);
      setBoards(res?.data?.boards || []);
    } catch (err) {
      setError(err.message || 'Failed to load educational boards.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoards();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchBoards();
  };

  const handleOpenCreate = () => {
    setEditingBoard(null);
    setFormData({
      name: '',
      code: '',
      description: '',
      order: boards.length,
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (board) => {
    setEditingBoard(board);
    setFormData({
      name: board.name,
      code: board.code,
      description: board.description || '',
      order: board.order || 0,
      isActive: board.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      if (editingBoard) {
        await apiRequest(`/admin/boards/${editingBoard._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: formData.name.trim(),
            description: formData.description.trim(),
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      } else {
        await apiRequest('/admin/boards', {
          method: 'POST',
          body: JSON.stringify({
            name: formData.name.trim(),
            code: formData.code.trim().toUpperCase(),
            description: formData.description.trim(),
            order: Number(formData.order),
            isActive: Boolean(formData.isActive),
          }),
        });
      }

      setModalOpen(false);
      await fetchBoards();
    } catch (err) {
      setFormError(err.message || 'Operation failed. Please check inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (board) => {
    try {
      await apiRequest(`/admin/boards/${board._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !board.isActive }),
      });
      await fetchBoards();
    } catch (err) {
      alert(`Could not update status: ${err.message}`);
    }
  };

  const handleDeleteClick = (board) => {
    setBoardToDelete(board);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!boardToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/boards/${boardToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setBoardToDelete(null);
      await fetchBoards();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Educational Boards"
        description="Configure national, state, and international curriculum boards (e.g., CBSE, ICSE)."
        actionLabel="Add Board"
        actionIcon="add"
        onAction={handleOpenCreate}
      />

      {/* Search and Filters Bar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <form
          onSubmit={handleSearchSubmit}
          className="w-full sm:w-80 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-gray-400 text-lg">
              search
            </span>
            <input
              type="text"
              placeholder="Search by name or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91] transition-colors"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-[#FFDDB0]/60 hover:bg-[#FFDDB0] text-[#292929] text-xs font-bold transition-all cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <span className="text-xs text-gray-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs text-[#292929] font-medium focus:outline-none focus:border-[#FFBE91] cursor-pointer"
          >
            <option value="all">All Boards</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Main Content Area */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">error</span>
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading curriculum boards..." />
      ) : boards.length === 0 ? (
        <EmptyState
          icon="account_balance"
          title="No educational boards found"
          description="Create your first board (e.g. CBSE or ICSE) to start organizing grades and syllabus."
          actionLabel="Create Board"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Board Name</th>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Description</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {boards.map((board) => (
                  <tr
                    key={board._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-gray-500">
                      #{board.order ?? 0}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#292929]">
                        {board.name}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-bold text-[11px]">
                        {board.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 max-w-xs truncate">
                      {board.description || '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge isActive={board.isActive} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate?.('classes', { boardId: board._id })
                          }
                          title="View Classes in this Board"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#CFEBFF]/50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            school
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(board)}
                          title={board.isActive ? 'Deactivate' : 'Activate'}
                          className={`p-1.5 rounded-lg transition-colors ${
                            board.isActive
                              ? 'text-emerald-700 hover:bg-emerald-50'
                              : 'text-gray-400 hover:bg-gray-100'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">
                            {board.isActive ? 'toggle_on' : 'toggle_off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(board)}
                          title="Edit Board"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#FFDDB0]/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(board)}
                          title="Delete Board"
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

      {/* Create / Edit Board Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBoard ? 'Edit Educational Board' : 'Add New Board'}
        description={
          editingBoard
            ? `Update settings for ${editingBoard.name}`
            : 'Register a curriculum board to define classes and subjects'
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
              Board Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Central Board of Secondary Education"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Code (Unique uppercase){' '}
              {!editingBoard && <span className="text-red-500">*</span>}
            </label>
            <input
              type="text"
              disabled={!!editingBoard}
              required={!editingBoard}
              placeholder="e.g. CBSE"
              value={formData.code}
              onChange={(e) =>
                setFormData({ ...formData, code: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs uppercase font-mono disabled:opacity-60 focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
            {editingBoard && (
              <p className="text-[11px] text-gray-500 mt-1">
                Board codes cannot be changed after creation to preserve
                curriculum references.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Brief summary of board scope and jurisdiction"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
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
              <span>{editingBoard ? 'Save Changes' : 'Create Board'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Educational Board"
        message={`Are you sure you want to delete "${boardToDelete?.name}" (${boardToDelete?.code})? This action cannot be undone. Boards with child classes cannot be deleted.`}
        confirmText="Delete Board"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
