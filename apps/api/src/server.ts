import { createServer } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, DatabaseConfigurationError } from './database/database.js';
import { createStores } from './database/stores.js';
import { env } from './env.js';
import { createCombinedPushSender, PushNotificationService } from './features/notifications/push.service.js';

try {
  const database = await connectDatabase(env);
  const stores = createStores(database.models);
  const pushService = new PushNotificationService(
    stores.customers,
    stores.orders,
    () => new Date(),
    env.timezone,
    createCombinedPushSender(env.firebaseServiceAccountJson, env.firebaseServiceAccountPath),
    (error: unknown) => console.error('Ready reminder push failed:', error),
    { publicApiUrl: env.publicApiUrl, pushMediaSecret: env.pushMediaSecret },
  );
  const server = createServer(createApp({ stores, config: env }));
  const reminderInterval = setInterval(() => {
    void pushService.sendDailyReadyReminders();
  }, 15 * 60 * 1000);
  reminderInterval.unref();
  server.once('listening', () => {
    console.log(`TailorCare API listening on ${env.host}:${env.port}`);
    void pushService.sendDailyReadyReminders();
  });
  server.once('error', (error: NodeJS.ErrnoException) => {
    console.error('Could not start TailorCare API:', error.code ?? 'UNKNOWN_ERROR');
    void database.close().finally(() => { process.exitCode = 1; });
  });

  const shutdown = () => {
    clearInterval(reminderInterval);
    server.close((error) => {
      void database.close().then(
        () => { process.exitCode = error ? 1 : 0; },
        () => { process.exitCode = 1; },
      );
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  server.listen(env.port, env.host);
} catch (error) {
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(error instanceof DatabaseConfigurationError
    ? error.message
    : `Could not connect to MongoDB or initialize the database indexes (${detail}).`);
  process.exitCode = 1;
}
