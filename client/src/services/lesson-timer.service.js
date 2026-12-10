const STORAGE_PREFIX = 'tutomanthra:lesson-timer:';
export const DEFAULT_TIMER_DURATION_MS = 45 * 60 * 1000;

export function getTimerStorageKey(sessionId) {
  return `${STORAGE_PREFIX}${sessionId}`;
}

export function getDefaultPosition() {
  if (typeof window === 'undefined') {
    return { x: 24, y: 88 };
  }
  return {
    x: Math.max(16, window.innerWidth - 280),
    y: 88,
  };
}

export function createDefaultTimerState(sessionId) {
  return {
    sessionId,
    initialDurationMs: DEFAULT_TIMER_DURATION_MS,
    status: 'idle',
    endTimestamp: null,
    remainingMs: DEFAULT_TIMER_DURATION_MS,
    minimized: false,
    hidden: false,
    position: getDefaultPosition(),
  };
}

export function clampPosition(pos, width = 256, height = 160) {
  if (typeof window === 'undefined') return pos;
  const maxX = Math.max(8, window.innerWidth - width - 8);
  const maxY = Math.max(8, window.innerHeight - height - 8);
  return {
    x: Math.min(Math.max(8, Number(pos?.x) || 8), maxX),
    y: Math.min(Math.max(8, Number(pos?.y) || 8), maxY),
  };
}

export function loadTimerState(sessionId) {
  if (!sessionId || typeof window === 'undefined') {
    return createDefaultTimerState(sessionId);
  }

  try {
    const raw = window.localStorage.getItem(getTimerStorageKey(sessionId));
    if (!raw) return createDefaultTimerState(sessionId);

    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      parsed.sessionId !== sessionId
    ) {
      return createDefaultTimerState(sessionId);
    }

    const initialDurationMs =
      typeof parsed.initialDurationMs === 'number' &&
      parsed.initialDurationMs > 0
        ? parsed.initialDurationMs
        : DEFAULT_TIMER_DURATION_MS;

    const validStatuses = ['idle', 'running', 'paused', 'completed'];
    let status = validStatuses.includes(parsed.status) ? parsed.status : 'idle';
    let endTimestamp =
      typeof parsed.endTimestamp === 'number' ? parsed.endTimestamp : null;
    let remainingMs =
      typeof parsed.remainingMs === 'number' && parsed.remainingMs >= 0
        ? Math.min(parsed.remainingMs, initialDurationMs)
        : initialDurationMs;

    if (status === 'running') {
      if (endTimestamp !== null) {
        remainingMs = Math.max(0, endTimestamp - Date.now());
        if (remainingMs === 0) {
          status = 'completed';
          endTimestamp = null;
        }
      } else {
        status = 'paused';
      }
    }

    const position = clampPosition(
      parsed.position &&
        typeof parsed.position.x === 'number' &&
        typeof parsed.position.y === 'number'
        ? parsed.position
        : getDefaultPosition(),
    );

    return {
      sessionId,
      initialDurationMs,
      status,
      endTimestamp,
      remainingMs,
      minimized: Boolean(parsed.minimized),
      hidden: Boolean(parsed.hidden),
      position,
    };
  } catch {
    return createDefaultTimerState(sessionId);
  }
}

export function saveTimerState(sessionId, state) {
  if (!sessionId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getTimerStorageKey(sessionId),
      JSON.stringify({ ...state, sessionId }),
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function formatRemainingTime(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
