// Vercel serverless entry: runs the Express API for every /api/* request.
import { env, validateEnv } from '../server/config/env.js';
import { connectDB } from '../server/config/db.js';
import { createApp } from '../server/app.js';
import { runSeed } from '../server/scripts/seed.js';

const app = createApp();
let ready = null;

async function init() {
  validateEnv();
  await connectDB(env.mongodbUri);
  // Idempotent: makes sure roles, settings and the initial admin exist.
  await runSeed({ silent: true });
}

export default async function handler(req, res) {
  try {
    ready ??= init();
    await ready;
  } catch (error) {
    ready = null; // retry on the next request
    console.error('[API init error]', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        success: false,
        message: `Server could not start: ${error.message}`,
      })
    );
    return;
  }
  return app(req, res);
}
