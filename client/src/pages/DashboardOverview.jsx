import { useState, useEffect } from 'react';
import { useAuth } from '../context/authContextDef.js';
import { apiRequest } from '../services/api.js';

export default function DashboardOverview({ onNavigate }) {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    boards: 0,
    classes: 0,
    subjects: 0,
    chapters: 0,
    sessions: 0,
    games: 0,
    teachers: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadAllCounts() {
      try {
        setLoading(true);
        setError(null);

        // Fetch counts from all available admin endpoints in parallel
        const [
          boardsRes,
          classesRes,
          subjectsRes,
          chaptersRes,
          sessionsRes,
          gamesRes,
          teachersRes,
        ] = await Promise.allSettled([
          apiRequest('/admin/boards?limit=1'),
          apiRequest('/admin/classes?limit=1'),
          apiRequest('/admin/subjects?limit=1'),
          apiRequest('/admin/chapters?limit=1'),
          apiRequest('/admin/sessions?limit=1'),
          apiRequest('/admin/games?limit=1'),
          apiRequest('/admin/teachers?limit=1'),
        ]);

        setStats({
          boards:
            boardsRes.status === 'fulfilled'
              ? boardsRes.value?.data?.pagination?.total || 0
              : 0,
          classes:
            classesRes.status === 'fulfilled'
              ? classesRes.value?.data?.pagination?.total || 0
              : 0,
          subjects:
            subjectsRes.status === 'fulfilled'
              ? subjectsRes.value?.data?.pagination?.total || 0
              : 0,
          chapters:
            chaptersRes.status === 'fulfilled'
              ? chaptersRes.value?.data?.pagination?.total || 0
              : 0,
          sessions:
            sessionsRes.status === 'fulfilled'
              ? sessionsRes.value?.data?.pagination?.total || 0
              : 0,
          games:
            gamesRes.status === 'fulfilled'
              ? gamesRes.value?.data?.pagination?.total || 0
              : 0,
          teachers:
            teachersRes.status === 'fulfilled'
              ? teachersRes.value?.data?.pagination?.total || 0
              : 0,
        });
      } catch (err) {
        console.error('Failed to load dashboard metrics:', err);
        setError('Could not refresh curriculum metrics.');
      } finally {
        setLoading(false);
      }
    }

    loadAllCounts();
  }, []);

  const METRIC_CARDS = [
    {
      title: 'Boards',
      value: stats.boards,
      icon: 'account_balance',
      tab: 'boards',
      color: 'bg-[#FFBE91]/30 border-[#FFBE91]',
      badge: 'Curriculum Boards',
    },
    {
      title: 'Classes',
      value: stats.classes,
      icon: 'school',
      tab: 'classes',
      color: 'bg-[#FFDDB0]/40 border-[#FFDDB0]',
      badge: 'Grade Levels',
    },
    {
      title: 'Subjects',
      value: stats.subjects,
      icon: 'menu_book',
      tab: 'subjects',
      color: 'bg-[#CFEBFF]/40 border-[#CFEBFF]',
      badge: 'Disciplines',
    },
    {
      title: 'Chapters',
      value: stats.chapters,
      icon: 'auto_stories',
      tab: 'chapters',
      color: 'bg-[#FFFCE1] border-[#FFDDB0]',
      badge: 'Syllabus Units',
    },
    {
      title: 'Sessions',
      value: stats.sessions,
      icon: 'co_present',
      tab: 'sessions',
      color: 'bg-[#FFBE91]/20 border-[#FFBE91]',
      badge: 'Lesson Plans',
    },
    {
      title: 'Game Library',
      value: stats.games,
      icon: 'sports_esports',
      tab: 'games',
      color: 'bg-[#FFDDB0]/30 border-[#FFDDB0]',
      badge: 'Classroom Games',
    },
    {
      title: 'Faculty Teachers',
      value: stats.teachers,
      icon: 'groups',
      tab: 'teachers',
      color: 'bg-[#CFEBFF]/30 border-[#CFEBFF]',
      badge: 'Teacher Accounts',
    },
  ];

  const QUICK_ACTIONS = [
    {
      label: 'Add Board',
      icon: 'account_balance',
      tab: 'boards',
      desc: 'Create national or state educational board',
    },
    {
      label: 'Add Class',
      icon: 'school',
      tab: 'classes',
      desc: 'Configure grade levels under boards',
    },
    {
      label: 'Add Subject',
      icon: 'menu_book',
      tab: 'subjects',
      desc: 'Define curriculum subjects',
    },
    {
      label: 'Add Chapter',
      icon: 'auto_stories',
      tab: 'chapters',
      desc: 'Create syllabus units and chapters',
    },
    {
      label: 'Create Session',
      icon: 'co_present',
      tab: 'sessions',
      desc: 'Design lesson trajectories & phases',
    },
    {
      label: 'Create Game',
      icon: 'sports_esports',
      tab: 'games',
      desc: 'Add reusable classroom games',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#FFBE91]/40 via-[#FFDDB0]/30 to-[#CFEBFF]/30 rounded-3xl p-6 sm:p-8 border border-[#FFDDB0]/80 shadow-xs relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 backdrop-blur-xs text-xs font-semibold text-[#292929] mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Phase 1 Curriculum & Live Engine Active</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#292929] tracking-tight">
            Welcome back, {user?.name || 'Administrator'}!
          </h2>
          <p className="mt-2 text-sm text-gray-700 leading-relaxed">
            Welcome to the Tutomanthra Administration Studio. Configure
            educational boards, classes, subjects, chapters, teaching sessions,
            and games across a real-time curriculum hierarchy.
          </p>
        </div>

        <div className="hidden md:block absolute right-6 -bottom-6 opacity-20 pointer-events-none">
          <span className="material-symbols-outlined text-[160px] text-[#292929]">
            school
          </span>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">warning</span>
          <span>{error}</span>
        </div>
      )}

      {/* Overview Statistics Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[#292929] uppercase tracking-wider text-gray-600">
            Curriculum Overview
          </h3>
          <span className="text-xs text-gray-500">Live Database Counts</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {METRIC_CARDS.map((stat) => (
            <div
              key={stat.title}
              onClick={() => onNavigate?.(stat.tab)}
              className={`p-4 rounded-2xl border ${stat.color} bg-white/90 hover:bg-white hover:shadow-md transition-all cursor-pointer group`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-gray-600">
                  {stat.title}
                </span>
                <div className="w-7 h-7 rounded-lg bg-white/80 flex items-center justify-center text-[#292929] group-hover:scale-110 transition-transform">
                  <span className="material-symbols-outlined text-base">
                    {stat.icon}
                  </span>
                </div>
              </div>

              <div className="text-2xl font-black text-[#292929] font-mono">
                {loading ? (
                  <span className="inline-block w-8 h-6 bg-gray-200 animate-pulse rounded" />
                ) : (
                  stat.value
                )}
              </div>

              <div className="mt-2 text-[11px] text-gray-500 font-medium">
                {stat.badge}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs">
        <h3 className="text-sm font-bold text-[#292929] uppercase tracking-wider text-gray-600 mb-4">
          Quick Curriculum Actions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_ACTIONS.map((action) => (
            <div
              key={action.label}
              onClick={() => onNavigate?.(action.tab)}
              className="p-4 rounded-2xl border border-gray-100 hover:border-[#FFBE91] bg-gray-50/50 hover:bg-[#FFFCE1]/40 transition-all cursor-pointer group flex items-start gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-white border border-[#FFDDB0]/60 flex items-center justify-center text-[#292929] group-hover:bg-[#FFBE91] transition-colors shrink-0">
                <span className="material-symbols-outlined text-xl">
                  {action.icon}
                </span>
              </div>
              <div>
                <div className="text-xs font-bold text-[#292929] group-hover:text-black">
                  {action.label}
                </div>
                <div className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">
                  {action.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
