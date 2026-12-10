import { useEffect, useState } from 'react';
import { AuthProvider } from '../context/AuthContext.jsx';
import { useAuth } from '../context/authContextDef.js';
import { buildPath, parseRoute } from '../utils/router.js';
import LoginPage from '../pages/LoginPage.jsx';
import AdminLayout from '../components/layout/AdminLayout.jsx';
import TeacherLayout from '../components/layout/TeacherLayout.jsx';

// Admin Pages
import DashboardOverview from '../pages/DashboardOverview.jsx';
import BoardsPage from '../pages/BoardsPage.jsx';
import ClassesPage from '../pages/ClassesPage.jsx';
import SubjectsPage from '../pages/SubjectsPage.jsx';
import ChaptersPage from '../pages/ChaptersPage.jsx';
import TextbooksPage from '../pages/TextbooksPage.jsx';
import SessionsPage from '../pages/SessionsPage.jsx';
import SessionResourcesPage from '../pages/SessionResourcesPage.jsx';
import GamesPage from '../pages/GamesPage.jsx';
import TeachersPage from '../pages/TeachersPage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';

// Teacher Pages
import TeacherDashboard from '../pages/TeacherDashboard.jsx';
import TeacherClassSelection from '../pages/TeacherClassSelection.jsx';
import TeacherSubjectSelection from '../pages/TeacherSubjectSelection.jsx';
import TeacherChapterSelection from '../pages/TeacherChapterSelection.jsx';
import TeacherSessionSelection from '../pages/TeacherSessionSelection.jsx';
import TeacherCurriculumBrowser from '../pages/TeacherCurriculumBrowser.jsx';
import TeacherSessionDetails from '../pages/TeacherSessionDetails.jsx';
import TeacherLiveClassroom from '../pages/TeacherLiveClassroom.jsx';

// Student Pages
import StudentJoinPage from '../pages/StudentJoinPage.jsx';

