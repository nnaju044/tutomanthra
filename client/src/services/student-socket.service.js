import { io } from 'socket.io-client';

/**
 * Create a scoped Socket.IO connection for an authenticated student participant.
 * Connects with `auth.participantToken`.
 *
 * @param {string} participantToken
 * @returns {import('socket.io-client').Socket}
 */
export function createStudentSocket(participantToken) {
  const configuredUrl = (
    import.meta.env.VITE_SOCKET_URL ||
    import.meta.env.VITE_API_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  if (import.meta.env.PROD && !configuredUrl) {
    throw new Error(
      'Socket.IO configuration error: VITE_SOCKET_URL or VITE_API_URL must be set in production.',
    );
  }

  const socketUrl = configuredUrl || '/';

  const socket = io(socketUrl, {
    auth: {
      participantToken,
    },
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  return socket;
}
