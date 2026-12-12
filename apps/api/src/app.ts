import express, { type RequestHandler } from 'express';
import type { ApiConfig } from './env.js';
import type { Stores } from './database/stores.js';
import { AuthController } from './features/auth/auth.controller.js';
import { requireSession } from './features/auth/auth.middleware.js';
import { AuthRoutes } from './features/auth/auth.routes.js';
import { AuthService } from './features/auth/auth.service.js';
import { CustomersController } from './features/customers/customers.controller.js';
import { CustomersRoutes } from './features/customers/customers.routes.js';
import { CustomersService } from './features/customers/customers.service.js';
import { OrdersController } from './features/orders/orders.controller.js';
import { OrdersRoutes } from './features/orders/orders.routes.js';
import { OrdersService } from './features/orders/orders.service.js';
import { OverviewController } from './features/overview/overview.controller.js';
import { OverviewRoutes } from './features/overview/overview.routes.js';
import { OverviewService } from './features/overview/overview.service.js';
import { ApiError, errorHandler, notFound } from './http/errors.js';
import { docsRouter } from './openapi/docs.js';

type Dependencies = {
  stores: Stores;
  config: Pick<ApiConfig, 'timezone' | 'enableDocs' | 'webOrigins' | 'scalarAssetDirectory' | 'adminBootstrapKey'>;
  clock?: () => Date;
  logError?: (error: unknown) => void;
};

function allowWebOrigins(origins: readonly string[]): RequestHandler {
  const allowed = new Set(origins);
  return (req, res, next) => {
    const origin = req.header('Origin');
    res.vary('Origin');
    if (origin && allowed.has(origin)) res.set('Access-Control-Allow-Origin', origin);
    if (req.method === 'OPTIONS' && origin && req.header('Access-Control-Request-Method')) {
      if (!allowed.has(origin)) return next(new ApiError(403, 'FORBIDDEN', 'This web origin is not allowed.'));
      res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key');
      res.status(204).end();
      return;
    }
    next();
  };
}

function logUnexpectedError(error: unknown) {
  console.error('Unexpected API error:', error instanceof Error ? error.name : 'UNKNOWN_ERROR');
}

export function createApp({ stores, config, clock = () => new Date(), logError = logUnexpectedError }: Dependencies) {
  const auth = new AuthService(stores.auth, clock);
  const session = requireSession(auth);
  const customers = new CustomersService(stores.customers, clock);
  const orders = new OrdersService(stores.orders, stores.customers, clock, config.timezone);
  const overview = new OverviewService(stores.customers, stores.orders, clock, config.timezone);

  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });
  app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
  if (config.enableDocs) app.use(docsRouter({ assetDirectory: config.scalarAssetDirectory, includeAdminBootstrap: Boolean(config.adminBootstrapKey) }));

  const api = express.Router();
  api.use(allowWebOrigins(config.webOrigins));
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(express.json({ limit: '16kb' }));
  api.use('/auth', new AuthRoutes(new AuthController(auth), session, clock, config.adminBootstrapKey).router);
  api.use('/customers', new CustomersRoutes(new CustomersController(customers), session).router);
  api.use('/orders', new OrdersRoutes(new OrdersController(orders), session).router);
  api.use('/overview', new OverviewRoutes(new OverviewController(overview), session).router);
  app.use('/api/v1', api);
  app.use((_req, _res, next) => next(notFound()));
  app.use(errorHandler(logError));
  return app;
}
