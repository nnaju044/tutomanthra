import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';

export default function TeacherCurriculumBrowser({
  initialBoardId,
  initialClassId,
  initialSubjectId,
  initialChapterId,
  onSelectSession,
}) {
  // Navigation Hierarchy State
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState(initialBoardId || '');

  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');

  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');

  const [chapters, setChapters] = useState([]);
  const [selectedChapterId, setSelectedChapterId] = useState('');
  const [textbooks, setTextbooks] = useState([]);
  const [textbookLoading, setTextbookLoading] = useState(false);
  const [textbookError, setTextbookError] = useState(null);

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 1. Fetch active published boards
  useEffect(() => {
    async function loadBoards() {
      try {
        setLoading(true);
        setError(null);
        const res = await apiRequest('/boards');
        const list = res?.data?.boards || [];
        setBoards(list);
        if (list.length > 0) {
          const boardToSelect =
            initialBoardId && list.some((b) => b._id === initialBoardId)
              ? initialBoardId
              : list[0]._id;
          setSelectedBoardId(boardToSelect);
        }
      } catch (err) {
        setError(err.message || 'Failed to load boards.');
      } finally {
        setLoading(false);
      }
    }
    loadBoards();
  }, [initialBoardId]);

  // 2. Fetch active classes under selected board: GET /api/v1/boards/:boardId/classes
  useEffect(() => {
    if (!selectedBoardId) {
      setClasses([]);
      setSelectedClassId('');
      return;
    }
    async function loadClasses() {
      try {
        const res = await apiRequest(`/boards/${selectedBoardId}/classes`);
        const list = res?.data?.classes || [];
        setClasses(list);
        if (list.length > 0) {
          const classToSelect =
            initialClassId && list.some((c) => c._id === initialClassId)
              ? initialClassId
              : list[0]._id;
          setSelectedClassId(classToSelect);
        } else {
          setSelectedClassId('');
          setSubjects([]);
          setChapters([]);
          setSessions([]);
        }
      } catch (err) {
        console.error('Failed to load classes:', err);
      }
    }
    loadClasses();
  }, [selectedBoardId]);

  // 3. Fetch active subjects under selected class: GET /api/v1/classes/:classId/subjects
  useEffect(() => {
    if (!selectedClassId) {
      setSubjects([]);
      setSelectedSubjectId('');
      return;
    }
    async function loadSubjects() {
      try {
        const res = await apiRequest(`/classes/${selectedClassId}/subjects`);
        const list = res?.data?.subjects || [];
        setSubjects(list);
        if (list.length > 0) {
          const subjectToSelect =
            initialSubjectId && list.some((s) => s._id === initialSubjectId)
              ? initialSubjectId
              : list[0]._id;
          setSelectedSubjectId(subjectToSelect);
        } else {
          setSelectedSubjectId('');
          setChapters([]);
          setSessions([]);
        }
      } catch (err) {
        console.error('Failed to load subjects:', err);
      }
    }
    loadSubjects();
  }, [selectedClassId]);

  // 4. Fetch active chapters under selected subject: GET /api/v1/subjects/:subjectId/chapters
  useEffect(() => {
    if (!selectedSubjectId) {
      setChapters([]);
      setSelectedChapterId('');
      return;
    }
    async function loadChapters() {
      try {
        const res = await apiRequest(`/subjects/${selectedSubjectId}/chapters`);
        const list = res?.data?.chapters || [];
        setChapters(list);
        if (list.length > 0) {
          const chapterToSelect =
            initialChapterId && list.some((c) => c._id === initialChapterId)
              ? initialChapterId
              : list[0]._id;
          setSelectedChapterId(chapterToSelect);
        } else {
          setSelectedChapterId('');
          setSessions([]);
          setTextbooks([]);
        }
      } catch (err) {
        console.error('Failed to load chapters:', err);
      }
    }
    loadChapters();
  }, [selectedSubjectId]);

  const loadChapterTextbook = async (chapterId) => {
    if (!chapterId) {
      setTextbooks([]);
      return;
    }
    try {
      setTextbookLoading(true);
      setTextbookError(null);
      const res = await apiRequest(`/chapters/${chapterId}/textbooks`);
      setTextbooks(res?.data?.textbooks || []);
    } catch (err) {
      setTextbookError(err.message || 'Failed to load chapter textbook.');
      setTextbooks([]);
    } finally {
      setTextbookLoading(false);
    }
  };

  // 5. Fetch published sessions & chapter textbook under selected chapter
  useEffect(() => {
    if (!selectedChapterId) {
      setSessions([]);
      setTextbooks([]);
      return;
    }
    async function loadSessions() {
      try {
        setLoading(true);
        const res = await apiRequest(`/chapters/${selectedChapterId}/sessions`);
        setSessions(res?.data?.sessions || []);
      } catch (err) {
        console.error('Failed to load published sessions:', err);
      } finally {
        setLoading(false);
      }
    }
    loadSessions();
    loadChapterTextbook(selectedChapterId);
  }, [selectedChapterId]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Published Curriculum Explorer"
        description="Browse the academic hierarchy (Board → Class → Subject → Chapter → Session) to inspect teaching trajectories and launch live classrooms."
      />

      {/* Curriculum Hierarchy Filter Toolbar */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-5 shadow-xs space-y-4">
        <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">
          Curriculum Navigation Path
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Board Selector */}
          <div>
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              1. Educational Board
            </label>
            <select
              value={selectedBoardId}
              onChange={(e) => setSelectedBoardId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] cursor-pointer"
            >
              {boards.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </div>

          {/* Class Grade Selector */}
          <div>
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              2. Class Grade
            </label>
            <select
              value={selectedClassId}
              disabled={classes.length === 0}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] disabled:opacity-50 cursor-pointer"
            >
              {classes.length === 0 ? (
                <option value="">No classes found</option>
              ) : (
                classes.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.displayName} (Grade {c.gradeNumber})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Subject Selector */}
          <div>
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              3. Academic Subject
            </label>
            <select
              value={selectedSubjectId}
              disabled={subjects.length === 0}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] disabled:opacity-50 cursor-pointer"
            >
              {subjects.length === 0 ? (
                <option value="">No subjects found</option>
              ) : (
                subjects.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.code})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Chapter Selector */}
          <div>
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              4. Syllabus Chapter
            </label>
            <select
              value={selectedChapterId}
              disabled={chapters.length === 0}
              onChange={(e) => setSelectedChapterId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs font-bold text-[#292929] focus:outline-none focus:border-[#FFBE91] disabled:opacity-50 cursor-pointer"
            >
              {chapters.length === 0 ? (
                <option value="">No chapters found</option>
              ) : (
                chapters.map((ch) => (
                  <option key={ch._id} value={ch._id}>
                    Ch. {ch.chapterNumber}: {ch.title}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Chapter Textbook Section */}
      {selectedChapterId && (
        <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#292929] flex items-center gap-2">
              <span className="material-symbols-outlined text-lg text-[#292929]">
                picture_as_pdf
              </span>
              <span>Chapter Textbook</span>
            </h3>
          </div>

          {textbookLoading ? (
            <div className="text-xs text-gray-500 py-2">
              Loading chapter textbook...
            </div>
          ) : textbookError ? (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between gap-2">
              <span>{textbookError}</span>
              <button
                type="button"
                onClick={() => loadChapterTextbook(selectedChapterId)}
                className="px-3 py-1 rounded-lg bg-white border border-red-200 font-bold text-red-800 cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : textbooks.length === 0 ? (
            <div className="text-xs text-gray-500 py-2">
              No textbook is currently published for this chapter.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {textbooks.map((tb) => (
                <div
                  key={tb._id}
                  className="p-3.5 rounded-2xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/70 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-[#292929] truncate">
                      {tb.title}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-0.5 truncate">
                      {[tb.publisher, tb.language, tb.academicYear]
                        .filter(Boolean)
                        .join(' • ') || tb.originalFileName}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await apiRequest(
                            `/textbooks/${tb._id}/access-url?download=false`,
                          );
                          if (res?.data?.url) {
                            window.open(
                              res.data.url,
                              '_blank',
                              'noopener,noreferrer',
                            );
                          }
                        } catch (err) {
                          alert(`Could not open textbook: ${err.message}`);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-[#292929] hover:bg-black text-white text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      Open PDF
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await apiRequest(
                            `/textbooks/${tb._id}/access-url?download=true`,
                          );
                          if (res?.data?.url) {
                            window.open(
                              res.data.url,
                              '_blank',
                              'noopener,noreferrer',
                            );
                          }
                        } catch (err) {
                          alert(`Could not download textbook: ${err.message}`);
                        }
                      }}
                      title="Download PDF"
                      className="p-1.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm">
                        download
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Sessions List */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading published sessions..." />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon="co_present"
          title="No published sessions in this chapter"
          description="Select another chapter or check with your curriculum administrator to publish lesson sessions."
        />
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-sm font-bold text-[#292929]">
              Available Teaching Sessions ({sessions.length})
            </h3>
            {(() => {
              const activeChap = chapters.find(
                (c) => c._id === selectedChapterId,
              );
              if (activeChap?.textbookId) {
                return (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await apiRequest(
                          `/textbooks/${activeChap.textbookId}/access-url?download=false`,
                        );
                        if (res?.data?.url) {
                          const pageSuffix = activeChap.startPage
                            ? `#page=${activeChap.startPage}`
                            : '';
                          window.open(
                            `${res.data.url}${pageSuffix}`,
                            '_blank',
                            'noopener,noreferrer',
                          );
                        }
                      } catch (err) {
                        alert(
                          `Could not open chapter textbook: ${err.message}`,
                        );
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#CFEBFF]/60 hover:bg-[#CFEBFF] text-[#292929] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">
                      menu_book
                    </span>
                    <span>
                      Open Chapter Pages
                      {activeChap.startPage
                        ? ` (pp. ${activeChap.startPage}${activeChap.endPage ? `–${activeChap.endPage}` : ''})`
                        : ''}
                    </span>
                  </button>
                );
              }
              return (
                <span className="text-xs text-gray-500 font-medium">
                  Published & Ready
                </span>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sessions.map((sess) => (
              <div
                key={sess._id}
                className="bg-white rounded-2xl border border-[#FFDDB0]/80 p-5 shadow-xs hover:border-[#FFBE91] hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#FFFCE1] border border-[#FFDDB0] text-gray-700">
                      Session {sess.sessionNumber}
                    </span>
                    <span className="capitalize px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {sess.difficulty || 'medium'}
                    </span>
                  </div>

                  <h4 className="font-bold text-[#292929] text-base group-hover:text-black">
                    {sess.title}
                  </h4>

                  <div className="flex items-center gap-4 text-xs text-gray-500 mt-2 font-medium">
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm text-gray-400">
                        schedule
                      </span>
                      <span>{sess.durationMinutes} mins</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm text-gray-400">
                        timeline
                      </span>
                      <span>{sess.trajectoryPhases?.length || 0} Phases</span>
                    </span>
                  </div>

                  {/* Phases Preview Tags */}
                  {sess.trajectoryPhases?.length > 0 && (
                    <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                      {sess.trajectoryPhases.map((p, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-50 text-gray-600 border border-gray-200 capitalize"
                        >
                          {p.phaseNumber}. {p.type}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onSelectSession?.(sess._id)}
                    className="w-full py-2 rounded-xl bg-[#CFEBFF] hover:bg-[#CFEBFF]/80 text-[#292929] font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">
                      visibility
                    </span>
                    <span>Review Session & Trajectory</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
