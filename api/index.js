import http from 'node:http';
import { app } from '../server/src/app.js';
import { getJwtSecret } from '../server/src/utils/auth.js';
import { connectDatabase } from '../server/src/config/database.js';
import {
  initializeSocketServer,
  getSocketReadyPromise,
} from '../server/src/services/socket.service.js';

getJwtSecret();

if (process.env.NODE_ENV === 'production' && !process.env.ALLOWED_ORIGINS) {
  throw new Error(
    'FATAL: ALLOWED_ORIGINS environment variable must be explicitly defined in production.',
  );
}

let readyPromise = null;

function ensureReady() {
  if (!readyPromise) {
    readyPromise = Promise.all([
      connectDatabase(),
      getSocketReadyPromise(),
    ]).catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

const httpServer = http.createServer(async (req, res) => {
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('Vercel function initialization error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          success: false,
          error: {
            code: 'SERVER_INIT_ERROR',
            message: err.message || 'Server initialization failed.',
          },
        }),
      );
    }
  }
});

initializeSocketServer(httpServer);

export default httpServer;
