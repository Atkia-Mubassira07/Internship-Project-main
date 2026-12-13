import dotenv from 'dotenv';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

if (!process.env.TZ) {
  process.env.TZ = 'Asia/Dhaka';
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || '',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'bss-dev-only-jwt-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
  // Vercel's filesystem is read-only except /tmp (files there are temporary).
  uploadDir: process.env.VERCEL
    ? path.join(os.tmpdir(), 'uploads')
    : path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || 'uploads'),
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB) || 5,
  timezone: process.env.TZ || 'Asia/Dhaka',
  rootDir: ROOT_DIR,
};

export function validateEnv() {
  const missing = [];
  if (!env.mongodbUri) {
    missing.push('MONGODB_URI');
  }
  if (env.nodeEnv === 'production' && !process.env.JWT_SECRET) {
    missing.push('JWT_SECRET');
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Check your .env file (see .env.example).`
    );
  }
}
