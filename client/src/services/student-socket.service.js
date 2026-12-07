import { io } from 'socket.io-client';

/**
 * Create a scoped Socket.IO connection for an authenticated student participant.
 * Connects with `auth.participantToken`.
 *
 * @param {string} participantToken
 * @returns {import('socket.io-client').Socket}
 */
export function createStudentSocket(participantToken) {
  // Uses same host origin through Vite proxy / backend port
  const socket = io('/', {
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
