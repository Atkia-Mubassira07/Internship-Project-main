import dns from 'dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let supportsTransactionsCache = null;

export async function connectDB(uri = env.mongodbUri) {
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not configured. Please set MONGODB_URI in your .env file.'
    );
  }

  mongoose.set('strictQuery', true);

  const options = {
    maxPoolSize: 15,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  };

  try {
    await mongoose.connect(uri, options);
  } catch (error) {
    // mongodb+srv:// needs a DNS SRV lookup. On some Windows setups Node's resolver
    // points at 127.0.0.1 (or an ISP/router DNS) that refuses SRV queries, giving
    // "querySrv ECONNREFUSED". Retry once using public DNS resolvers.
    if (!isSrvLookupError(error)) throw error;
    const fallback = (process.env.DNS_SERVERS || '8.8.8.8,1.1.1.1')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    console.warn(
      `[DB] SRV DNS lookup failed (${error.code || error.message}); retrying with DNS servers: ${fallback.join(', ')}`
    );
    dns.setServers(fallback);
    await mongoose.connect(uri, options);
  }

  supportsTransactionsCache = await detectTransactionSupport();
  return mongoose.connection;
}

function isSrvLookupError(error) {
  return /querySrv|ENOTFOUND _mongodb|ESERVFAIL/i.test(
    `${error?.syscall || ''} ${error?.message || ''}`
  );
}

export async function disconnectDB() {
  supportsTransactionsCache = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

async function detectTransactionSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const info = await admin.command({ hello: 1 });
    return Boolean(info?.setName || info?.msg === 'isdbgrid');
  } catch {
    return false;
  }
}

export function supportsTransactions() {
  return Boolean(supportsTransactionsCache);
}

/**
 * Runs a callback inside a MongoDB transaction when running on a replica set / Atlas,
 * and gracefully falls back to direct execution on standalone instances.
 */
export async function withTransaction(fn) {
  if (supportsTransactionsCache === null && mongoose.connection.readyState === 1) {
    supportsTransactionsCache = await detectTransactionSupport();
  }

  if (!supportsTransactionsCache) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (error) {
    if (
      error?.code === 20 ||
      /Transaction numbers are only allowed on a replica set/i.test(
        error?.message || ''
      )
    ) {
      supportsTransactionsCache = false;
      return fn(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
