import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import LoadingState from '../components/common/LoadingState.jsx';
import Modal from '../components/common/Modal.jsx';
import FloatingLessonTimer from '../components/common/FloatingLessonTimer.jsx';
import SessionPresentationViewer from '../components/common/SessionPresentationViewer.jsx';
import PresentationAnnotationOverlay from '../components/common/PresentationAnnotationOverlay.jsx';
import SessionWhiteboard from '../components/common/SessionWhiteboard.jsx';
import ErrorBoundary from '../components/common/ErrorBoundary.jsx';

export default function TeacherSessionDetails({
  sessionId,
  onBack,
  onLaunchClassroom,
}) {
  const [session, setSession] = useState(null);
  const [resources, setResources] = useState([]);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [startingClassroom, setStartingClassroom] = useState(false);

  // Lesson Plan and Presentation preview modal
  const [previewResource, setPreviewResource] = useState(null);

  useEffect(() => {
    async function loadSessionDetails() {
      if (!sessionId) return;
      try {
        setLoading(true);
        setError(null);

        // Fetch session, resources, and assigned games in parallel
        const [sessRes, resRes, gamesRes] = await Promise.allSettled([
          apiRequest(`/sessions/${sessionId}`),
          apiRequest(`/sessions/${sessionId}/resources`),
          apiRequest(`/sessions/${sessionId}/games`),
        ]);

        if (sessRes.status === 'fulfilled') {
          setSession(sessRes.value?.data?.session || null);
        } else {
          throw new Error(
            sessRes.reason?.message || 'Failed to load session details.',
          );
        }

        if (resRes.status === 'fulfilled') {
          setResources(resRes.value?.data?.resources || []);
        }

        if (gamesRes.status === 'fulfilled') {
          setGames(gamesRes.value?.data?.games || []);
        }
      } catch (err) {
        setError(err.message || 'Error retrieving session information.');
      } finally {
        setLoading(false);
      }
    }
    loadSessionDetails();
  }, [sessionId]);

  const handleStartClassroom = async () => {
    if (!sessionId) return;
    try {
      setStartingClassroom(true);
      const res = await apiRequest('/classrooms', {
        method: 'POST',
        body: JSON.stringify({ sessionId }),
      });
      // Return classroom and joinToken to parent view
      onLaunchClassroom?.({
        classroom: res?.data?.classroom,
        joinToken: res?.data?.joinToken,
      });
    } catch (err) {
      alert(`Could not start live classroom: ${err.message}`);
    } finally {
      setStartingClassroom(false);
    }
  };

  const primaryPresentation =
    resources.find((r) => r.resourceType === 'presentation') || null;
  const primaryLessonPlan =
    resources.find((r) => r.resourceType === 'lesson_plan') || null;

  if (loading) {
    return <LoadingState message="Loading teaching session details..." />;
  }

  if (error || !session) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="text-xs font-bold text-gray-600 hover:text-[#292929] flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          <span>Back to Curriculum</span>
        </button>
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error || 'Session not found.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back button & Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#FFDDB0]/70">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 transition-colors cursor-pointer"
            title="Back to Curriculum"
          >
            <span className="material-symbols-outlined text-lg">
              arrow_back
            </span>
          </button>
          <div>
            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#FFFCE1] border border-[#FFDDB0] text-gray-700">
              Session {session.sessionNumber}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#292929] tracking-tight mt-1">
              {session.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {session.meetingUrl && (
            <a
              href={session.meetingUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 rounded-xl bg-white border border-gray-200 hover:border-blue-400 text-blue-700 font-bold text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
              title="Open Google Meet for video conference"
            >
              <span className="material-symbols-outlined text-lg text-blue-600">
                video_call
              </span>
              <span>Open Google Meet</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleStartClassroom}
            disabled={startingClassroom}
            className="px-5 py-2.5 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] font-bold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {startingClassroom ? (
              <span className="material-symbols-outlined text-lg animate-spin">
                progress_activity
              </span>
            ) : (
              <span className="material-symbols-outlined text-lg">
                play_arrow
              </span>
            )}
            <span>Start Live Classroom</span>
          </button>
        </div>
      </div>

      {/* Session Metadata Banner */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-5 shadow-xs grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <span className="text-[11px] text-gray-500 font-medium">
            Duration
          </span>
          <div className="text-sm font-bold text-[#292929] mt-0.5 font-mono">
            {session.durationMinutes} Minutes
          </div>
        </div>
        <div>
          <span className="text-[11px] text-gray-500 font-medium">
            Difficulty Level
          </span>
          <div className="text-sm font-bold text-[#292929] mt-0.5 capitalize">
            {session.difficulty || 'Medium'}
          </div>
        </div>
        <div>
          <span className="text-[11px] text-gray-500 font-medium">Status</span>
          <div className="mt-0.5">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 uppercase">
              {session.status}
            </span>
          </div>
        </div>
        <div>
          <span className="text-[11px] text-gray-500 font-medium">
            Trajectory Phases
          </span>
          <div className="text-sm font-bold text-[#292929] mt-0.5 font-mono">
            {session.trajectoryPhases?.length || 0} Ordered Steps
          </div>
        </div>
      </div>

      {/* Full-Width Session Presentation Viewer + Annotation Overlay */}
      <ErrorBoundary fallbackMessage="Presentation viewer encountered an error.">
        <PresentationAnnotationOverlay sessionId={sessionId}>
          <SessionPresentationViewer
            sessionId={sessionId}
            presentation={session.presentation}
          />
        </PresentationAnnotationOverlay>
      </ErrorBoundary>

      {/* Interactive Excalidraw Whiteboard */}
      <ErrorBoundary fallbackMessage="Interactive whiteboard encountered an error.">
        <SessionWhiteboard sessionId={sessionId} />
      </ErrorBoundary>

      {/* Primary Teacher Delivery Deck & Lesson Plan Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Presentation Delivery Card */}
        <div className="bg-gradient-to-br from-[#FFFCE1]/60 to-[#FFDDB0]/40 rounded-3xl border border-[#FFDDB0] p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-amber-100 text-amber-900 border border-amber-200 flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">
                  slideshow
                </span>
                <span>Session Presentation</span>
              </span>
              {primaryPresentation?.slideCount > 0 && (
                <span className="text-xs font-mono font-bold text-gray-600">
                  {primaryPresentation.slideCount} slides
                </span>
              )}
            </div>
            <h3 className="font-extrabold text-[#292929] text-base mt-2">
              {primaryPresentation
                ? primaryPresentation.title
                : 'Admin Presentation Ready'}
            </h3>
            <p className="text-xs text-gray-600 mt-1 leading-relaxed">
              {primaryPresentation
                ? primaryPresentation.description ||
                'Prepared classroom deck ready for teacher delivery.'
                : 'No presentation URL has been linked to this session by the curriculum admin yet.'}
            </p>
          </div>

          <div className="pt-4 mt-2 flex items-center gap-2">
            {primaryPresentation ? (
              <a
                href={primaryPresentation.url}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-xl bg-[#292929] hover:bg-black text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Presentation</span>
                <span className="material-symbols-outlined text-sm">
                  open_in_new
                </span>
              </a>
            ) : (
              <span className="text-xs text-gray-400 italic">
                Awaiting presentation from admin
              </span>
            )}
          </div>
        </div>

        {/* Lesson Plan Delivery Card */}
        <div className="bg-gradient-to-br from-[#CFEBFF]/50 to-[#FFFCE1]/50 rounded-3xl border border-[#CFEBFF] p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-blue-100 text-blue-900 border border-blue-200 flex items-center gap-1">
                <span className="material-symbols-outlined text-xs">
                  menu_book
                </span>
                <span>Lesson Plan & Guide</span>
              </span>
            </div>
            <h3 className="font-extrabold text-[#292929] text-base mt-2">
              {session.lessonPlanContent
                ? 'Session Lesson Plan'
                : primaryLessonPlan?.title || 'Structured Teaching Guide'}
            </h3>
            <p className="text-xs text-gray-600 mt-1 line-clamp-2 leading-relaxed">
              {session.lessonPlanContent ||
                primaryLessonPlan?.description ||
                'Review instructional sequence, key pedagogical cues, and discussion triggers.'}
            </p>
          </div>

          <div className="pt-4 mt-2 flex items-center gap-2">
            {session.lessonPlanContent ? (
              <button
                type="button"
                onClick={() => {
                  setPreviewResource({
                    title: `${session.title} — Lesson Plan`,
                    content: session.lessonPlanContent,
                    url: primaryLessonPlan?.url,
                    resourceType: 'lesson_plan',
                  });
                }}
                className="px-4 py-2 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-[#292929] text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
              >
                <span>Read Lesson Plan</span>
                <span className="material-symbols-outlined text-sm">
                  visibility
                </span>
              </button>
            ) : (
              <span className="text-xs text-gray-400 italic">
                No custom lesson plan written
              </span>
            )}

            {primaryLessonPlan?.url && (
              <a
                href={primaryLessonPlan.url}
                target="_blank"
                rel="noreferrer"
                className="p-2 rounded-xl bg-white border border-gray-200 text-blue-600 hover:bg-blue-50 transition-colors"
                title="Open external lesson plan document"
              >
                <span className="material-symbols-outlined text-sm">
                  open_in_new
                </span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Learning Objectives */}
      {session.learningObjectives?.length > 0 && (
        <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#292929] text-lg">
              flag
            </span>
            <h3 className="font-bold text-[#292929] text-base">
              Learning Objectives
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {session.learningObjectives.map((obj, i) => (
              <div
                key={i}
                className="flex items-start gap-2.5 p-3 rounded-2xl bg-[#FFFCE1]/40 border border-[#FFDDB0]/60 text-xs text-gray-800"
              >
                <span className="material-symbols-outlined text-emerald-600 text-sm mt-0.5">
                  check_circle
                </span>
                <span className="leading-relaxed font-medium">{obj}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Teaching Trajectory Phases */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-[#292929] text-base">
              Teaching Trajectory
            </h3>
            <p className="text-xs text-gray-500">
              Ordered teaching sequence with phase types and teacher timing cues
            </p>
          </div>
        </div>

        {session.trajectoryPhases?.length === 0 ? (
          <p className="text-xs text-gray-500">
            No trajectory phases defined for this session.
          </p>
        ) : (
          <div className="space-y-3">
            {session.trajectoryPhases?.map((phase, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-[#FFFCE1]/30 border border-[#FFDDB0]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-white border border-[#FFDDB0] text-[#292929] flex items-center justify-center font-bold font-mono text-xs shrink-0 mt-0.5">
                    {phase.phaseNumber}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#292929] text-sm">
                        {phase.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${phase.type === 'game'
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : phase.type === 'assessment'
                              ? 'bg-purple-100 text-purple-800 border-purple-200'
                              : 'bg-[#CFEBFF] text-[#292929] border-[#CFEBFF]'
                          }`}
                      >
                        {phase.type}
                      </span>
                    </div>
                    {phase.description && (
                      <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                        {phase.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="font-mono text-xs font-bold text-gray-600 shrink-0 bg-white/80 px-3 py-1.5 rounded-xl border border-gray-200 text-right">
                  {phase.durationMinutes}m duration
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lesson Materials & Resources */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
        <h3 className="font-bold text-[#292929] text-base">
          Lesson Resources & Materials
        </h3>
        {resources.length === 0 ? (
          <p className="text-xs text-gray-500">
            No additional presentations or documents attached.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {resources.map((res) => (
              <div
                key={res._id}
                className="p-4 rounded-2xl border border-gray-200 hover:border-[#FFBE91] bg-gray-50/50 transition-colors flex items-start justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="capitalize text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-gray-200 text-gray-700">
                      {res.resourceType.replace('_', ' ')}
                    </span>
                    {res.slideCount > 0 && (
                      <span className="text-[10px] text-gray-500 font-mono">
                        {res.slideCount} slides
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-xs text-[#292929]">
                    {res.title}
                  </h4>
                  {res.description && (
                    <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2">
                      {res.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {res.content && (
                    <button
                      type="button"
                      onClick={() => setPreviewResource(res)}
                      className="p-2 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 transition-colors"
                      title="Read resource notes"
                    >
                      <span className="material-symbols-outlined text-base">
                        visibility
                      </span>
                    </button>
                  )}
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 rounded-xl bg-white border border-gray-200 text-blue-600 hover:bg-blue-50 transition-colors shrink-0"
                    title="Open external resource link"
                  >
                    <span className="material-symbols-outlined text-base">
                      open_in_new
                    </span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Assigned Classroom Games */}
      {games.length > 0 && (
        <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
          <h3 className="font-bold text-[#292929] text-base">
            Assigned Classroom Games
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {games.map((g) => (
              <div
                key={g.id || g._id}
                className="p-4 rounded-2xl border border-[#FFDDB0]/70 bg-[#FFFCE1]/20 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-xs text-[#292929]">
                    {g.gameTitle || g.gameId?.title || 'Game Activity'}
                  </div>
                  <div className="text-[10px] text-gray-500 capitalize mt-0.5">
                    Assigned to Phase #{g.phaseNumber} • Category:{' '}
                    {g.category || g.gameId?.category || 'General'}
                  </div>
                </div>
                <span className="material-symbols-outlined text-gray-400 text-xl">
                  sports_esports
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lesson Plan Preview Modal */}
      <Modal
        isOpen={Boolean(previewResource)}
        onClose={() => setPreviewResource(null)}
        title={previewResource?.title || 'Lesson Plan Details'}
        description="Structured instructional guide and teaching cues prepared by the curriculum admin."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-xs">
          {previewResource?.content ? (
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 text-gray-800 whitespace-pre-wrap font-mono text-xs leading-relaxed max-h-[60vh] overflow-y-auto">
              {previewResource.content}
            </div>
          ) : (
            <p className="text-gray-500 italic">
              No text content written for this resource.
            </p>
          )}

          {previewResource?.url && (
            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <span className="text-[11px] text-gray-500">Resource Link:</span>
              <a
                href={previewResource.url}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline inline-flex items-center gap-1 font-semibold"
              >
                <span>Open external reference</span>
                <span className="material-symbols-outlined text-xs">
                  open_in_new
                </span>
              </a>
            </div>
          )}
        </div>
      </Modal>
      <FloatingLessonTimer sessionId={sessionId} />
    </div>
  );
}
