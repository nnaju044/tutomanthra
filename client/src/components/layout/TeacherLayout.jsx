import { useEffect, useState } from 'react';
import { useAuth } from '../../context/authContextDef.js';

const SIDEBAR_STORAGE_KEY = 'tutomanthra:teacher-sidebar-open';

const TEACHER_NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'Workspace',
    icon: 'dashboard',
    description: 'Teacher hub & classroom launch',
  },
  {
    id: 'curriculum',
    label: 'Curriculum',
    icon: 'auto_stories',
    description: 'Browse boards, classes & sessions',
  },
  {
    id: 'classroom',
    label: 'Live Classroom',
    icon: 'co_present',
    description: 'Active session controller & presence',
  },
];

export default function TeacherLayout({ activeTab, onSelectTab, children }) {
  const { user, logout } = useAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileSidebarOpen]);

  const handleToggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      setDesktopSidebarOpen((prev) => {
        const next = !prev;
        try {
          window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    } else {
      setMobileSidebarOpen((prev) => !prev);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFCE1]/30">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#FFDDB0]/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Sidebar toggle (desktop & mobile) */}
            <button
              type="button"
              onClick={handleToggleSidebar}
              className="p-2 rounded-xl text-gray-600 hover:bg-[#FFDDB0]/40 transition-colors cursor-pointer"
              aria-label="Toggle workspace navigation"
              aria-expanded={desktopSidebarOpen || mobileSidebarOpen}
              title="Toggle Workspace Navigation"
            >
              <span className="material-symbols-outlined text-2xl transition-transform duration-200">
                {mobileSidebarOpen ? 'close' : 'menu'}
              </span>
            </button>

            {/* Logo & Teacher Brand */}
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#CFEBFF] flex items-center justify-center text-[#292929] shadow-sm">
                <span className="material-symbols-outlined text-2xl">
                  co_present
                </span>
              </div>
              <div>
                <div className="font-extrabold text-[#292929] text-base leading-tight tracking-tight">
                  Tutomanthra
                </div>
                <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest flex items-center gap-1">
                  <span>Teacher Workspace</span>
                </div>
              </div>
            </div>
          </div>

          {/* User profile & Logout */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-[#292929] leading-tight">
                {user?.name || 'Faculty Member'}
              </span>
              <span className="text-[10px] text-gray-500 font-medium">
                {user?.email || 'teacher@tutomanthra.org'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="p-2 sm:px-3 sm:py-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 transition-colors text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Sign Out"
            >
              <span className="material-symbols-outlined text-lg">logout</span>
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 gap-6">
        {/* Mobile Backdrop */}
        {mobileSidebarOpen && (
          <div
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden"
            aria-hidden="true"
          />
        )}

        {/* Sidebar Navigation */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-white/95 backdrop-blur-md border-r border-[#FFDDB0] p-4 flex flex-col justify-between transform transition-all duration-250 ease-in-out lg:relative lg:z-0 lg:border-r-0 lg:p-0 lg:bg-transparent ${
            mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
          } ${
            desktopSidebarOpen
              ? 'lg:translate-x-0 lg:w-64 lg:opacity-100'
              : 'lg:hidden'
          }`}
        >
          <div className="space-y-1">
            <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Workspace Navigation
            </div>
            {TEACHER_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectTab?.(item.id);
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold transition-all text-left cursor-pointer ${
                    isActive
                      ? 'bg-[#CFEBFF] text-[#292929] shadow-xs'
                      : 'text-gray-600 hover:bg-[#FFDDB0]/30 hover:text-[#292929]'
                  }`}
                >
                  <span className="material-symbols-outlined text-xl">
                    {item.icon}
                  </span>
                  <div>
                    <div>{item.label}</div>
                    <div className="text-[10px] text-gray-500 font-normal">
                      {item.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FFFCE1] border border-[#FFDDB0]/80 text-[11px] text-gray-600 space-y-1 mt-4">
            <div className="font-bold text-[#292929] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Engine Connected</span>
            </div>
            <p className="text-[10px] text-gray-500 leading-relaxed">
              Launch classrooms, share join codes with students, and coordinate
              teaching phases.
            </p>
          </div>
        </aside>

        {/* Content Pane */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
