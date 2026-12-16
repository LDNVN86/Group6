import { createApp } from './app.js';
import { env } from './config/env.js';
import { syncDueMembers } from './modules/workspace/workspace.service.js';

const app = createApp();

// Catch up after downtime, then run at midnight in Vietnam (UTC+7).
async function runDiarySync() {
  try { await syncDueMembers(); }
  catch (error) { console.error('Journal sync failed', error.message); }
  const untilMidnight = 86400000 - ((Date.now() + 7 * 3600000) % 86400000);
  setTimeout(runDiarySync, untilMidnight).unref();
}
runDiarySync();

const server = app.listen(env.PORT, () => {
  console.log(`[Server] Group6 API listening on http://localhost:${env.PORT}`);
  console.log(`[Server] Health check: http://localhost:${env.PORT}/api/health`);
});
server.requestTimeout = 24 * 60 * 60 * 1000; // Large multipart uploads over slow connections.
