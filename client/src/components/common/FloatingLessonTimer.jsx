import { useEffect, useRef, useState } from 'react';
import {
  clampPosition,
  createDefaultTimerState,
  formatRemainingTime,
  loadTimerState,
  saveTimerState,
} from '../../services/lesson-timer.service.js';

export default function FloatingLessonTimer({ sessionId }) {
  const [timer, setTimer] = useState(() => loadTimerState(sessionId));
  const [confirmReset, setConfirmReset] = useState(false);
  const dragRef = useRef(null);
  const containerRef = useRef(null);

  // Reload independent timer state whenever sessionId changes
  useEffect(() => {
    setTimer(loadTimerState(sessionId));
    setConfirmReset(false);
  }, [sessionId]);

  // Persist state changes to localStorage
  useEffect(() => {
    if (sessionId) {
      saveTimerState(sessionId, timer);
    }
  }, [sessionId, timer]);

  // Real-time countdown based on absolute endTimestamp
  useEffect(() => {
    if (timer.status !== 'running' || !timer.endTimestamp) return undefined;

    const syncRemaining = () => {
      const nextRemaining = Math.max(0, timer.endTimestamp - Date.now());
      setTimer((prev) => {
        if (prev.status !== 'running') return prev;
        if (nextRemaining === 0) {
          return {
            ...prev,
            status: 'completed',
            endTimestamp: null,
            remainingMs: 0,
          };
        }
        return { ...prev, remainingMs: nextRemaining };
      });
    };

    syncRemaining();
    const intervalId = window.setInterval(syncRemaining, 250);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncRemaining();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [timer.status, timer.endTimestamp]);

  // Keep floating window inside viewport on resize
  useEffect(() => {
    const handleResize = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      setTimer((prev) => ({
        ...prev,
        position: clampPosition(
          prev.position,
          rect?.width || 256,
          rect?.height || 160,
        ),
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-clear reset confirmation after 3 seconds
  useEffect(() => {
    if (!confirmReset) return undefined;
    const timeoutId = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [confirmReset]);

  const handleDragStart = (clientX, clientY, target) => {
    if (target.closest('button')) return;
    dragRef.current = {
      startX: clientX,
      startY: clientY,
      originX: timer.position.x,
      originY: timer.position.y,
    };

    const handleMove = (moveX, moveY) => {
      if (!dragRef.current) return;
      const rect = containerRef.current?.getBoundingClientRect();
      const nextPos = clampPosition(
        {
          x: dragRef.current.originX + (moveX - dragRef.current.startX),
          y: dragRef.current.originY + (moveY - dragRef.current.startY),
        },
        rect?.width || 256,
        rect?.height || 160,
      );
      setTimer((prev) => ({ ...prev, position: nextPos }));
    };

    const onMouseMove = (ev) => handleMove(ev.clientX, ev.clientY);
    const onTouchMove = (ev) => {
      if (ev.touches[0]) {
        handleMove(ev.touches[0].clientX, ev.touches[0].clientY);
      }
    };
    const cleanup = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', cleanup);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', cleanup);
  };

  const handleStart = () => {
    const duration =
      timer.remainingMs > 0 ? timer.remainingMs : timer.initialDurationMs;
    setConfirmReset(false);
    setTimer((prev) => ({
      ...prev,
      status: 'running',
      endTimestamp: Date.now() + duration,
      remainingMs: duration,
    }));
  };

  const handlePause = () => {
    const remaining = timer.endTimestamp
      ? Math.max(0, timer.endTimestamp - Date.now())
      : timer.remainingMs;
    setTimer((prev) => ({
      ...prev,
      status: 'paused',
      endTimestamp: null,
      remainingMs: remaining,
    }));
  };

  const handleReset = () => {
    if (!confirmReset && timer.status !== 'idle') {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    setTimer((prev) => ({
      ...createDefaultTimerState(sessionId),
      position: prev.position,
      minimized: prev.minimized,
      hidden: prev.hidden,
    }));
  };

  if (!sessionId) return null;

  if (timer.hidden) {
    return (
      <button
        type="button"
        onClick={() => setTimer((prev) => ({ ...prev, hidden: false }))}
        className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-full bg-white border border-[#FFDDB0] shadow-lg text-xs font-bold text-[#292929] flex items-center gap-2 hover:bg-[#FFFCE1] transition-colors cursor-pointer"
        title="Show Lesson Timer"
      >
        <span className="material-symbols-outlined text-base text-[#E07A38]">
          timer
        </span>
        <span className="font-mono tabular-nums">
          {formatRemainingTime(timer.remainingMs)}
        </span>
      </button>
    );
  }

  const statusDotClass =
    timer.status === 'running'
      ? 'bg-emerald-500 animate-pulse'
      : timer.status === 'paused'
        ? 'bg-amber-500'
        : timer.status === 'completed'
          ? 'bg-red-500'
          : 'bg-gray-400';

  return (
    <div
      ref={containerRef}
      style={{ left: `${timer.position.x}px`, top: `${timer.position.y}px` }}
      className="fixed z-50 w-64 rounded-2xl bg-white/95 backdrop-blur-sm border border-[#FFDDB0] shadow-xl overflow-hidden select-none"
    >
      {/* Draggable Header */}
      <div
        onMouseDown={(e) => handleDragStart(e.clientX, e.clientY, e.target)}
        onTouchStart={(e) => {
          if (e.touches[0]) {
            handleDragStart(
              e.touches[0].clientX,
              e.touches[0].clientY,
              e.target,
            );
          }
        }}
        className="px-3 py-2 bg-[#FFFCE1] border-b border-[#FFDDB0]/70 flex items-center justify-between cursor-move"
      >
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${statusDotClass}`} />
          <span className="text-xs font-bold text-[#292929]">Lesson Timer</span>
          {timer.minimized && (
            <span className="text-xs font-mono font-bold text-[#292929] tabular-nums ml-1">
              {formatRemainingTime(timer.remainingMs)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              setTimer((prev) => ({ ...prev, minimized: !prev.minimized }))
            }
            className="p-1 rounded-lg hover:bg-[#FFDDB0]/40 text-gray-600 transition-colors cursor-pointer"
            title={timer.minimized ? 'Restore Timer' : 'Minimize Timer'}
            aria-label={timer.minimized ? 'Restore Timer' : 'Minimize Timer'}
          >
            <span className="material-symbols-outlined text-sm">
              {timer.minimized ? 'open_in_full' : 'minimize'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTimer((prev) => ({ ...prev, hidden: true }))}
            className="p-1 rounded-lg hover:bg-[#FFDDB0]/40 text-gray-600 transition-colors cursor-pointer"
            title="Hide Timer"
            aria-label="Hide Timer"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      </div>

      {/* Timer Body */}
      {!timer.minimized && (
        <div className="p-3.5 space-y-3">
          <div className="text-center">
            <div
              className={`text-3xl font-mono font-extrabold tracking-tight tabular-nums ${
                timer.status === 'completed' ? 'text-red-600' : 'text-[#292929]'
              }`}
            >
              {formatRemainingTime(timer.remainingMs)}
            </div>
            {timer.status === 'completed' && (
              <div className="mt-1.5 px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-[11px] font-bold text-red-700">
                Time&apos;s up! 45:00 lesson completed.
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {timer.status === 'running' ? (
              <button
                type="button"
                onClick={handlePause}
                className="flex-1 py-2 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">
                  pause
                </span>
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStart}
                disabled={timer.status === 'completed'}
                className="flex-1 py-2 px-3 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-base">
                  play_arrow
                </span>
                <span>{timer.status === 'paused' ? 'Resume' : 'Start'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleReset}
              className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                confirmReset
                  ? 'bg-red-50 border-red-300 text-red-700'
                  : 'bg-gray-50 border-gray-200 hover:bg-gray-100 text-gray-700'
              }`}
              title="Reset to 45:00"
            >
              <span className="material-symbols-outlined text-base">
                restart_alt
              </span>
              <span>{confirmReset ? 'Confirm?' : 'Reset'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
