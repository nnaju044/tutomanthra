import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../services/api.js';

export default function TeacherSessionSelection({
  boardName,
  className,
  subjectName,
  chapterId,
  chapterName,
  onBackToBoards,
  onBackToClasses,
  onBackToSubjects,
  onBackToChapters,
  onSelectSession,
}) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSessions = useCallback(async () => {
    if (!chapterId) {
      setSessions([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await apiRequest(`/chapters/${chapterId}/sessions`);
      setSessions(res?.data?.sessions || []);
    } catch (err) {
      setError(err.message || 'Could not load sessions for this chapter.');
    } finally {
      setLoading(false);
    }
  }, [chapterId]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const displayBoard = boardName || 'Board';
  const displayClass = className || 'Class';
  const displaySubject = subjectName || 'Subject';
  const displayChapter = chapterName || 'Chapter';

  return (
    <div className="bg-white/80 rounded-3xl border border-[#FFDDB0]/70 p-6 sm:p-8 shadow-xs space-y-8">
      {/* Breadcrumb & Heading */}
      <div className="space-y-3">
        <nav
          aria-label="Breadcrumb"
          className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFCE1] border border-[#FFDDB0] text-[11px] font-bold text-[#292929] max-w-full"
        >
          <button
            type="button"
            onClick={onBackToBoards}
            className="hover:underline cursor-pointer text-gray-600 hover:text-[#292929]"
          >
            Boards
          </button>
          <span className="text-gray-400">&gt;</span>
          <button
            type="button"
            onClick={onBackToClasses}
            className="hover:underline cursor-pointer text-gray-600 hover:text-[#292929] truncate max-w-[100px]"
          >
            {displayBoard}
          </button>
          <span className="text-gray-400">&gt;</span>
          <button
            type="button"
            onClick={onBackToSubjects}
            className="hover:underline cursor-pointer text-gray-600 hover:text-[#292929] truncate max-w-[100px]"
          >
            {displayClass}
          </button>
          <span className="text-gray-400">&gt;</span>
          <button
            type="button"
            onClick={onBackToChapters}
            className="hover:underline cursor-pointer text-gray-600 hover:text-[#292929] truncate max-w-[120px]"
          >
            {displaySubject}
          </button>
          <span className="text-gray-400">&gt;</span>
          <span className="px-2 py-0.5 rounded-full bg-[#FFDDB0]/70 text-[#292929] truncate max-w-[180px]">
            {displayChapter}
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#292929] tracking-tight">
              {displayChapter} — Sessions
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Choose a lesson session to launch the presenter workspace.
            </p>
          </div>

          {!loading && !error && (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#CFEBFF]/70 border border-[#CFEBFF] text-xs font-bold text-[#292929] shrink-0 self-start sm:self-auto">
              <span className="material-symbols-outlined text-base">
                co_present
              </span>
              <span>
                {sessions.length} Interactive Session
                {sessions.length === 1 ? '' : 's'} Ready
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-[#FFDDB0]/60 overflow-hidden shadow-xs animate-pulse flex flex-col justify-between"
            >
              <div className="h-36 bg-gray-100" />
              <div className="p-5 space-y-3">
                <div className="h-5 w-3/4 bg-gray-100 rounded" />
                <div className="h-3 w-1/2 bg-gray-100 rounded" />
                <div className="h-9 w-full bg-gray-100 rounded-xl mt-4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs font-medium">
            <span className="material-symbols-outlined text-xl shrink-0">
              error
            </span>
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadSessions}
            className="px-4 py-2 rounded-xl bg-white border border-red-200 hover:bg-red-100/60 text-red-800 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && sessions.length === 0 && (
        <div className="py-12 px-6 text-center rounded-2xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/70">
          <div className="w-12 h-12 rounded-2xl bg-[#FFDDB0]/50 text-[#292929] flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-2xl">
              co_present
            </span>
          </div>
          <h3 className="text-sm font-bold text-[#292929]">
            No published sessions are available for this chapter.
          </h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            Select another chapter or contact your curriculum administrator to
            publish sessions.
          </p>
        </div>
      )}

      {/* Session Card Grid */}
      {!loading && !error && sessions.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {sessions.map((sess, index) => {
            const sessionLabel = `Session ${String(sess.sessionNumber || index + 1).padStart(2, '0')}`;
            const hasLessonPlan = Boolean(sess.lessonPlanContent?.trim());

            return (
              <div
                key={sess._id || sess.id}
                className="bg-white rounded-2xl border border-[#FFDDB0]/80 hover:border-[#FFBE91] overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Clean Designed Preview Placeholder */}
                  <div className="relative h-36 bg-gradient-to-br from-[#FFFCE1] via-[#FFDDB0]/40 to-[#CFEBFF]/40 border-b border-[#FFDDB0]/50 flex items-center justify-center p-4">
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 border border-[#FFDDB0] text-[10px] font-bold font-mono text-[#292929] shadow-2xs">
                      {sessionLabel}
                    </span>
                    <div className="flex flex-col items-center text-center gap-1.5 text-gray-500">
                      <div className="w-10 h-10 rounded-xl bg-white/90 border border-[#FFDDB0] flex items-center justify-center text-[#292929]">
                        <span className="material-symbols-outlined text-xl">
                          slideshow
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-gray-600 line-clamp-1 max-w-[200px]">
                        {sess.title}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 space-y-3">
                    <h2 className="text-base font-extrabold text-[#292929] tracking-tight line-clamp-2">
                      {sessionLabel}: {sess.title}
                    </h2>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-600 font-medium">
                      {sess.durationMinutes > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-sm text-gray-400">
                            schedule
                          </span>
                          <span>{sess.durationMinutes} mins</span>
                        </span>
                      )}
                      {hasLessonPlan && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <span>•</span>
                          <span>Lesson Plan Included</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Action */}
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => onSelectSession?.(sess._id || sess.id)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] font-bold text-xs transition-all shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Open Lesson</span>
                    <span className="material-symbols-outlined text-sm">
                      arrow_forward
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
