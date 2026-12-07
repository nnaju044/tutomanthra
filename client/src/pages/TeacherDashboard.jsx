import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import { useAuth } from '../context/authContextDef.js';

export default function TeacherDashboard({ onNavigate }) {
  const { user } = useAuth();
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError(null);
        const res = await apiRequest('/boards');
        setBoards(res?.data?.boards || []);
      } catch (err) {
        console.error('Failed to load teacher boards:', err);
        setError('Could not load published educational boards.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Teacher Welcome Banner */}
      <div className="bg-gradient-to-r from-[#CFEBFF]/50 via-[#FFFCE1]/50 to-[#FFDDB0]/40 rounded-3xl p-6 sm:p-8 border border-[#FFDDB0]/80 shadow-xs relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 backdrop-blur-xs text-xs font-semibold text-[#292929] mb-3">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <span>Teacher Classroom Hub</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#292929] tracking-tight">
            Hello, {user?.name || 'Teacher'}!
          </h2>
          <p className="mt-2 text-sm text-gray-700 leading-relaxed">
            Welcome to the Tutomanthra Teacher Workspace. Browse published
            curricula, inspect session lesson plans, review teaching
            trajectories, and launch live student classrooms with unguessable
            join links.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate?.('curriculum')}
              className="px-4 py-2.5 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] font-bold text-xs transition-all shadow-xs flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">
                auto_stories
              </span>
              <span>Browse Curriculum</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('classroom')}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-gray-50 border border-gray-200 text-[#292929] font-bold text-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-lg">
                co_present
              </span>
              <span>Active Classroom</span>
            </button>
          </div>
        </div>

        <div className="hidden md:block absolute right-6 -bottom-6 opacity-20 pointer-events-none">
          <span className="material-symbols-outlined text-[160px] text-[#292929]">
            co_present
          </span>
        </div>
      </div>

      {/* Available Published Boards Section */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-[#292929] text-base">
              Published Educational Boards
            </h3>
            <p className="text-xs text-gray-500">
              Select an educational board to start exploring published syllabus
              grades
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate?.('curriculum')}
            className="text-xs font-bold text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View All</span>
            <span className="material-symbols-outlined text-sm">
              arrow_forward
            </span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-8 text-center text-xs text-gray-500 font-medium">
            Loading published curricula...
          </div>
        ) : boards.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-500">
            No published boards currently available. Check back once curriculum
            items are published.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {boards.map((b) => (
              <div
                key={b._id}
                onClick={() => onNavigate?.('curriculum', { boardId: b._id })}
                className="p-5 rounded-2xl border border-[#FFDDB0]/70 bg-[#FFFCE1]/20 hover:bg-[#FFFCE1]/50 hover:shadow-sm transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-white border border-[#FFDDB0] font-bold text-gray-700">
                      {b.code}
                    </span>
                    <span className="material-symbols-outlined text-gray-400 group-hover:text-[#292929] group-hover:translate-x-1 transition-all">
                      arrow_forward
                    </span>
                  </div>
                  <h4 className="font-bold text-[#292929] text-sm group-hover:text-black">
                    {b.name}
                  </h4>
                  {b.description && (
                    <p className="text-xs text-gray-600 mt-1 line-clamp-2 leading-relaxed">
                      {b.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#FFDDB0]/40 flex items-center justify-between text-[11px] text-gray-500 font-medium">
                  <span>Explore Grades & Lessons</span>
                  <span className="text-emerald-700 font-bold">Active</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
