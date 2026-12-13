import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/database/database.js';
import { createStores } from '../src/database/stores.js';
import { env } from '../src/env.js';

type AppHandler = ReturnType<typeof createApp>;

let appPromise: Promise<AppHandler> | null = null;

/**
 * Lazily initializes and caches the Express app and MongoDB connection across warm Vercel invocations.
 */
function getApp(): Promise<AppHandler> {
  if (!appPromise) {
    appPromise = connectDatabase(env)
      .then((database) => createApp({ stores: createStores(database.models), config: env }))
      .catch((error) => {
        appPromise = null;
        throw error;
      });
  }
  return appPromise;
}

/**
 * Vercel Serverless Function entrypoint forwarding all API and docs routes to Express.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const app = await getApp();
  await new Promise<void>((resolve, reject) => {
    res.once('finish', resolve);
    res.once('close', resolve);
    res.once('error', reject);
    app(req, res);
  });
}
