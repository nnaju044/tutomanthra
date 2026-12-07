import http from 'node:http';
import 'dotenv/config';
import { app } from './app.js';
import { getJwtSecret } from './utils/auth.js';
import { connectDatabase, setupGracefulShutdown } from './config/database.js';
import { initializeSocketServer } from './services/socket.service.js';

// 1. Validate critical configuration at startup
getJwtSecret();

if (process.env.NODE_ENV === 'production' && !process.env.ALLOWED_ORIGINS) {
  throw new Error(
    'FATAL: ALLOWED_ORIGINS environment variable must be explicitly defined in production.',
  );
}

// 2. Setup graceful process termination hooks
setupGracefulShutdown();

const port = Number(process.env.PORT ?? 5001);

// 3. Create HTTP server and mount Socket.IO
const httpServer = http.createServer(app);
export const io = initializeSocketServer(httpServer);

// 4. Connect to database and start HTTP & Socket.IO server
async function startServer() {
  try {
    await connectDatabase();
    httpServer.listen(port, () => {
      console.log(`Tutomanthra server & Socket.IO listening on port ${port}`);
    });
  } catch (error) {
    console.error('Failed to initialize server:', error);
    process.exit(1);
  }
}

startServer();
