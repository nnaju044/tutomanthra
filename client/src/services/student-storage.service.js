/**
 * Helper to safely store and retrieve student participant session in localStorage.
 * Keeps participant credentials out of URLs and sensitive logs.
 */

const STORAGE_KEY_PREFIX = 'tutomanthra_student_session_';

/**
 * Save participant reconnect credentials for a classroom.
 *
 * @param {string} classroomId
 * @param {{ participantToken: string, participantId: string, displayName: string, joinToken: string }} data
 */
export function saveStudentSession(classroomId, data) {
  try {
    if (!classroomId || !data?.participantToken) return;
    const payload = {
      participantToken: data.participantToken,
      participantId: data.participantId,
      displayName: data.displayName,
      joinToken: data.joinToken || '',
      savedAt: Date.now(),
    };
    localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${classroomId}`,
      JSON.stringify(payload),
    );
    // Also save as latest active classroom for quick reconnect
    localStorage.setItem(
      `${STORAGE_KEY_PREFIX}latest`,
      JSON.stringify({ classroomId, ...payload }),
    );
  } catch (err) {
    console.error('Failed to save student session:', err);
  }
}

/**
 * Retrieve saved student session for a specific classroom, or the latest active session.
 *
 * @param {string} [classroomId]
 * @returns {{ classroomId?: string, participantToken: string, participantId: string, displayName: string, joinToken: string } | null}
 */
export function getSavedStudentSession(classroomId) {
  try {
    const key = classroomId
      ? `${STORAGE_KEY_PREFIX}${classroomId}`
      : `${STORAGE_KEY_PREFIX}latest`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Clear student session upon classroom completion, logout, or invalidation.
 *
 * @param {string} [classroomId]
 */
export function clearStudentSession(classroomId) {
  try {
    if (classroomId) {
      localStorage.removeItem(`${STORAGE_KEY_PREFIX}${classroomId}`);
    }
    localStorage.removeItem(`${STORAGE_KEY_PREFIX}latest`);
  } catch {
    // Ignore storage errors
  }
}
