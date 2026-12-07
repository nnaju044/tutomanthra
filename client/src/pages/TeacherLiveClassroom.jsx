import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import StatusBadge from '../components/common/StatusBadge.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';
import Modal from '../components/common/Modal.jsx';

export default function TeacherLiveClassroom({ classroomData, onExit }) {
  const [classroom, setClassroom] = useState(classroomData?.classroom || null);
  const [joinToken] = useState(classroomData?.joinToken || null);
  const [session, setSession] = useState(null);
  const [resources, setResources] = useState([]);
  const [lessonPlanOpen, setLessonPlanOpen] = useState(false);
  const [participants, setParticipants] = useState([]);
  const [lifecycleLoading, setLifecycleLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [endConfirmOpen, setEndConfirmOpen] = useState(false);

  const classroomId = classroom?._id;
  const sessionId =
    typeof classroom?.sessionId === 'object'
      ? classroom?.sessionId?._id
      : classroom?.sessionId;

  // Load session lesson plan, objectives, meetingUrl, and resources
  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    async function loadSessionContent() {
      try {
        const [sessRes, resRes] = await Promise.allSettled([
          apiRequest(`/sessions/${sessionId}`),
          apiRequest(`/sessions/${sessionId}/resources`),
        ]);
        if (!active) return;
        if (sessRes.status === 'fulfilled') {
          setSession(sessRes.value?.data?.session || null);
        }
        if (resRes.status === 'fulfilled') {
          setResources(resRes.value?.data?.resources || []);
        }
      } catch {
        // Non-blocking
      }
    }
    loadSessionContent();
    return () => {
      active = false;
    };
  }, [sessionId]);

  // Poll participant list periodically using GET /api/v1/classrooms/:id/participants
  const fetchParticipants = async () => {
    if (!classroomId) return;
    try {
      const res = await apiRequest(`/classrooms/${classroomId}/participants`);
      setParticipants(res?.data?.participants || []);
    } catch {
      // Non-blocking poll failure
    }
  };

  useEffect(() => {
    if (!classroomId) return;
    fetchParticipants();
    const timer = setInterval(fetchParticipants, 4000);
    return () => clearInterval(timer);
  }, [classroomId]);

  const handleStartClassroom = async () => {
    try {
      setLifecycleLoading(true);
      const res = await apiRequest(`/classrooms/${classroomId}/start`, {
        method: 'POST',
      });
      setClassroom(res?.data?.classroom || { ...classroom, status: 'active' });
    } catch (err) {
      alert(`Could not start classroom: ${err.message}`);
    } finally {
      setLifecycleLoading(false);
    }
  };

  const handlePauseClassroom = async () => {
    try {
      setLifecycleLoading(true);
      const res = await apiRequest(`/classrooms/${classroomId}/pause`, {
        method: 'POST',
      });
      setClassroom(res?.data?.classroom || { ...classroom, status: 'paused' });
    } catch (err) {
      alert(`Could not pause classroom: ${err.message}`);
    } finally {
      setLifecycleLoading(false);
    }
  };

  const handleResumeClassroom = async () => {
    try {
      setLifecycleLoading(true);
      const res = await apiRequest(`/classrooms/${classroomId}/resume`, {
        method: 'POST',
      });
      setClassroom(res?.data?.classroom || { ...classroom, status: 'active' });
    } catch (err) {
      alert(`Could not resume classroom: ${err.message}`);
    } finally {
      setLifecycleLoading(false);
    }
  };

  const handleEndClassroom = async () => {
    try {
      setLifecycleLoading(true);
      const res = await apiRequest(`/classrooms/${classroomId}/end`, {
        method: 'POST',
      });
      setClassroom(
        res?.data?.classroom || { ...classroom, status: 'completed' },
      );
      setEndConfirmOpen(false);
    } catch (err) {
      alert(`Could not end classroom: ${err.message}`);
    } finally {
      setLifecycleLoading(false);
    }
  };

  // Build join link
  const studentJoinLink = joinToken
    ? `${window.location.origin}/join?token=${joinToken}`
    : 'Join code active on live session';

  const copyToClipboard = (text, type) => {
    navigator.clipboard?.writeText(text);
    if (type === 'link') {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  if (!classroom) {
    return (
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-12 text-center max-w-lg mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-[#CFEBFF] text-[#292929] flex items-center justify-center mx-auto mb-3">
          <span className="material-symbols-outlined text-3xl">co_present</span>
        </div>
        <h3 className="text-base font-bold text-[#292929]">
          No Live Classroom Active
        </h3>
        <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
          Navigate to the curriculum browser, select a published teaching
          session, and click "Start Live Classroom".
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-5 px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] font-bold text-xs transition-all cursor-pointer inline-flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-sm">
            auto_stories
          </span>
          <span>Browse Curriculum</span>
        </button>
      </div>
    );
  }

  const isCompleted = classroom.status === 'completed';
  const primaryPresentation =
    resources.find((r) => r.resourceType === 'presentation') || null;
  const supportingResources = resources.filter(
    (r) => r.resourceType !== 'presentation',
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Live Status */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
              Live Classroom Session
            </span>
            <StatusBadge status={classroom.status} />
          </div>
          <h2 className="text-2xl font-black text-[#292929] tracking-tight mt-1">
            {session?.title ||
              classroom.sessionId?.title ||
              'Interactive Classroom'}
          </h2>
          <div className="text-xs text-gray-500 mt-0.5 font-mono">
            ID: {classroomId}
          </div>
        </div>

        {/* Classroom Lifecycle Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {!isCompleted && classroom.status === 'waiting' && (
            <button
              type="button"
              onClick={handleStartClassroom}
              disabled={lifecycleLoading}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-base">
                play_arrow
              </span>
              <span>Start Classroom</span>
            </button>
          )}

          {!isCompleted && classroom.status === 'active' && (
            <button
              type="button"
              onClick={handlePauseClassroom}
              disabled={lifecycleLoading}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-base">pause</span>
              <span>Pause Classroom</span>
            </button>
          )}

          {!isCompleted && classroom.status === 'paused' && (
            <button
              type="button"
              onClick={handleResumeClassroom}
              disabled={lifecycleLoading}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-base">
                play_arrow
              </span>
              <span>Resume Classroom</span>
            </button>
          )}

          {!isCompleted && (
            <button
              type="button"
              onClick={() => setEndConfirmOpen(true)}
              disabled={lifecycleLoading}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-base">stop</span>
              <span>End Classroom</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExit}
            className="px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 font-bold text-xs transition-colors cursor-pointer"
          >
            Leave View
          </button>
        </div>
      </div>

      {/* Lesson Delivery Quick Actions (Lesson Plan, Presentation, Google Meet, Resources) */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#292929] text-lg">
              menu_book
            </span>
            <h3 className="font-bold text-[#292929] text-sm">
              Lesson Delivery & Teaching Materials
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLessonPlanOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#FFFCE1] hover:bg-[#FFDDB0]/50 border border-[#FFDDB0] text-[#292929] font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">
                visibility
              </span>
              <span>Lesson Plan</span>
            </button>

            {primaryPresentation && (
              <a
                href={primaryPresentation.url}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-[#292929] hover:bg-black text-white font-bold text-xs transition-colors flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-base">
                  slideshow
                </span>
                <span>Open Presentation</span>
                <span className="material-symbols-outlined text-xs">
                  open_in_new
                </span>
              </a>
            )}

            {session?.meetingUrl && (
              <a
                href={session.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-xl bg-[#CFEBFF]/60 hover:bg-[#CFEBFF] border border-[#CFEBFF] text-[#292929] font-bold text-xs transition-colors flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-base text-blue-700">
                  video_call
                </span>
                <span>Open Google Meet</span>
                <span className="material-symbols-outlined text-xs">
                  open_in_new
                </span>
              </a>
            )}
          </div>
        </div>

        {supportingResources.length > 0 && (
          <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-2">
            {supportingResources.map((res) => (
              <a
                key={res.id || res._id}
                href={res.url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-gray-50 hover:bg-[#FFFCE1] border border-gray-200 text-xs font-semibold text-[#292929] flex items-center gap-1.5 transition-colors"
              >
                <span className="capitalize text-[10px] font-bold text-gray-500">
                  {res.resourceType.replace('_', ' ')}:
                </span>
                <span>{res.title}</span>
                <span className="material-symbols-outlined text-xs text-blue-600">
                  open_in_new
                </span>
              </a>
            ))}
          </div>
        )}
      </div>

      {/* Student Join Credentials Card */}
      {!isCompleted && joinToken && (
        <div className="bg-gradient-to-r from-[#FFFCE1] via-[#FFDDB0]/30 to-[#CFEBFF]/30 rounded-3xl border border-[#FFDDB0] p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[#292929] text-xl">
              qr_code
            </span>
            <h3 className="font-bold text-[#292929] text-sm uppercase tracking-wide">
              Student Admission Link & Join Code
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Join Code Display */}
            <div className="p-4 rounded-2xl bg-white border border-[#FFDDB0]/80 flex flex-col justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Unguessable Join Code
              </span>
              <div className="flex items-center justify-between mt-2">
                <span className="font-mono text-xl font-black text-[#292929] tracking-wider truncate">
                  {joinToken}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(joinToken, 'code')}
                  className="p-1.5 rounded-lg bg-gray-50 hover:bg-[#FFBE91] text-[#292929] transition-colors shrink-0"
                  title="Copy code"
                >
                  <span className="material-symbols-outlined text-base">
                    {copiedCode ? 'check' : 'content_copy'}
                  </span>
                </button>
              </div>
            </div>

            {/* Direct Join URL */}
            <div className="md:col-span-2 p-4 rounded-2xl bg-white border border-[#FFDDB0]/80 flex flex-col justify-between">
              <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                Direct Student Link
              </span>
              <div className="flex items-center justify-between gap-2 mt-2">
                <span className="font-mono text-xs text-blue-600 truncate">
                  {studentJoinLink}
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(studentJoinLink, 'link')}
                  className="px-3 py-1.5 rounded-xl bg-[#CFEBFF] hover:bg-[#CFEBFF]/80 text-[#292929] font-bold text-xs transition-colors shrink-0 flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-sm">
                    {copiedLink ? 'check' : 'link'}
                  </span>
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connected Student Participants */}
      <div className="bg-white rounded-3xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-[#292929] text-base">
              Connected Participants (
              {participants.filter((p) => p.status === 'connected').length})
            </h3>
            <p className="text-xs text-gray-500">
              Real-time student attendance in this live classroom
            </p>
          </div>
          <button
            type="button"
            onClick={fetchParticipants}
            className="p-1.5 rounded-lg text-gray-500 hover:text-[#292929] hover:bg-gray-100 transition-colors"
            title="Refresh participant list"
          >
            <span className="material-symbols-outlined text-base">refresh</span>
          </button>
        </div>

        {participants.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-500">
            No students have joined yet. Share the join code or link with your
            class.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {participants.map((p) => (
              <div
                key={p.id || p._id}
                className="p-3 rounded-2xl border border-gray-100 bg-[#FFFCE1]/20 flex items-center gap-2.5"
              >
                <div className="w-8 h-8 rounded-full bg-[#CFEBFF] text-[#292929] flex items-center justify-center font-bold text-xs shrink-0">
                  {p.displayName ? p.displayName[0].toUpperCase() : 'S'}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-xs text-[#292929] truncate">
                    {p.displayName}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        p.status === 'connected'
                          ? 'bg-emerald-500'
                          : 'bg-gray-400'
                      }`}
                    />
                    <span className="text-[10px] text-gray-500 capitalize">
                      {p.status}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation to End Classroom */}
      <ConfirmDialog
        isOpen={endConfirmOpen}
        onClose={() => setEndConfirmOpen(false)}
        onConfirm={handleEndClassroom}
        title="End Live Classroom"
        message="Are you sure you want to end this live classroom? All connected students will be disconnected and no new participants will be accepted."
        confirmText="End Classroom"
        isDestructive={true}
        loading={lifecycleLoading}
      />

      {/* In-Page Lesson Plan Modal */}
      <Modal
        isOpen={lessonPlanOpen}
        onClose={() => setLessonPlanOpen(false)}
        title={
          session?.title ? `${session.title} — Lesson Plan` : 'Lesson Plan'
        }
        description="Reference your learning objectives, lesson plan, and teaching trajectory without leaving the live classroom."
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-xs max-h-[65vh] overflow-y-auto pr-1">
          {session?.learningObjectives?.length > 0 && (
            <div>
              <h4 className="font-bold text-gray-500 uppercase text-[11px] tracking-wide mb-1.5">
                Learning Objectives
              </h4>
              <ul className="list-disc list-inside space-y-1 text-gray-800 bg-[#FFFCE1]/50 p-3 rounded-xl border border-[#FFDDB0]">
                {session.learningObjectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h4 className="font-bold text-gray-500 uppercase text-[11px] tracking-wide mb-1.5">
              Lesson Plan & Teacher Notes
            </h4>
            {session?.lessonPlanContent ? (
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 whitespace-pre-wrap font-mono text-[11px] leading-relaxed">
                {session.lessonPlanContent}
              </div>
            ) : (
              <p className="text-gray-500 italic">
                No lesson plan text authored for this session.
              </p>
            )}
          </div>

          {session?.trajectoryPhases?.length > 0 && (
            <div>
              <h4 className="font-bold text-gray-500 uppercase text-[11px] tracking-wide mb-1.5">
                Teaching Trajectory
              </h4>
              <div className="space-y-2">
                {session.trajectoryPhases.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#FFFCE1]/30 border border-[#FFDDB0]/70 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-[#292929]">
                        #{p.phaseNumber} {p.title}{' '}
                        <span className="capitalize text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#FFDDB0] ml-1">
                          {p.type}
                        </span>
                      </div>
                      {p.description && (
                        <p className="text-gray-600 mt-1">{p.description}</p>
                      )}
                    </div>
                    <span className="font-mono font-bold text-gray-600 shrink-0">
                      {p.durationMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
