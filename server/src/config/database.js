import mongoose from 'mongoose';

/**
 * @typedef {Object} DatabaseConfig
 * @property {string} uri
 * @property {number} [maxPoolSize]
 * @property {number} [minPoolSize]
 * @property {number} [serverSelectionTimeoutMS]
 * @property {number} [socketTimeoutMS]
 */

const DEFAULT_CONFIG = {
  uri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tutomanthra',
  maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE) || 20,
  minPoolSize: Number(process.env.MONGODB_MIN_POOL_SIZE) || 5,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

let isConnected = false;

const cached =
  globalThis.__tutomanthraMongooseCache ||
  (globalThis.__tutomanthraMongooseCache = {
    conn: null,
    promise: null,
    listenersAttached: false,
  });

/**
 * Connect to MongoDB with connection pooling, serverless promise caching, and retry listeners.
 * @param {Partial<DatabaseConfig>} [config]
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDatabase(config = {}) {
  if (cached.conn && mongoose.connection.readyState === 1) {
    isConnected = true;
    return cached.conn;
  }

  const finalConfig = {
    ...DEFAULT_CONFIG,
    ...config,
    uri: config.uri || process.env.MONGODB_URI || DEFAULT_CONFIG.uri,
  };

  if (!finalConfig.uri) {
    throw new Error('MONGODB_URI environment variable is not defined.');
  }

  const options = {
    maxPoolSize: finalConfig.maxPoolSize,
    minPoolSize: finalConfig.minPoolSize,
    serverSelectionTimeoutMS: finalConfig.serverSelectionTimeoutMS,
    socketTimeoutMS: finalConfig.socketTimeoutMS,
    autoIndex: process.env.NODE_ENV !== 'production',
  };

  if (!cached.listenersAttached) {
    cached.listenersAttached = true;
    mongoose.connection.on('connected', () => {
      isConnected = true;
      console.log('MongoDB connection established successfully.');
    });

    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      cached.conn = null;
      cached.promise = null;
      console.warn('MongoDB connection lost. Attempting reconnect...');
    });
  }

  try {
    if (!cached.promise) {
      cached.promise = mongoose.connect(finalConfig.uri, options);
    }
    cached.conn = await cached.promise;
    isConnected = true;
    return cached.conn;
  } catch (error) {
    isConnected = false;
    cached.conn = null;
    cached.promise = null;
    console.error('Failed to connect to MongoDB:', error);
    throw error;
  }
}

/**
 * Disconnect from MongoDB gracefully.
 * @returns {Promise<void>}
 */
export async function disconnectDatabase() {
  if (isConnected || mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
    console.log('MongoDB connection closed gracefully.');
  }
}

/**
 * Check if MongoDB connection is active.
 * @returns {boolean}
 */
export function isDatabaseConnected() {
  return isConnected && mongoose.connection.readyState === 1;
}

/**
 * Setup process listeners for graceful termination.
 */
export function setupGracefulShutdown() {
  const handleExit = async (signal) => {
    console.log(`Received ${signal}. Closing MongoDB connection...`);
    try {
      await disconnectDatabase();
      process.exit(0);
    } catch (err) {
      console.error('Error during database disconnect:', err);
      process.exit(1);
    }
  };

  process.once('SIGINT', () => handleExit('SIGINT'));
  process.once('SIGTERM', () => handleExit('SIGTERM'));
}
