import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

export default function GamesPage({ onNavigate: _onNavigate }) {
  const [games, setGames] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    category: 'icebreaker',
    subjectId: '',
    supportedModes: ['individual'],
    defaultDurationMinutes: 10,
    minPlayers: 1,
    maxPlayers: 30,
    isActive: true,
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Deletion State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [gameToDelete, setGameToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Assignment Modal State (Assign game to a session)
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [gameToAssign, setGameToAssign] = useState(null);
  const [assignFormData, setAssignFormData] = useState({
    sessionId: '',
    phaseNumber: 1,
    order: 0,
  });
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [assignError, setAssignError] = useState(null);

  // Load auxiliary subjects and sessions for assignment
  useEffect(() => {
    async function loadAuxData() {
      try {
        const [subRes, sessRes] = await Promise.all([
          apiRequest('/admin/subjects?limit=100'),
          apiRequest('/admin/sessions?limit=100'),
        ]);
        setSubjects(subRes?.data?.subjects || []);
        setSessions(sessRes?.data?.sessions || []);
      } catch (err) {
        console.error('Failed to load aux data for games:', err);
      }
    }
    loadAuxData();
  }, []);

  const fetchGames = async () => {
    try {
      setLoading(true);
      setError(null);
      let query = `?limit=100`;
      if (search.trim())
        query += `&search=${encodeURIComponent(search.trim())}`;
      if (categoryFilter !== 'all') query += `&category=${categoryFilter}`;

      const res = await apiRequest(`/admin/games${query}`);
      setGames(res?.data?.games || []);
    } catch (err) {
      setError(err.message || 'Failed to load games.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGames();
  }, [categoryFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchGames();
  };

  const handleOpenCreate = () => {
    setEditingGame(null);
    setFormData({
      title: '',
      category: 'icebreaker',
      subjectId: '',
      supportedModes: ['individual'],
      defaultDurationMinutes: 10,
      minPlayers: 1,
      maxPlayers: 30,
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingGame(item);
    setFormData({
      title: item.title,
      category: item.category,
      subjectId: item.subjectId?._id || item.subjectId || '',
      supportedModes: item.supportedModes || ['individual'],
      defaultDurationMinutes: item.defaultDurationMinutes || 10,
      minPlayers: item.minPlayers || 1,
      maxPlayers: item.maxPlayers || 30,
      isActive: item.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleModeToggle = (mode) => {
    const current = formData.supportedModes;
    if (current.includes(mode)) {
      if (current.length === 1) return; // Keep at least one
      setFormData({
        ...formData,
        supportedModes: current.filter((m) => m !== mode),
      });
    } else {
      setFormData({ ...formData, supportedModes: [...current, mode] });
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const payload = {
        title: formData.title.trim(),
        category: formData.category,
        supportedModes: formData.supportedModes,
        defaultDurationMinutes: Number(formData.defaultDurationMinutes),
        minPlayers: Number(formData.minPlayers),
        maxPlayers: Number(formData.maxPlayers),
        isActive: Boolean(formData.isActive),
      };

      if (formData.category === 'subject') {
        if (!formData.subjectId) {
          throw new Error('Subject games require selecting a subject.');
        }
        payload.subjectId = formData.subjectId;
      }

      if (editingGame) {
        await apiRequest(`/admin/games/${editingGame._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/admin/games', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setModalOpen(false);
      await fetchGames();
    } catch (err) {
      setFormError(err.message || 'Operation failed. Please check inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await apiRequest(`/admin/games/${item._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      await fetchGames();
    } catch (err) {
      alert(`Could not update status: ${err.message}`);
    }
  };

  const handleDeleteClick = (item) => {
    setGameToDelete(item);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!gameToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/games/${gameToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setGameToDelete(null);
      await fetchGames();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  // Assign Game to Session
  const handleOpenAssign = (game) => {
    setGameToAssign(game);
    setAssignFormData({
      sessionId: sessions[0] ? sessions[0]._id : '',
      phaseNumber: 1,
      order: 0,
    });
    setAssignError(null);
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!gameToAssign || !assignFormData.sessionId) return;
    setAssignSubmitting(true);
    setAssignError(null);

    try {
      await apiRequest(`/admin/sessions/${assignFormData.sessionId}/games`, {
        method: 'POST',
        body: JSON.stringify({
          gameId: gameToAssign._id,
          phaseNumber: Number(assignFormData.phaseNumber),
          order: Number(assignFormData.order),
        }),
      });
      setAssignModalOpen(false);
      alert(`Successfully assigned "${gameToAssign.title}" to session!`);
    } catch (err) {
      setAssignError(err.message || 'Failed to assign game to session.');
    } finally {
      setAssignSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Game Library"
        description="Reusable classroom games, icebreakers, and multiplayer subject challenges."
        actionLabel="Create Game"
        actionIcon="add"
        onAction={handleOpenCreate}
      />

      {/* Filter and Search Bar */}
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
              placeholder="Search game title..."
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

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <span className="text-xs text-gray-500 font-medium">Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs text-[#292929] font-medium focus:outline-none focus:border-[#FFBE91] cursor-pointer"
          >
            <option value="all">All Categories</option>
            <option value="icebreaker">Icebreaker</option>
            <option value="subject">Subject Specific</option>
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
        <LoadingState message="Loading game library..." />
      ) : games.length === 0 ? (
        <EmptyState
          icon="sports_esports"
          title="No games found"
          description="Create engaging educational games or icebreaker activities for classroom sessions."
          actionLabel="Create Game"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Game Title</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Modes</th>
                  <th className="py-3.5 px-4">Duration</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {games.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#FFBE91]/30 text-[#292929] flex items-center justify-center">
                          <span className="material-symbols-outlined text-lg">
                            sports_esports
                          </span>
                        </div>
                        <span className="font-bold text-[#292929]">
                          {item.title}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="capitalize font-semibold text-gray-700">
                        {item.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {item.subjectId ? (
                        <span className="font-medium text-gray-800">
                          {item.subjectId.name} ({item.subjectId.code})
                        </span>
                      ) : (
                        <span className="text-gray-400 italic">
                          None (Universal)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1 flex-wrap">
                        {item.supportedModes?.map((m) => (
                          <span
                            key={m}
                            className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-mono text-gray-700 font-bold"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-gray-600">
                      {item.defaultDurationMinutes}m
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge isActive={item.isActive} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenAssign(item)}
                          title="Assign to a Teaching Session"
                          className="px-2 py-1 rounded bg-[#CFEBFF] text-[#292929] hover:bg-[#CFEBFF]/80 font-bold text-[11px] transition-colors inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">
                            link
                          </span>
                          <span>Assign</span>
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
                          title="Edit Game"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#FFDDB0]/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item)}
                          title="Delete Game"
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

      {/* Create / Edit Game Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGame ? 'Edit Game' : 'Create Classroom Game'}
        description={
          editingGame
            ? `Update settings for ${editingGame.title}`
            : 'Register a reusable game in the library'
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
              Game Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Speed Formula Relay"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Category
              </label>
              <select
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              >
                <option value="icebreaker">Icebreaker</option>
                <option value="subject">Subject Specific</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Default Duration (Min)
              </label>
              <input
                type="number"
                min={1}
                max={60}
                required
                value={formData.defaultDurationMinutes}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    defaultDurationMinutes: e.target.value,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
          </div>

          {formData.category === 'subject' && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Subject <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.subjectId}
                onChange={(e) =>
                  setFormData({ ...formData, subjectId: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              >
                <option value="">Select Academic Subject</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Supported Modes
            </label>
            <div className="flex items-center gap-3">
              {['individual', 'teacher_vs_student', 'multiplayer'].map(
                (mode) => (
                  <label
                    key={mode}
                    className="inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={formData.supportedModes.includes(mode)}
                      onChange={() => handleModeToggle(mode)}
                      className="rounded text-[#FFBE91] focus:ring-[#FFBE91]"
                    />
                    <span className="text-xs text-gray-700 capitalize">
                      {mode.replace(/_/g, ' ')}
                    </span>
                  </label>
                ),
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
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
              <span>{editingGame ? 'Save Changes' : 'Create Game'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Game to Session Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign Game to Session"
        description={`Connect "${gameToAssign?.title}" to an existing teaching session`}
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          {assignError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {assignError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Select Session <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={assignFormData.sessionId}
              onChange={(e) =>
                setAssignFormData({
                  ...assignFormData,
                  sessionId: e.target.value,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            >
              <option value="">Select Session</option>
              {sessions.map((sess) => (
                <option key={sess._id} value={sess._id}>
                  Sess. {sess.sessionNumber}: {sess.title} ({sess.difficulty})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Trajectory Phase Number
              </label>
              <input
                type="number"
                min={1}
                value={assignFormData.phaseNumber}
                onChange={(e) =>
                  setAssignFormData({
                    ...assignFormData,
                    phaseNumber: e.target.value,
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
                value={assignFormData.order}
                onChange={(e) =>
                  setAssignFormData({
                    ...assignFormData,
                    order: e.target.value,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#FFDDB0]/40">
            <button
              type="button"
              onClick={() => setAssignModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assignSubmitting}
              className="px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {assignSubmitting && (
                <span className="material-symbols-outlined text-sm animate-spin">
                  progress_activity
                </span>
              )}
              <span>Assign to Session</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Game"
        message={`Are you sure you want to delete "${gameToDelete?.title}"? Deletion is blocked if this game is assigned to active sessions.`}
        confirmText="Delete Game"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
