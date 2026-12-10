import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../services/api.js';

const CARD_ICON_BG = [
  'bg-[#FFBE91]/30 text-[#292929]',
  'bg-[#CFEBFF]/60 text-[#292929]',
  'bg-[#FFDDB0]/60 text-[#292929]',
];

export default function TeacherDashboard({ onNavigate }) {
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadBoards = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiRequest('/boards');
      setBoards(res?.data?.boards || []);
    } catch (err) {
      setError(err.message || 'Could not load published educational boards.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  return (
    <div className="bg-white/80 rounded-3xl border border-[#FFDDB0]/70 p-6 sm:p-8 shadow-xs space-y-8">
      {/* Header Section */}
      <div className="space-y-2">
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FFFCE1] border border-[#FFDDB0] text-[11px] font-bold text-[#292929] tracking-wide">
          Boards
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#292929] tracking-tight">
          Curriculum Library
        </h1>
        <p className="text-sm text-gray-600 max-w-2xl">
          Select an education board to browse your classes and lessons.
        </p>
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-[#FFDDB0]/60 p-6 shadow-xs animate-pulse flex flex-col justify-between min-h-[210px]"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="w-11 h-11 rounded-xl bg-gray-100" />
                  <div className="w-14 h-5 rounded-full bg-gray-100" />
                </div>
                <div className="space-y-2">
                  <div className="h-5 w-2/3 bg-gray-100 rounded" />
                  <div className="h-3 w-full bg-gray-100 rounded" />
                </div>
              </div>
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                <div className="h-3 w-24 bg-gray-100 rounded" />
                <div className="w-8 h-8 rounded-full bg-gray-100" />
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
            onClick={loadBoards}
            className="px-4 py-2 rounded-xl bg-white border border-red-200 hover:bg-red-100/60 text-red-800 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && boards.length === 0 && (
        <div className="py-12 px-6 text-center rounded-2xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/70">
          <div className="w-12 h-12 rounded-2xl bg-[#FFDDB0]/50 text-[#292929] flex items-center justify-center mx-auto mb-3">
            <span className="material-symbols-outlined text-2xl">
              account_balance
            </span>
          </div>
          <h3 className="text-sm font-bold text-[#292929]">
            No Boards Currently Available
          </h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
            No active education boards have been published yet. Please check
            back later or contact your curriculum administrator.
          </p>
        </div>
      )}

      {/* Responsive Board Cards Grid */}
      {!loading && !error && boards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {boards.map((board, index) => {
            const iconStyle = CARD_ICON_BG[index % CARD_ICON_BG.length];
            return (
              <button
                key={board._id || board.id}
                type="button"
                onClick={() =>
                  onNavigate?.('classes', {
                    boardId: board._id || board.id,
                    boardName: board.name,
                  })
                }
                className="text-left bg-white rounded-2xl border border-[#FFDDB0]/80 hover:border-[#FFBE91] p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between min-h-[210px] group cursor-pointer"
              >
                <div className="space-y-4 w-full">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${iconStyle}`}
                    >
                      <span className="material-symbols-outlined text-xl">
                        account_balance
                      </span>
                    </div>
                    {board.code && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#FFFCE1] border border-[#FFDDB0] text-[10px] font-bold font-mono text-[#292929] uppercase">
                        {board.code}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-lg font-extrabold text-[#292929] group-hover:text-black tracking-tight">
                      {board.name}
                    </h2>
                    {board.description && (
                      <p className="text-xs text-gray-500 mt-1.5 line-clamp-2 leading-relaxed">
                        {board.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="w-full pt-4 mt-5 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#292929]">
                    Browse Classes
                  </span>
                  <span className="w-8 h-8 rounded-full bg-[#FFFCE1] group-hover:bg-[#FFBE91] border border-[#FFDDB0] group-hover:border-[#FFBE91] text-[#292929] flex items-center justify-center transition-colors">
                    <span className="material-symbols-outlined text-base">
                      arrow_forward
                    </span>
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
