import { useState } from 'react';
import { AuthProvider } from '../context/AuthContext.jsx';
import { useAuth } from '../context/authContextDef.js';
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
import TeacherCurriculumBrowser from '../pages/TeacherCurriculumBrowser.jsx';
import TeacherSessionDetails from '../pages/TeacherSessionDetails.jsx';
import TeacherLiveClassroom from '../pages/TeacherLiveClassroom.jsx';

// Student Pages
import StudentJoinPage from '../pages/StudentJoinPage.jsx';

function AppContent() {
  const { user, loading, isAuthenticated } = useAuth();
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [navigationParams, setNavigationParams] = useState({});

  // Active classroom state for live session
  const [activeClassroomData, setActiveClassroomData] = useState(null);

  // Check if current browser route is the student join page (/join or ?token=...)
  const isJoinRoute =
    window.location.pathname === '/join' ||
    window.location.pathname.startsWith('/join') ||
    window.location.search.includes('token=');

  if (isJoinRoute) {
    return <StudentJoinPage />;
  }

  const handleNavigate = (tab, params = {}) => {
    setNavigationParams(params);
    setCurrentTab(tab);
  };

  const handleLaunchClassroom = (classroomPayload) => {
    setActiveClassroomData(classroomPayload);
    setCurrentTab('classroom');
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
        case 'curriculum':
          return (
            <TeacherCurriculumBrowser
              initialBoardId={navigationParams.boardId}
              onSelectSession={(sessId) =>
                handleNavigate('session-details', { sessionId: sessId })
              }
            />
          );
        case 'session-details':
          return (
            <TeacherSessionDetails
              sessionId={navigationParams.sessionId}
              onBack={() => handleNavigate('curriculum')}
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
      case 'textbooks':
        return (
          <TextbooksPage initialSubjectId={navigationParams.subjectId} />
        );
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
