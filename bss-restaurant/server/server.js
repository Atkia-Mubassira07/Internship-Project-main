import { env, validateEnv } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { runSeed } from './scripts/seed.js';
import { generateDueRecurringExpenses } from './services/expenseService.js';

async function start() {
  try {
    validateEnv();
    await connectDB(env.mongodbUri);
    console.log('[DB] Connected to MongoDB successfully.');

    // Idempotently ensure base roles, settings, and initial demo data exist
    await runSeed({ silent: true });

    // Generate any due recurring expenses for the current period
    await generateDueRecurringExpenses();

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(
        `[API] BSS Restaurant server listening on http://localhost:${env.port} (${env.timezone})`
      );
    });

    const shutdown = async () => {
      console.log('\n[API] Shutting down gracefully...');
      server.close(async () => {
        await disconnectDB();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('[Startup Error]', error.message);
    process.exit(1);
  }
}

start();
