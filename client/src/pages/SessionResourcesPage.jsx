import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import SessionPresentationUploader from '../components/common/SessionPresentationUploader.jsx';

export default function SessionResourcesPage({
  initialSessionId,
  onNavigate: _onNavigate,
}) {
  const [sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState(
    initialSessionId || '',
  );
  const [sessionPresentation, setSessionPresentation] = useState(null);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    resourceType: 'presentation',
    url: '',
    slideCount: 0,
    content: '',
    order: 0,
    isActive: true,
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Deletion State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [resourceToDelete, setResourceToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Load Sessions for selection
  useEffect(() => {
    async function loadSessions() {
      try {
        const res = await apiRequest('/admin/sessions?limit=100');
        const list = res?.data?.sessions || [];
        setSessions(list);
        if (list.length > 0 && !selectedSessionId) {
          setSelectedSessionId(list[0]._id);
        }
      } catch (err) {
        console.error('Failed to load sessions for resources:', err);
      }
    }
    loadSessions();
  }, []);

  const fetchResources = async () => {
    if (!selectedSessionId) {
      setResources([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const [res, presRes] = await Promise.all([
        apiRequest(`/admin/sessions/${selectedSessionId}/resources`),
        apiRequest(`/admin/sessions/${selectedSessionId}/presentation`).catch(
          () => ({ data: { presentation: null } }),
        ),
      ]);
      setResources(res?.data?.resources || []);
      setSessionPresentation(presRes?.data?.presentation || null);
    } catch (err) {
      setError(err.message || 'Failed to load session resources.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [selectedSessionId]);

  const handleOpenCreate = () => {
    setEditingResource(null);
    setFormData({
      title: '',
      description: '',
      resourceType: 'presentation',
      url: '',
      slideCount: 10,
      content: '',
      order: resources.length,
      isActive: true,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingResource(item);
    setFormData({
      title: item.title,
      description: item.description || '',
      resourceType: item.resourceType,
      url: item.url,
      slideCount: item.slideCount || 0,
      content: item.content || '',
      order: item.order || 0,
      isActive:
        item.isActiveDeck !== undefined ? item.isActiveDeck : item.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        resourceType: formData.resourceType,
        url: formData.url.trim(),
        slideCount:
          formData.resourceType === 'presentation'
            ? Number(formData.slideCount)
            : undefined,
        content: formData.content?.trim() || '',
        order: Number(formData.order),
        isActiveDeck: Boolean(formData.isActive),
      };

      if (editingResource) {
        await apiRequest(`/admin/resources/${editingResource._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest(`/admin/sessions/${selectedSessionId}/resources`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setModalOpen(false);
      await fetchResources();
    } catch (err) {
      setFormError(err.message || 'Operation failed. Please check inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      const currentActive =
        item.isActiveDeck !== undefined ? item.isActiveDeck : item.isActive;
      await apiRequest(`/admin/resources/${item._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActiveDeck: !currentActive }),
      });
      await fetchResources();
    } catch (err) {
      alert(`Could not update resource status: ${err.message}`);
    }
  };

  const handleDeleteClick = (item) => {
    setResourceToDelete(item);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!resourceToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/resources/${resourceToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setResourceToDelete(null);
      await fetchResources();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Session Resources & Materials"
        description="Attach presentations, lesson plans, external references, and teaching guides to sessions."
        actionLabel={selectedSessionId ? 'Add Resource' : undefined}
        actionIcon="add"
        onAction={handleOpenCreate}
      />

      {/* Session Selection Bar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-gray-500 font-bold">
            Select Session:
          </span>
          <select
            value={selectedSessionId}
            onChange={(e) => setSelectedSessionId(e.target.value)}
            className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] cursor-pointer max-w-md"
          >
            {sessions.map((s) => (
              <option key={s._id} value={s._id}>
                Sess. {s.sessionNumber}: {s.title} ({s.status})
              </option>
            ))}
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

      {selectedSessionId && (
        <div className="mb-4">
          <SessionPresentationUploader
            sessionId={selectedSessionId}
            existingPresentation={sessionPresentation}
            onPresentationChange={setSessionPresentation}
            mode="inline"
          />
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading session resources..." />
      ) : resources.length === 0 ? (
        <EmptyState
          icon="attachment"
          title="No resources attached"
          description="Add teaching presentations, slide links, or teacher guides to this session."
          actionLabel="Add Resource"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Order</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">URL / Reference</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {resources.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-semibold text-gray-500">
                      #{item.order ?? 0}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#292929]">
                      <div>{item.title}</div>
                      {item.description && (
                        <div className="text-[11px] text-gray-500 mt-0.5 truncate max-w-xs font-normal">
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-gray-100 text-gray-700 capitalize">
                        {item.resourceType.replace('_', ' ')}
                      </span>
                      {item.slideCount > 0 && (
                        <span className="ml-1 text-[10px] text-gray-500">
                          ({item.slideCount} slides)
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-blue-600 max-w-xs truncate">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline flex items-center gap-1"
                      >
                        <span className="truncate">{item.url}</span>
                        <span className="material-symbols-outlined text-xs shrink-0">
                          open_in_new
                        </span>
                      </a>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge
                        isActive={
                          item.isActiveDeck !== undefined
                            ? item.isActiveDeck
                            : item.isActive
                        }
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          title={
                            (
                              item.isActiveDeck !== undefined
                                ? item.isActiveDeck
                                : item.isActive
                            )
                              ? 'Deactivate'
                              : 'Activate'
                          }
                          className={`p-1.5 rounded-lg transition-colors ${
                            (
                              item.isActiveDeck !== undefined
                                ? item.isActiveDeck
                                : item.isActive
                            )
                              ? 'text-emerald-700 hover:bg-emerald-50'
                              : 'text-gray-400 hover:bg-gray-100'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">
                            {(
                              item.isActiveDeck !== undefined
                                ? item.isActiveDeck
                                : item.isActive
                            )
                              ? 'toggle_on'
                              : 'toggle_off'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          title="Edit Resource"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#FFDDB0]/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item)}
                          title="Delete Resource"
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
        title={editingResource ? 'Edit Resource' : 'Attach New Resource'}
        description="Provide a link to a presentation, lesson plan document, or external reference"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Resource Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Chapter 4 Slide Deck (Google Slides)"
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
                Resource Type
              </label>
              <select
                value={formData.resourceType}
                onChange={(e) =>
                  setFormData({ ...formData, resourceType: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              >
                <option value="presentation">Presentation</option>
                <option value="lesson_plan">Lesson Plan</option>
                <option value="external_link">External Link</option>
                <option value="attachment">Attachment</option>
              </select>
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
              Resource URL <span className="text-red-500">*</span>
            </label>
            <input
              type="url"
              required
              placeholder="https://slides.google.com/... or https://..."
              value={formData.url}
              onChange={(e) =>
                setFormData({ ...formData, url: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          {formData.resourceType === 'presentation' && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Slide Count
              </label>
              <input
                type="number"
                min={1}
                value={formData.slideCount}
                onChange={(e) =>
                  setFormData({ ...formData, slideCount: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              placeholder="Optional notes or teacher instructions"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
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
              <span>
                {editingResource ? 'Save Changes' : 'Attach Resource'}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Session Resource"
        message={`Are you sure you want to remove "${resourceToDelete?.title}" from this session?`}
        confirmText="Delete Resource"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
