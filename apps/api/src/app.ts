import express, { type RequestHandler } from 'express';
import type { ApiConfig } from './env.js';
import type { Stores } from './database/stores.js';
import { AccessController } from './features/access/access.controller.js';
import { ClientsRoutes, FeaturesRoutes, RolesRoutes } from './features/access/access.routes.js';
import { AccessService } from './features/access/access.service.js';
import { AuthController } from './features/auth/auth.controller.js';
import { requireSession } from './features/auth/auth.middleware.js';
import { AuthRoutes } from './features/auth/auth.routes.js';
import { AuthService } from './features/auth/auth.service.js';
import { CustomerAuthController, requireCustomerSession } from './features/customer-auth/customer-auth.controller.js';
import { CustomerAuthRoutes } from './features/customer-auth/customer-auth.routes.js';
import { CustomerAuthService } from './features/customer-auth/customer-auth.service.js';
import { CustomersController } from './features/customers/customers.controller.js';
import { CustomersRoutes } from './features/customers/customers.routes.js';
import { CustomersService } from './features/customers/customers.service.js';
import { createCombinedPushSender, PushNotificationService, type PushSender } from './features/notifications/push.service.js';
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
  config: Pick<ApiConfig, 'timezone' | 'enableDocs' | 'webOrigins' | 'scalarAssetDirectory' | 'adminBootstrapKey'>
    & Partial<Pick<ApiConfig, 'publicApiUrl' | 'firebaseServiceAccountJson' | 'firebaseServiceAccountPath' | 'pushMediaSecret'>>;
  clock?: () => Date;
  logError?: (error: unknown) => void;
  pushSender?: PushSender;
};

function allowWebOrigins(origins: readonly string[]): RequestHandler {
  const allowed = new Set(origins);
  return (req, res, next) => {
    const origin = req.header('Origin');
    res.vary('Origin');
    if (origin && allowed.has(origin)) res.set('Access-Control-Allow-Origin', origin);
    if (req.method === 'OPTIONS' && origin && req.header('Access-Control-Request-Method')) {
      if (!allowed.has(origin)) return next(new ApiError(403, 'FORBIDDEN', 'This web origin is not allowed.'));
      res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key, X-Act-As-Client');
      res.status(204).end();
      return;
    }
    next();
  };
}

function logUnexpectedError(error: unknown) {
  console.error('Unexpected API error:', error instanceof Error ? error.name : 'UNKNOWN_ERROR');
}

export function createApp({ stores, config, clock = () => new Date(), logError = logUnexpectedError, pushSender }: Dependencies) {
  const access = new AccessService(stores, clock);
  const accessController = new AccessController(access);
  const auth = new AuthService(stores.auth, clock, access);
  const session = requireSession(auth);
  const customerAuth = new CustomerAuthService(stores.customerAuth, stores.customers, stores.orders, stores.clients, clock);
  const customerSession = requireCustomerSession(customerAuth);
  const push = new PushNotificationService(
    stores.customers,
    stores.orders,
    clock,
    config.timezone,
    pushSender ?? createCombinedPushSender(config.firebaseServiceAccountJson, logError, config.firebaseServiceAccountPath),
    logError,
    { publicApiUrl: config.publicApiUrl, pushMediaSecret: config.pushMediaSecret ?? 'threadline-local-media-secret' },
  );
  const customers = new CustomersService(stores.customers, clock);
  const orders = new OrdersService(stores.orders, stores.customers, clock, config.timezone, push);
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
  api.use('/orders', express.json({ limit: '256kb' }), new OrdersRoutes(new OrdersController(orders), session, access).router);
  api.use(express.json({ limit: '16kb' }));
  api.use('/auth', new AuthRoutes(new AuthController(auth), session, clock, config.adminBootstrapKey).router);
  api.use('/customer-auth', new CustomerAuthRoutes(new CustomerAuthController(customerAuth, config.pushMediaSecret ?? 'threadline-local-media-secret'), customerSession, clock).router);
  api.use('/customers', new CustomersRoutes(new CustomersController(customers), session, access).router);
  api.use('/overview', new OverviewRoutes(new OverviewController(overview), session, access).router);
  api.use('/features', new FeaturesRoutes(accessController, session).router);
  api.use('/roles', new RolesRoutes(accessController, session).router);
  api.use('/clients', new ClientsRoutes(accessController, session).router);
  app.use('/api/v1', api);
  app.use((_req, _res, next) => next(notFound()));
  app.use(errorHandler(logError));
  return app;
}