function AppContent() {
  const { user, loading, isAuthenticated } = useAuth();
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));

  // Active classroom state for live session
  const [activeClassroomData, setActiveClassroomData] = useState(null);

  useEffect(() => {
    const handlePopState = () => {
      setLocationState({
        pathname: window.location.pathname,
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Check if current browser route is the student join page (/join or ?token=...)
  const isJoinRoute =
    locationState.pathname === '/join' ||
    locationState.pathname.startsWith('/join') ||
    locationState.search.includes('token=');

  if (isJoinRoute) {
    return <StudentJoinPage />;
  }

  const role = user?.role === 'teacher' ? 'teacher' : 'admin';
  const { tab: currentTab, params: navigationParams } = parseRoute(
    locationState.pathname,
    locationState.search,
    role,
  );

  const handleNavigate = (tab, params = {}) => {
    const targetUrl = buildPath(tab, params, role);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (targetUrl !== currentUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    const [nextPathname, nextSearch = ''] = targetUrl.split('?');
    setLocationState({
      pathname: nextPathname,
      search: nextSearch ? `?${nextSearch}` : '',
    });
  };

  const handleLaunchClassroom = (classroomPayload) => {
    setActiveClassroomData(classroomPayload);
    handleNavigate('classroom');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FFFCE1]">
        <div className="w-14 h-14 rounded-2xl bg-[#FFBE91] flex items-center justify-center text-[#292929] shadow-lg animate-pulse mb-4">
          <span className="material-symbols-outlined text-3xl">school</span>
        </div>
        <p className="text-sm font-bold text-[#292929] tracking-tight">
          Initializing Tutomanthra Studio...
        </p>
        <p className="text-xs text-gray-500 mt-1">
          Verifying secure session credentials
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const isTeacher = user?.role === 'teacher';

  // ==========================================
  // Teacher Workspace Rendering
  // ==========================================
  if (isTeacher) {
    const renderTeacherContent = () => {
      switch (currentTab) {
        case 'dashboard':
          return <TeacherDashboard onNavigate={handleNavigate} />;
        case 'classes':
          return (
            <TeacherClassSelection
              boardId={navigationParams.boardId}
              boardName={navigationParams.boardName}
              onBack={() => handleNavigate('dashboard')}
              onSelectClass={({ classId, className }) =>
                handleNavigate('subjects', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                  classId,
                  className,
                })
              }
            />
          );
        case 'subjects':
          return (
            <TeacherSubjectSelection
              boardId={navigationParams.boardId}
              boardName={navigationParams.boardName}
              classId={navigationParams.classId}
              className={navigationParams.className}
              onBackToBoards={() => handleNavigate('dashboard')}
              onBackToClasses={() =>
                handleNavigate('classes', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                })
              }
              onSelectSubject={({ subjectId, subjectName }) =>
                handleNavigate('chapters', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                  classId: navigationParams.classId,
                  className: navigationParams.className,
                  subjectId,
                  subjectName,
                })
              }
            />
          );
        case 'chapters':
          return (
            <TeacherChapterSelection
              boardId={navigationParams.boardId}
              boardName={navigationParams.boardName}
              classId={navigationParams.classId}
              className={navigationParams.className}
              subjectId={navigationParams.subjectId}
              subjectName={navigationParams.subjectName}
              onBackToBoards={() => handleNavigate('dashboard')}
              onBackToClasses={() =>
                handleNavigate('classes', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                })
              }
              onBackToSubjects={() =>
                handleNavigate('subjects', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                  classId: navigationParams.classId,
                  className: navigationParams.className,
                })
              }
              onSelectChapter={({ chapterId, chapterName }) =>
                handleNavigate('sessions', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                  classId: navigationParams.classId,
                  className: navigationParams.className,
                  subjectId: navigationParams.subjectId,
                  subjectName: navigationParams.subjectName,
                  chapterId,
                  chapterName,
                })
              }
            />
          );
        case 'sessions':
          return (
            <TeacherSessionSelection
              boardName={navigationParams.boardName}
              className={navigationParams.className}
              subjectName={navigationParams.subjectName}
              chapterId={navigationParams.chapterId}
              chapterName={navigationParams.chapterName}
              onBackToBoards={() => handleNavigate('dashboard')}
              onBackToClasses={() =>
                handleNavigate('classes', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                })
              }
              onBackToSubjects={() =>
                handleNavigate('subjects', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                  classId: navigationParams.classId,
                  className: navigationParams.className,
                })
              }
              onBackToChapters={() =>
                handleNavigate('chapters', {
                  boardId: navigationParams.boardId,
                  boardName: navigationParams.boardName,
                  classId: navigationParams.classId,
                  className: navigationParams.className,
                  subjectId: navigationParams.subjectId,
                  subjectName: navigationParams.subjectName,
                })
              }
              onSelectSession={(sessId) =>
                handleNavigate('session-details', {
                  ...navigationParams,
                  sessionId: sessId,
                })
              }
            />
          );
        case 'curriculum':
          return (
            <TeacherCurriculumBrowser
              initialBoardId={navigationParams.boardId}
              initialClassId={navigationParams.classId}
              initialSubjectId={navigationParams.subjectId}
              initialChapterId={navigationParams.chapterId}
              onSelectSession={(sessId) =>
                handleNavigate('session-details', { sessionId: sessId })
              }
            />
          );
        case 'session-details':
          return (
            <TeacherSessionDetails
              sessionId={navigationParams.sessionId}
              onBack={() =>
                navigationParams.chapterId
                  ? handleNavigate('sessions', navigationParams)
                  : handleNavigate('curriculum')
              }
              onLaunchClassroom={handleLaunchClassroom}
            />
          );
        case 'classroom':
          return (
            <TeacherLiveClassroom
              classroomData={activeClassroomData}
              onExit={() => handleNavigate('curriculum')}
            />
          );
        default:
          return <TeacherDashboard onNavigate={handleNavigate} />;
      }
    };

    return (
      <TeacherLayout
        activeTab={currentTab}
        onSelectTab={(tab) => handleNavigate(tab)}
      >
        {renderTeacherContent()}
      </TeacherLayout>
    );
  }

  // ==========================================
  // Admin Studio Rendering
  // ==========================================
  const renderAdminContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <DashboardOverview onNavigate={handleNavigate} />;
      case 'boards':
        return <BoardsPage onNavigate={handleNavigate} />;
      case 'classes':
        return (
          <ClassesPage
            initialBoardId={navigationParams.boardId}
            onNavigate={handleNavigate}
          />
        );
      case 'subjects':
        return (
          <SubjectsPage
            initialClassId={navigationParams.classId}
            onNavigate={handleNavigate}
          />
        );
      case 'chapters':
        return (
          <ChaptersPage
            initialSubjectId={navigationParams.subjectId}
            onNavigate={handleNavigate}
          />
        );
      case 'textbooks':
        return <TextbooksPage initialSubjectId={navigationParams.subjectId} />;
      case 'sessions':
        return (
          <SessionsPage
            initialChapterId={navigationParams.chapterId}
            onNavigate={handleNavigate}
          />
        );
      case 'resources':
        return (
          <SessionResourcesPage
            initialSessionId={navigationParams.sessionId}
            onNavigate={handleNavigate}
          />
        );
      case 'games':
        return <GamesPage onNavigate={handleNavigate} />;
      case 'teachers':
        return <TeachersPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardOverview onNavigate={handleNavigate} />;
    }
  };

  return (
    <AdminLayout
      activeTab={currentTab}
      onSelectTab={(tab) => handleNavigate(tab)}
    >
      {renderAdminContent()}
    </AdminLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
