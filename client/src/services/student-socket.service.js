import { io } from 'socket.io-client';

/**
 * Create a scoped Socket.IO connection for an authenticated student participant.
 * Connects with `auth.participantToken`.
 *
 * Uses `transports: ['websocket']` directly (required for stateless Vercel Functions
 * without sticky sessions). Automatic reconnection with exponential backoff is enabled;
 * on reconnect, `StudentJoinPage` emits `student:sync` to restore authoritative
 * classroom state from MongoDB.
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

  const socketUrl = configuredUrl || '/';

  const socket = io(socketUrl, {
    path: '/socket.io/',
    auth: {
      participantToken,
    },
    transports: ['websocket'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  return socket;
}
