import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../services/api.js';

const TILE_COLORS = [
  'bg-[#FFBE91]/45 text-[#292929]',
  'bg-[#CFEBFF]/75 text-[#292929]',
  'bg-[#FFDDB0]/70 text-[#292929]',
];

export default function TeacherSubjectSelection({
  boardId,
  boardName,
  classId,
  className,
  onBackToBoards,
  onBackToClasses,
  onSelectSubject,
}) {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSubjects = useCallback(async () => {
    if (!classId) {
      setSubjects([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const res = await apiRequest(`/classes/${classId}/subjects`);
      setSubjects(res?.data?.subjects || []);
    } catch (err) {
      setError(err.message || 'Could not load subjects for this class.');
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const displayBoard = boardName || 'Board';
  const displayClass = className || 'Class';
  const contextBadge =
    boardName && className ? `${boardName} • ${className}` : className || '';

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
            className="hover:underline cursor-pointer text-gray-600 hover:text-[#292929] truncate max-w-[140px]"
          >
            {displayBoard}
          </button>
          <span className="text-gray-400">&gt;</span>
          <span className="px-2 py-0.5 rounded-full bg-[#FFDDB0]/70 text-[#292929] truncate">
            {displayClass}
          </span>
        </nav>

        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#292929] tracking-tight">
            {displayClass} Subjects
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Select a subject to explore chapters and lesson sessions.
          </p>
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-[#FFDDB0]/60 p-6 shadow-xs animate-pulse flex flex-col justify-between min-h-[195px]"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="w-11 h-11 rounded-xl bg-gray-100" />
                  <div className="w-5 h-5 rounded bg-gray-100" />
                </div>
                <div className="h-5 w-2/3 bg-gray-100 rounded" />
              </div>
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                <div className="h-3 w-24 bg-gray-100 rounded" />
                <div className="h-5 w-16 rounded-full bg-gray-100" />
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
            onClick={loadSubjects}
            className="px-4 py-2 rounded-xl bg-white border border-red-200 hover:bg-red-100/60 text-red-800 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && subjects.length === 0 && (
        <div className="py-12 px-6 text-center rounded-2xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/70">
          <div className="w-12 h-12 rounded-2xl bg-[#FFDDB0]/50 text-[#292929] flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-2xl">
              menu_book
            </span>
          </div>
          <h3 className="text-sm font-bold text-[#292929]">
            No subjects are available for the selected class.
          </h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            Select another grade level or contact your curriculum administrator.
          </p>
        </div>
      )}

      {/* Subject Card Grid */}
      {!loading && !error && subjects.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjects.map((subj, index) => {
            const tileColor = TILE_COLORS[index % TILE_COLORS.length];
            return (
              <button
                key={subj._id || subj.id}
                type="button"
                onClick={() =>
                  onSelectSubject?.({
                    boardId,
                    classId,
                    subjectId: subj._id || subj.id,
                    subjectName: subj.name,
                  })
                }
                className="text-left bg-white rounded-2xl border border-[#FFDDB0]/80 hover:border-[#FFBE91] focus:outline-none focus:ring-2 focus:ring-[#FFBE91] p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between min-h-[195px] group cursor-pointer"
              >
                <div className="space-y-4 w-full">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tileColor}`}
                    >
                      <span className="material-symbols-outlined text-xl">
                        {subj.icon || 'menu_book'}
                      </span>
                    </div>
                    <span className="material-symbols-outlined text-lg text-gray-400 group-hover:text-[#292929] group-hover:translate-x-0.5 transition-all">
                      arrow_forward
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg font-extrabold text-[#292929] group-hover:text-black tracking-tight">
                      {subj.name}
                    </h2>
                    {subj.code && (
                      <span className="inline-block mt-1 text-[11px] font-mono font-semibold text-gray-500">
                        {subj.code}
                      </span>
                    )}
                  </div>
                </div>

                <div className="w-full pt-4 mt-5 border-t border-gray-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#9A4D1B] group-hover:text-[#292929] transition-colors">
                    Explore Subject
                  </span>
                  {contextBadge && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FFFCE1] border border-[#FFDDB0] text-[10px] font-bold text-[#292929] truncate max-w-[140px]">
                      {contextBadge}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
