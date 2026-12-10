import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import SessionPresentationUploader from '../components/common/SessionPresentationUploader.jsx';
import { uploadSessionPresentation } from '../services/presentation-upload.service.js';

export default function SessionsPage({ initialChapterId, onNavigate }) {
  const [chapters, setChapters] = useState([]);
  const [selectedChapterId, setSelectedChapterId] = useState(
    initialChapterId || '',
  );
  const [pendingPresentationFile, setPendingPresentationFile] = useState(null);
  const [editingPresentation, setEditingPresentation] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal & Form State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState(null);
  const [formData, setFormData] = useState({
    chapterId: '',
    sessionNumber: 1,
    title: '',
    durationMinutes: 45,
    difficulty: 'Medium',
    status: 'draft',
    order: 0,
    learningObjectivesText: '',
    lessonPlanContent: '',
    meetingUrl: '',
    trajectoryPhases: [
      {
        phaseNumber: 1,
        title: 'Introduction & Warm-up',
        type: 'discussion',
        durationMinutes: 10,
        description: 'Hook and concept introduction',
      },
    ],
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Deletion State
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Resources / Game sub-modal state
  const [activeSessionForDetail, setActiveSessionForDetail] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  // Load Chapters for selection
  useEffect(() => {
    async function loadChapters() {
      try {
        const res = await apiRequest('/admin/chapters?limit=100');
        const list = res?.data?.chapters || [];
        setChapters(list);
        if (list.length > 0 && !selectedChapterId) {
          setSelectedChapterId(list[0]._id);
        }
      } catch (err) {
        console.error('Failed to load chapters:', err);
      }
    }
    loadChapters();
  }, []);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      setError(null);
      let query = `?limit=100`;
      if (selectedChapterId) query += `&chapterId=${selectedChapterId}`;
      if (search.trim())
        query += `&search=${encodeURIComponent(search.trim())}`;
      if (statusFilter !== 'all') query += `&status=${statusFilter}`;

      const res = await apiRequest(`/admin/sessions${query}`);
      setSessions(res?.data?.sessions || []);
    } catch (err) {
      setError(err.message || 'Failed to load sessions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [selectedChapterId, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchSessions();
  };

  const handleOpenCreate = () => {
    setEditingSession(null);
    setFormData({
      chapterId: selectedChapterId || (chapters[0] ? chapters[0]._id : ''),
      sessionNumber: sessions.length + 1,
      title: '',
      durationMinutes: 45,
      difficulty: 'Medium',
      status: 'draft',
      order: sessions.length,
      learningObjectivesText: '',
      lessonPlanContent: '',
      meetingUrl: '',
      trajectoryPhases: [
        {
          phaseNumber: 1,
          title: 'Introduction & Warm-up',
          type: 'discussion',
          durationMinutes: 10,
          description: 'Concept review and warmup',
        },
        {
          phaseNumber: 2,
          title: 'Interactive Practice',
          type: 'game',
          durationMinutes: 20,
          description: 'Classroom game engagement',
        },
        {
          phaseNumber: 3,
          title: 'Wrap-up & Assessment',
          type: 'assessment',
          durationMinutes: 15,
          description: 'Exit ticket and reflection',
        },
      ],
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingSession(item);
    setFormData({
      chapterId: item.chapterId?._id || item.chapterId,
      sessionNumber: item.sessionNumber,
      title: item.title,
      durationMinutes: item.durationMinutes || 45,
      difficulty: item.difficulty || 'Medium',
      status: item.status || 'draft',
      order: item.order || 0,
      learningObjectivesText: Array.isArray(item.learningObjectives)
        ? item.learningObjectives.join('\n')
        : '',
      lessonPlanContent: item.lessonPlanContent || '',
      meetingUrl: item.meetingUrl || '',
      trajectoryPhases: item.trajectoryPhases?.length
        ? item.trajectoryPhases
        : [
            {
              phaseNumber: 1,
              title: 'Phase 1',
              type: 'discussion',
              durationMinutes: 15,
              description: '',
            },
          ],
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleAddPhase = () => {
    const nextNumber = formData.trajectoryPhases.length + 1;
    setFormData({
      ...formData,
      trajectoryPhases: [
        ...formData.trajectoryPhases,
        {
          phaseNumber: nextNumber,
          title: `Phase ${nextNumber}`,
          type: 'discussion',
          durationMinutes: 15,
          description: '',
        },
      ],
    });
  };

  const handleRemovePhase = (index) => {
    if (formData.trajectoryPhases.length <= 1) return;
    const updated = formData.trajectoryPhases
      .filter((_, i) => i !== index)
      .map((p, idx) => ({ ...p, phaseNumber: idx + 1 }));
    setFormData({ ...formData, trajectoryPhases: updated });
  };

  const handlePhaseChange = (index, field, value) => {
    const updated = [...formData.trajectoryPhases];
    updated[index] = { ...updated[index], [field]: value };
    setFormData({ ...formData, trajectoryPhases: updated });
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const learningObjectives = formData.learningObjectivesText
        ? formData.learningObjectivesText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const trajectoryPhases = (() => {
        let elapsedMinutes = 0;
        return formData.trajectoryPhases.map((p) => {
          const duration = Number(p.durationMinutes) || 15;
          const startMin = elapsedMinutes;
          elapsedMinutes += duration;
          const computedTimeRange = `${startMin}-${elapsedMinutes} min`;
          const title = p.title?.trim() || `Phase ${p.phaseNumber}`;
          return {
            phaseNumber: Number(p.phaseNumber),
            timeRange: p.timeRange?.trim() || computedTimeRange,
            title,
            type: p.type,
            durationMinutes: duration,
            description: p.description?.trim() || title || 'Phase activity',
            ...(p.teacherCue ? { teacherCue: p.teacherCue } : {}),
            ...(p.stageTrigger ? { stageTrigger: p.stageTrigger } : {}),
          };
        });
      })();

      const sessionDuration = Number(formData.durationMinutes) || 0;
      const totalPhaseDuration = trajectoryPhases.reduce(
        (sum, p) => sum + p.durationMinutes,
        0,
      );
      if (sessionDuration > 0 && totalPhaseDuration > sessionDuration) {
        setFormError(
          `Total trajectory phase duration (${totalPhaseDuration} min) cannot exceed session duration (${sessionDuration} min).`,
        );
        setSubmitting(false);
        return;
      }

      const payload = {
        title: formData.title.trim(),
        sessionNumber: Number(formData.sessionNumber),
        durationMinutes: Number(formData.durationMinutes),
        difficulty: formData.difficulty,
        status: formData.status,
        order: Number(formData.order),
        learningObjectives,
        lessonPlanContent: formData.lessonPlanContent.trim(),
        meetingUrl: formData.meetingUrl.trim(),
        trajectoryPhases,
      };

      if (editingSession) {
        await apiRequest(`/admin/sessions/${editingSession._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        const createRes = await apiRequest('/admin/sessions', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            chapterId: formData.chapterId,
          }),
        });
        const createdSession = createRes.data?.session;
        if (pendingPresentationFile && createdSession?._id) {
          try {
            const uploaded = await uploadSessionPresentation(
              createdSession._id,
              pendingPresentationFile,
            );
            setPendingPresentationFile(null);
            setEditingPresentation(uploaded);
          } catch (uploadErr) {
            setEditingSession(createdSession);
            setFormError(
              `Session created, but presentation upload failed: ${uploadErr.message}. You can retry uploading below.`,
            );
            await fetchSessions();
            return;
          }
        }
      }

      setModalOpen(false);
      await fetchSessions();
    } catch (err) {
      setFormError(err.message || 'Operation failed. Please check inputs.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (item, newStatus) => {
    try {
      await apiRequest(`/admin/sessions/${item._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      });
      await fetchSessions();
    } catch (err) {
      alert(`Could not update status: ${err.message}`);
    }
  };

  const handleDeleteClick = (item) => {
    setSessionToDelete(item);
    setDeleteConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!sessionToDelete) return;
    try {
      setDeleting(true);
      await apiRequest(`/admin/sessions/${sessionToDelete._id}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setSessionToDelete(null);
      await fetchSessions();
    } catch (err) {
      alert(`Deletion blocked: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Session Management"
        description="Design lesson plans, teaching trajectories, and interactive phases."
        actionLabel="Create Session"
        actionIcon="add"
        onAction={handleOpenCreate}
      />

      {/* Filter and Chapter Selection Bar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-bold">Chapter:</span>
            <select
              value={selectedChapterId}
              onChange={(e) => setSelectedChapterId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] cursor-pointer max-w-xs"
            >
              <option value="">All Chapters</option>
              {chapters.map((c) => (
                <option key={c._id} value={c._id}>
                  Ch. {c.chapterNumber}: {c.title}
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
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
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
              placeholder="Search session title..."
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
        <LoadingState message="Loading teaching sessions..." />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon="co_present"
          title="No sessions found"
          description="Create structured lesson sessions under this chapter to assign teaching trajectory phases, slides, and games."
          actionLabel="Create Session"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Session #</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4">Duration & Level</th>
                  <th className="py-3.5 px-4">Teaching Phases</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {sessions.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-700">
                      Sess. {item.sessionNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-[#292929]">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        {item.chapterId?.title
                          ? `Ch: ${item.chapterId.title}`
                          : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-gray-700">
                          {item.durationMinutes}m
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-bold text-gray-600 capitalize">
                          {item.difficulty || 'medium'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap max-w-xs">
                        {item.trajectoryPhases?.map((p, idx) => (
                          <span
                            key={idx}
                            title={`${p.title} (${p.durationMinutes}m)`}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              p.type === 'game'
                                ? 'bg-amber-100 text-amber-900 border-amber-200'
                                : p.type === 'assessment'
                                  ? 'bg-purple-100 text-purple-900 border-purple-200'
                                  : 'bg-[#CFEBFF] text-[#292929] border-[#CFEBFF]'
                            }`}
                          >
                            {p.phaseNumber}. {p.type}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Status transition dropdown / toggle */}
                        {item.status === 'draft' ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(item, 'published')
                            }
                            title="Publish Session"
                            className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-[11px] transition-colors"
                          >
                            Publish
                          </button>
                        ) : item.status === 'published' ? (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item, 'archived')}
                            title="Archive Session"
                            className="px-2 py-1 rounded bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-[11px] transition-colors"
                          >
                            Archive
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(item, 'draft')}
                            title="Revert to Draft"
                            className="px-2 py-1 rounded bg-gray-100 text-gray-700 hover:bg-gray-200 font-bold text-[11px] transition-colors"
                          >
                            Revert
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (onNavigate) {
                              onNavigate('resources', { sessionId: item._id });
                            }
                          }}
                          title="Manage Session Resources (Presentation & Materials)"
                          className="px-2 py-1 rounded bg-[#CFEBFF]/60 hover:bg-[#CFEBFF] text-[#292929] font-bold text-[11px] transition-colors flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-xs">
                            attachment
                          </span>
                          <span>Materials</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSessionForDetail(item);
                            setDetailModalOpen(true);
                          }}
                          title="View Trajectory Details"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#CFEBFF]/50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            visibility
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          title="Edit Session"
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#292929] hover:bg-[#FFDDB0]/40 transition-colors"
                        >
                          <span className="material-symbols-outlined text-base">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClick(item)}
                          title="Delete Session"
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

      {/* Create / Edit Session Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSession ? 'Edit Session' : 'Create Teaching Session'}
        description={
          editingSession
            ? `Update trajectory phases and lesson metadata for "${editingSession.title}"`
            : 'Configure teaching sequence, difficulty, and trajectory phases'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Chapter <span className="text-red-500">*</span>
            </label>
            <select
              disabled={!!editingSession}
              value={formData.chapterId}
              onChange={(e) =>
                setFormData({ ...formData, chapterId: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-semibold disabled:opacity-60 focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            >
              <option value="">Select Chapter</option>
              {chapters.map((c) => (
                <option key={c._id} value={c._id}>
                  Ch. {c.chapterNumber}: {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Session Number <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                required
                value={formData.sessionNumber}
                onChange={(e) =>
                  setFormData({ ...formData, sessionNumber: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Duration (Minutes)
              </label>
              <input
                type="number"
                min={10}
                max={180}
                required
                value={formData.durationMinutes}
                onChange={(e) =>
                  setFormData({ ...formData, durationMinutes: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Session Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Solving Systems of Equations graphically"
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
                Difficulty
              </label>
              <select
                value={formData.difficulty}
                onChange={(e) =>
                  setFormData({ ...formData, difficulty: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Publication Status
              </label>
              <select
                value={formData.status}
                onChange={(e) =>
                  setFormData({ ...formData, status: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Learning Objectives (one per line)
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Master factoring of trinomials&#10;Identify roots geometrically"
              value={formData.learningObjectivesText}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  learningObjectivesText: e.target.value,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Lesson Plan & Teacher Instructions (Markdown / Outline)
            </label>
            <textarea
              rows={4}
              placeholder="Enter structured lesson plan, key questions, pedagogical tips, and teacher cues for this session..."
              value={formData.lessonPlanContent}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  lessonPlanContent: e.target.value,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91] font-mono text-[11px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Google Meet / Class Video URL (Optional)
            </label>
            <input
              type="url"
              placeholder="https://meet.google.com/xxx-yyyy-zzz"
              value={formData.meetingUrl}
              onChange={(e) =>
                setFormData({ ...formData, meetingUrl: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
            <p className="text-[10px] text-gray-400 mt-1">
              Provide only if a Google Meet link has already been generated for
              this class.
            </p>
          </div>

          {/* Teaching Trajectory Phases */}
          <div className="pt-2">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <span className="text-xs font-bold text-gray-800">
                Trajectory Phases ({formData.trajectoryPhases.length})
              </span>
              <button
                type="button"
                onClick={handleAddPhase}
                className="px-2.5 py-1 rounded-lg bg-[#FFDDB0]/60 hover:bg-[#FFDDB0] text-[#292929] text-[11px] font-bold transition-colors inline-flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-sm">add</span>
                <span>Add Phase</span>
              </button>
            </div>

            <div className="space-y-3 mt-3 max-h-56 overflow-y-auto pr-1">
              {formData.trajectoryPhases.map((phase, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-2 relative"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono font-bold text-gray-600">
                      Phase #{phase.phaseNumber}
                    </span>
                    {formData.trajectoryPhases.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePhase(idx)}
                        className="text-gray-400 hover:text-red-600 transition-colors"
                      >
                        <span className="material-symbols-outlined text-base">
                          delete
                        </span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        placeholder="Phase title"
                        value={phase.title}
                        onChange={(e) =>
                          handlePhaseChange(idx, 'title', e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs focus:outline-none focus:border-[#FFBE91]"
                      />
                    </div>
                    <div>
                      <select
                        value={phase.type}
                        onChange={(e) =>
                          handlePhaseChange(idx, 'type', e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs focus:outline-none focus:border-[#FFBE91]"
                      >
                        <option value="discussion">Discussion</option>
                        <option value="whiteboard">Whiteboard</option>
                        <option value="game">Game</option>
                        <option value="assessment">Assessment</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <SessionPresentationUploader
            sessionId={editingSession?._id}
            existingPresentation={
              editingPresentation ?? editingSession?.presentation ?? null
            }
            selectedFile={pendingPresentationFile}
            onSelectFile={setPendingPresentationFile}
            onPresentationChange={(updated) => setEditingPresentation(updated)}
            mode={editingSession ? 'inline' : 'deferred'}
          />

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
              <span>{editingSession ? 'Save Changes' : 'Create Session'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Trajectory Details View Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={activeSessionForDetail?.title || 'Session Details'}
        description={`Sess. ${activeSessionForDetail?.sessionNumber} • ${activeSessionForDetail?.durationMinutes} minutes • ${activeSessionForDetail?.difficulty} difficulty`}
      >
        <div className="space-y-4 text-xs">
          {activeSessionForDetail?.learningObjectives?.length > 0 && (
            <div>
              <h4 className="font-bold text-[#292929] mb-1.5 uppercase text-[11px] tracking-wide text-gray-500">
                Learning Objectives
              </h4>
              <ul className="list-disc list-inside space-y-1 text-gray-700 bg-[#FFFCE1]/50 p-3 rounded-xl border border-[#FFDDB0]">
                {activeSessionForDetail.learningObjectives.map((obj, i) => (
                  <li key={i}>{obj}</li>
                ))}
              </ul>
            </div>
          )}

          {activeSessionForDetail?.lessonPlanContent && (
            <div>
              <h4 className="font-bold text-[#292929] mb-1.5 uppercase text-[11px] tracking-wide text-gray-500">
                Lesson Plan / Teaching Notes
              </h4>
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 whitespace-pre-wrap font-mono text-[11px] leading-relaxed">
                {activeSessionForDetail.lessonPlanContent}
              </div>
            </div>
          )}

          {activeSessionForDetail?.meetingUrl && (
            <div>
              <h4 className="font-bold text-[#292929] mb-1 uppercase text-[11px] tracking-wide text-gray-500">
                Classroom Google Meet URL
              </h4>
              <a
                href={activeSessionForDetail.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline inline-flex items-center gap-1 font-semibold"
              >
                <span>{activeSessionForDetail.meetingUrl}</span>
                <span className="material-symbols-outlined text-xs">
                  open_in_new
                </span>
              </a>
            </div>
          )}

          <div>
            <h4 className="font-bold text-[#292929] mb-2 uppercase text-[11px] tracking-wide text-gray-500">
              Teaching Trajectory Phases
            </h4>
            <div className="space-y-2">
              {activeSessionForDetail?.trajectoryPhases?.map((p, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/70 flex items-start justify-between"
                >
                  <div>
                    <div className="font-bold text-[#292929] flex items-center gap-2">
                      <span>#{p.phaseNumber}</span>
                      <span>{p.title}</span>
                      <span className="capitalize px-1.5 py-0.5 rounded text-[10px] bg-white border border-[#FFDDB0] font-semibold">
                        {p.type}
                      </span>
                    </div>
                    {p.description && (
                      <p className="text-gray-600 mt-1 leading-relaxed">
                        {p.description}
                      </p>
                    )}
                  </div>
                  <span className="font-mono font-bold text-gray-600 shrink-0">
                    {p.durationMinutes}m
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Session"
        message={`Are you sure you want to delete "${sessionToDelete?.title}"? Deletion is blocked if dependent resources or game assignments exist.`}
        confirmText="Delete Session"
        isDestructive={true}
        loading={deleting}
      />
    </div>
  );
}
