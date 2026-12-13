import { Router } from 'express';
import { notFound } from '../http/errors.js';
import { createOpenapi } from './spec.js';

const scalarCdn = 'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.86.1';

export function docsRouter({ assetDirectory, includeAdminBootstrap }: {
  assetDirectory?: string;
  includeAdminBootstrap: boolean;
}) {
  const router = Router();
  const script = assetDirectory ? '/docs/scalar.js' : scalarCdn;
  const cdn = assetDirectory ? '' : ' https://cdn.jsdelivr.net';
  const spec = createOpenapi(includeAdminBootstrap);
  const description = JSON.stringify(JSON.stringify(spec));

  if (assetDirectory) {
    router.get('/docs/scalar.js', (_req, res, next) => {
      res.sendFile('standalone.js', { root: assetDirectory, dotfiles: 'deny' }, (error) => {
        if (!error) return;
        next('status' in error && error.status === 404 ? notFound('Scalar bundle not found.') : error);
      });
    });
  }
  router.get('/openapi.json', (_req, res) => { res.set('Cache-Control', 'no-store').json(spec); });
  router.get('/docs/init.js', (_req, res) => {
    res.set('Cache-Control', 'no-store').type('application/javascript').send(
      `window.Scalar?.createApiReference('#api-reference', {content:${description},baseServerURL:window.location.origin,theme:'purple',persistAuth:false,showDeveloperTools:'never',telemetry:false});`,
    );
  });
  router.get('/docs', (_req, res) => {
    res.set('Content-Security-Policy', `default-src 'none'; script-src 'self'${cdn}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`);
    res.set('Cache-Control', 'no-store').type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TailorCare API reference</title></head>
<body><div id="api-reference"><p>Open the <a href="/openapi.json">OpenAPI JSON</a> if the reference does not load.</p></div>
<script src="${script}" crossorigin="anonymous" defer></script><script src="/docs/init.js" defer></script></body></html>`);
  });
  return router;
}
