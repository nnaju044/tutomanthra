import { useState } from 'react';
import { useAuth } from '../../context/authContextDef.js';

const NAVIGATION_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    description: 'Overview and quick actions',
  },
  {
    id: 'boards',
    label: 'Boards',
    icon: 'account_balance',
    description: 'Curriculum boards (CBSE, ICSE, etc.)',
  },
  {
    id: 'classes',
    label: 'Classes',
    icon: 'school',
    description: 'Grades and levels',
  },
  {
    id: 'subjects',
    label: 'Subjects',
    icon: 'menu_book',
    description: 'Academic disciplines',
  },
  {
    id: 'chapters',
    label: 'Chapters',
    icon: 'auto_stories',
    description: 'Syllabus chapter units',
  },
  {
    id: 'textbooks',
    label: 'Textbooks',
    icon: 'picture_as_pdf',
    description: 'Subject textbook PDFs (R2)',
  },
  {
    id: 'sessions',
    label: 'Sessions',
    icon: 'co_present',
    description: 'Lesson plans & teaching guides',
  },
  {
    id: 'resources',
    label: 'Resources',
    icon: 'attachment',
    description: 'Slide decks & lesson plans',
  },
  {
    id: 'games',
    label: 'Game Library',
    icon: 'sports_esports',
    description: 'Icebreakers & subject games',
  },
  {
    id: 'teachers',
    label: 'Teachers',
    icon: 'groups',
    description: 'Faculty accounts',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'settings',
    description: 'System preferences',
  },
];

export default function AdminLayout({ activeTab, onSelectTab, children }) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
            {/* Mobile menu trigger */}
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 rounded-xl text-gray-600 hover:bg-[#FFDDB0]/40 transition-colors"
              aria-label="Toggle menu"
            >
              <span className="material-symbols-outlined text-2xl">
                {sidebarOpen ? 'close' : 'menu'}
              </span>
            </button>

            {/* Logo */}
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#FFBE91] flex items-center justify-center text-[#292929] shadow-sm">
                <span className="material-symbols-outlined text-2xl">
                  school
                </span>
              </div>
              <div>
                <span className="font-extrabold text-lg tracking-tight text-[#292929] block leading-tight">
                  Tutomanthra
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block leading-none">
                  Admin Studio
                </span>
              </div>
            </div>
          </div>

          {/* Right Header Area: User profile & quick actions */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-xs font-bold text-[#292929]">
                {user?.name || user?.email}
              </span>
              <span className="text-[11px] font-semibold text-[#FFBE91] uppercase tracking-wider">
                {user?.role}
              </span>
            </div>

            <div className="w-9 h-9 rounded-full bg-[#CFEBFF] text-[#292929] font-bold text-xs flex items-center justify-center border-2 border-white shadow-xs">
              {(user?.name || user?.email || 'A').charAt(0).toUpperCase()}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 hover:border-red-300 text-xs font-semibold text-gray-700 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
              title="Sign out"
            >
              <span className="material-symbols-outlined text-base">
                logout
              </span>
              <span className="hidden md:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex gap-6">
        {/* Sidebar for Desktop */}
        <aside className="hidden lg:block w-64 shrink-0">
          <nav className="sticky top-24 bg-white/90 backdrop-blur-sm rounded-2xl border border-[#FFDDB0]/70 p-3 shadow-xs space-y-1">
            <div className="px-3 py-2 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              Curriculum Core
            </div>
            {NAVIGATION_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer ${
                    isActive
                      ? 'bg-[#FFBE91] text-[#292929] shadow-xs'
                      : 'text-gray-600 hover:bg-[#FFFCE1] hover:text-[#292929]'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-lg ${isActive ? 'fill text-[#292929]' : 'text-gray-500'}`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative w-72 max-w-[80vw] bg-white h-full shadow-2xl p-4 flex flex-col z-10">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#FFBE91] flex items-center justify-center text-[#292929]">
                    <span className="material-symbols-outlined text-xl">
                      school
                    </span>
                  </div>
                  <span className="font-bold text-sm text-[#292929]">
                    Navigation
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1 rounded-lg hover:bg-gray-100 text-gray-500"
                >
                  <span className="material-symbols-outlined text-xl">
                    close
                  </span>
                </button>
              </div>

              <div className="space-y-1 flex-1 overflow-y-auto">
                {NAVIGATION_ITEMS.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all text-left ${
                        isActive
                          ? 'bg-[#FFBE91] text-[#292929]'
                          : 'text-gray-600 hover:bg-[#FFFCE1] hover:text-[#292929]'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-lg ${isActive ? 'fill' : ''}`}
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-gray-100">
                <div className="text-xs text-gray-500">
                  Logged in as{' '}
                  <span className="font-semibold text-gray-800">
                    {user?.role}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
