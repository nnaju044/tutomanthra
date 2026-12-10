import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../services/api.js';

const TILE_COLORS = [
  'bg-[#FFBE91]/45 text-[#292929]',
  'bg-[#FFDDB0]/70 text-[#292929]',
  'bg-[#CFEBFF]/75 text-[#292929]',
];

export default function TeacherClassSelection({
  boardId,
  boardName: initialBoardName,
  onBack,
  onSelectClass,
}) {
  const [boardName, setBoardName] = useState(initialBoardName || '');
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadClasses = useCallback(async () => {
    if (!boardId) {
      setClasses([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const [classesRes, boardsRes] = await Promise.allSettled([
        apiRequest(`/boards/${boardId}/classes`),
        !initialBoardName ? apiRequest('/boards') : Promise.resolve(null),
      ]);

      if (classesRes.status === 'fulfilled') {
        setClasses(classesRes.value?.data?.classes || []);
      } else {
        throw new Error(
          classesRes.reason?.message ||
            'Failed to load classes for this board.',
        );
      }

      if (
        !initialBoardName &&
        boardsRes.status === 'fulfilled' &&
        boardsRes.value?.data?.boards
      ) {
        const found = boardsRes.value.data.boards.find(
          (b) => (b._id || b.id) === boardId,
        );
        if (found?.name) {
          setBoardName(found.name);
        }
      }
    } catch (err) {
      setError(err.message || 'Could not load classes.');
    } finally {
      setLoading(false);
    }
  }, [boardId, initialBoardName]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const displayBoardName = boardName || 'Board';

  return (
    <div className="bg-white/80 rounded-3xl border border-[#FFDDB0]/70 p-6 sm:p-8 shadow-xs space-y-8">
      {/* Breadcrumb & Heading */}
      <div className="space-y-3">
        <nav
          aria-label="Breadcrumb"
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFCE1] border border-[#FFDDB0] text-[11px] font-bold text-[#292929] max-w-full overflow-hidden"
        >
          <button
            type="button"
            onClick={onBack}
            className="hover:underline cursor-pointer text-gray-600 hover:text-[#292929]"
          >
            Boards
          </button>
          <span className="text-gray-400">/</span>
          <span className="px-2 py-0.5 rounded-full bg-[#FFDDB0]/70 text-[#292929] truncate">
            {displayBoardName}
          </span>
        </nav>

        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#292929] tracking-tight">
            {displayBoardName} Classes
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Choose a grade level to view available subjects.
          </p>
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-[#FFDDB0]/60 p-5 shadow-xs animate-pulse flex flex-col justify-between min-h-[180px]"
            >
              <div className="space-y-4">
                <div className="w-11 h-11 rounded-xl bg-gray-100" />
                <div className="h-5 w-1/2 bg-gray-100 rounded" />
              </div>
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                <div className="h-3 w-20 bg-gray-100 rounded" />
                <div className="w-5 h-5 rounded bg-gray-100" />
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
            onClick={loadClasses}
            className="px-4 py-2 rounded-xl bg-white border border-red-200 hover:bg-red-100/60 text-red-800 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && classes.length === 0 && (
        <div className="py-12 px-6 text-center rounded-2xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/70">
          <div className="w-12 h-12 rounded-2xl bg-[#FFDDB0]/50 text-[#292929] flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-2xl">school</span>
          </div>
          <h3 className="text-sm font-bold text-[#292929]">
            No classes are currently available for this board.
          </h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            Select another education board or contact your curriculum
            administrator.
          </p>
        </div>
      )}

      {/* Class Card Grid */}
      {!loading && !error && classes.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {classes.map((cls, index) => {
            const tileColor = TILE_COLORS[index % TILE_COLORS.length];
            const tileLabel =
              cls.gradeNumber !== undefined && cls.gradeNumber !== null
                ? cls.gradeNumber
                : cls.displayName?.slice(0, 2) || '?';
            return (
              <button
                key={cls._id || cls.id}
                type="button"
                onClick={() =>
                  onSelectClass?.({
                    classId: cls._id || cls.id,
                    className: cls.displayName,
                  })
                }
                className="text-left bg-white rounded-2xl border border-[#FFDDB0]/80 hover:border-[#FFBE91] focus:outline-none focus:ring-2 focus:ring-[#FFBE91] p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between min-h-[180px] group cursor-pointer"
              >
                <div className="space-y-4 w-full">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-base font-mono ${tileColor}`}
                  >
                    {tileLabel}
                  </div>
                  <h2 className="text-base font-extrabold text-[#292929] group-hover:text-black tracking-tight">
                    {cls.displayName}
                  </h2>
                </div>

                <div className="w-full pt-4 mt-5 border-t border-gray-100 flex items-center justify-between text-xs font-bold text-[#292929]">
                  <span>View Subjects</span>
                  <span className="material-symbols-outlined text-base text-gray-500 group-hover:text-[#292929] group-hover:translate-x-0.5 transition-all">
                    arrow_forward
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
