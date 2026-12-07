import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import { createStudentSocket } from '../services/student-socket.service.js';
import {
  saveStudentSession,
  getSavedStudentSession,
  clearStudentSession,
} from '../services/student-storage.service.js';

export default function StudentJoinPage() {
  // Read token from URL (?token=... or #joinToken)
  const queryParams = new URLSearchParams(window.location.search);
  const tokenFromUrl = queryParams.get('token') || '';

  const [joinToken, setJoinToken] = useState(tokenFromUrl);
  const [displayName, setDisplayName] = useState('');

  // UI state: 'form' | 'submitting' | 'waiting' | 'reconnecting' | 'error'
  const [uiState, setUiState] = useState('form');
  const [errorMessage, setErrorMessage] = useState('');
  const [reconnectError, setReconnectError] = useState(false);

  // Live session and participant state
  const [_classroomSession, setClassroomSession] = useState(null);
  const [participant, setParticipant] = useState(null);
  const [classroomStatus, setClassroomStatus] = useState('waiting');
  const [connectionStatus, setConnectionStatus] = useState('connecting'); // 'connecting' | 'connected' | 'disconnected'
  const [participantCount, setParticipantCount] = useState(0);

  // 1. Initialize real-time Socket.IO connection
  const initializeSocket = (participantToken) => {
    const socket = createStudentSocket(participantToken);

    socket.on('connect', () => {
      setConnectionStatus('connected');
      // Sync state with server
      socket.emit('student:sync', {}, (response) => {
        if (response?.success && response.data) {
          setClassroomStatus(response.data.status);
          setClassroomSession(response.data);
        }
      });
    });

    socket.on('disconnect', () => {
      setConnectionStatus('disconnected');
    });

    socket.on('connect_error', () => {
      setConnectionStatus('disconnected');
    });

    // Real-time state broadcast from teacher
    socket.on('classroom:state', (data) => {
      if (data?.status) {
        setClassroomStatus(data.status);
      }
    });

    // Real-time participant update broadcast
    socket.on('participants:update', (data) => {
      if (typeof data?.connectedCount === 'number') {
        setParticipantCount(data.connectedCount);
      }
    });

    return socket;
  };

  // 2. Check for existing session in localStorage on initial mount
  useEffect(() => {
    async function checkExistingSession() {
      const saved = getSavedStudentSession();
      if (!saved?.participantToken) return;

      // If URL has a different token, prioritize the new classroom join
      if (tokenFromUrl && saved.joinToken && saved.joinToken !== tokenFromUrl) {
        return;
      }

      try {
        setUiState('reconnecting');
        const res = await apiRequest('/classrooms/reconnect', {
          method: 'POST',
          body: JSON.stringify({
            participantToken: saved.participantToken,
          }),
        });

        const data = res?.data;
        if (data?.classroomId) {
          setParticipant({
            id: data.participantId,
            displayName: data.displayName,
            participantToken: saved.participantToken,
          });
          setClassroomStatus(data.classroomStatus || 'waiting');
          setUiState('waiting');
          initializeSocket(saved.participantToken);
        }
      } catch (err) {
        console.warn('Student session reconnect failed:', err.message);
        clearStudentSession();
        setUiState('form');
        setReconnectError(true);
      }
    }

    checkExistingSession();
  }, [tokenFromUrl]);

  // 3. Handle Student Join Form Submission
  const handleJoin = async (e) => {
    e.preventDefault();
    const trimmedName = displayName.trim();
    const trimmedToken = joinToken.trim();

    if (!trimmedToken) {
      setErrorMessage('Classroom join link is missing or invalid.');
      return;
    }

    if (!trimmedName || trimmedName.length < 2) {
      setErrorMessage('Display name must be at least 2 characters.');
      return;
    }

    if (trimmedName.length > 50) {
      setErrorMessage('Display name cannot exceed 50 characters.');
      return;
    }

    try {
      setUiState('submitting');
      setErrorMessage('');

      const res = await apiRequest('/classrooms/join', {
        method: 'POST',
        body: JSON.stringify({
          joinToken: trimmedToken,
          displayName: trimmedName,
        }),
      });

      const data = res?.data;
      if (!data?.participantToken) {
        throw new Error('Server did not return a valid admission credential.');
      }

      // Save to localStorage
      saveStudentSession(data.classroomId, {
        participantToken: data.participantToken,
        participantId: data.participantId,
        displayName: trimmedName,
        joinToken: trimmedToken,
      });

      setParticipant({
        id: data.participantId,
        displayName: trimmedName,
        participantToken: data.participantToken,
      });
      setClassroomStatus(data.classroomStatus || 'waiting');
      setUiState('waiting');

      // Connect real-time socket
      initializeSocket(data.participantToken);
    } catch (err) {
      setUiState('form');
      setErrorMessage(
        err.message ||
          'Unable to join classroom. The code may be invalid or expired.',
      );
    }
  };

  // 4. Handle Re-joining with another name or code
  const handleLeaveOrRejoin = () => {
    clearStudentSession();
    setParticipant(null);
    setClassroomStatus('waiting');
    setUiState('form');
  };

  // ==========================================
  // Render: Active / Waiting / Completed Screen
  // ==========================================
  if (uiState === 'waiting' && participant) {
    return (
      <div className="min-h-screen bg-[#FFFCE1]/40 flex flex-col justify-between p-4 sm:p-8">
        {/* Top Navbar */}
        <header className="max-w-xl w-full mx-auto flex items-center justify-between pb-6 border-b border-[#FFDDB0]/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFBE91] flex items-center justify-center text-[#292929] shadow-xs">
              <span className="material-symbols-outlined text-xl">school</span>
            </div>
            <div>
              <span className="font-extrabold text-[#292929] text-base tracking-tight block leading-tight">
                Tutomanthra Live
              </span>
              {_classroomSession?.sessionTitle && (
                <span className="text-[11px] font-semibold text-gray-500 block leading-tight">
                  {_classroomSession.sessionTitle}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                connectionStatus === 'connected'
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-amber-500'
              }`}
            />
            <span className="text-xs font-semibold text-gray-600 capitalize">
              {connectionStatus === 'connected' ? 'Connected' : 'Connecting...'}
            </span>
          </div>
        </header>

        {/* Main State Card */}
        <main className="max-w-md w-full mx-auto my-auto py-8">
          {classroomStatus === 'waiting' && (
            <div className="bg-white rounded-3xl border border-[#FFDDB0] p-8 shadow-sm text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-[#CFEBFF] text-[#292929] flex items-center justify-center mx-auto shadow-xs">
                <span className="material-symbols-outlined text-3xl animate-bounce">
                  hourglass_top
                </span>
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFDDB0]/50 text-[#292929] border border-[#FFDDB0]">
                  Waiting for Teacher
                </span>
                <h2 className="text-2xl font-black text-[#292929] tracking-tight mt-3">
                  You are all set, {participant.displayName}!
                </h2>
                <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                  Your teacher has admitted you to the live classroom. Please
                  wait right here — your screen will automatically activate the
                  moment the teacher begins.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FFFCE1]/50 border border-[#FFDDB0]/60 flex items-center justify-between text-xs font-semibold text-[#292929]">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-lg text-gray-600">
                    groups
                  </span>
                  <span>Classmates Connected</span>
                </div>
                <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {participantCount || 1}
                </span>
              </div>
            </div>
          )}

          {classroomStatus === 'active' && (
            <div className="bg-white rounded-3xl border border-emerald-300 p-8 shadow-md text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto shadow-xs">
                <span className="material-symbols-outlined text-3xl">
                  play_circle
                </span>
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  Classroom in Session
                </span>
                <h2 className="text-2xl font-black text-[#292929] tracking-tight mt-3">
                  Class is in progress!
                </h2>
                <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                  The teacher has started this lesson. Pay attention to your
                  teacher's instructions and interactive activities.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs text-emerald-900 font-semibold text-center">
                Stay tuned here for upcoming game rounds and interactive
                whiteboard questions.
              </div>
            </div>
          )}

          {classroomStatus === 'paused' && (
            <div className="bg-white rounded-3xl border border-amber-300 p-8 shadow-md text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mx-auto shadow-xs">
                <span className="material-symbols-outlined text-3xl">
                  pause_circle
                </span>
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                  Classroom Paused
                </span>
                <h2 className="text-2xl font-black text-[#292929] tracking-tight mt-3">
                  Short Break
                </h2>
                <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                  The teacher has paused the classroom temporarily. Keep this
                  window open; the session will resume shortly.
                </p>
              </div>
            </div>
          )}

          {classroomStatus === 'completed' && (
            <div className="bg-white rounded-3xl border border-[#FFDDB0] p-8 shadow-sm text-center space-y-6">
              <div className="w-16 h-16 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center mx-auto shadow-xs">
                <span className="material-symbols-outlined text-3xl">
                  check_circle
                </span>
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
                  Session Completed
                </span>
                <h2 className="text-2xl font-black text-[#292929] tracking-tight mt-3">
                  Great job, {participant.displayName}!
                </h2>
                <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                  This live classroom session has ended. Thank you for
                  participating!
                </p>
              </div>

              <button
                type="button"
                onClick={handleLeaveOrRejoin}
                className="w-full py-2.5 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] font-bold text-xs transition-all shadow-xs cursor-pointer"
              >
                Join Another Classroom
              </button>
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="max-w-xl w-full mx-auto text-center text-[11px] text-gray-500 pt-4">
          Tutomanthra Student Classroom • Participant: {participant.displayName}
        </footer>
      </div>
    );
  }

  // ==========================================
  // Render: Student Join Form Screen
  // ==========================================
  return (
    <div className="min-h-screen bg-[#FFFCE1]/40 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#FFDDB0] shadow-sm p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#FFBE91] flex items-center justify-center text-[#292929] shadow-xs mx-auto">
            <span className="material-symbols-outlined text-2xl">school</span>
          </div>
          <h1 className="text-2xl font-black text-[#292929] tracking-tight">
            Join Live Classroom
          </h1>
          <p className="text-xs text-gray-600 leading-relaxed">
            Enter your display name to enter your teacher's live classroom. No
            password or account needed!
          </p>
        </div>

        {/* Error Notification */}
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base shrink-0">
              error
            </span>
            <span>{errorMessage}</span>
          </div>
        )}

        {reconnectError && !errorMessage && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base shrink-0">
              info
            </span>
            <span>
              Previous session expired. Please enter your name to rejoin.
            </span>
          </div>
        )}

        {/* Join Form */}
        <form onSubmit={handleJoin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Your Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={50}
              placeholder="e.g. Aarav Sharma"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-[#292929] focus:bg-white focus:outline-none focus:border-[#FFBE91] transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Join Code <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Paste join code from teacher"
              value={joinToken}
              onChange={(e) => setJoinToken(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-mono text-gray-700 focus:bg-white focus:outline-none focus:border-[#FFBE91] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={uiState === 'submitting'}
            className="w-full py-3 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] font-bold text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2"
          >
            {uiState === 'submitting' ? (
              <span className="material-symbols-outlined text-lg animate-spin">
                progress_activity
              </span>
            ) : (
              <span className="material-symbols-outlined text-lg">
                door_front
              </span>
            )}
            <span>Enter Classroom</span>
          </button>
        </form>

        <div className="pt-2 text-center text-[11px] text-gray-500 leading-relaxed border-t border-gray-100">
          Powered by Tutomanthra Interactive Classrooms.
        </div>
      </div>
    </div>
  );
}
