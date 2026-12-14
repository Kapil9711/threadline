import { resolve } from 'node:path';

export type ApiConfig = {
  nodeEnv: string;
  host: string;
  port: number;
  mongoUri?: string;
  mongoDatabase?: string;
  testMongoUri?: string;
  timezone: string;
  enableDocs: boolean;
  webOrigins: readonly string[];
  scalarAssetDirectory?: string;
  adminBootstrapKey?: string;
  publicApiUrl?: string;
  firebaseServiceAccountJson?: string;
  firebaseServiceAccountPath?: string;
  pushMediaSecret: string;
};

export function configFrom(source: NodeJS.ProcessEnv): ApiConfig {
  const timezone = source.SHOP_TIMEZONE ?? 'Asia/Kolkata';
  new Intl.DateTimeFormat('en', { timeZone: timezone });
  const port = Number(source.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer between 1 and 65535.');
  const webOrigins = (source.WEB_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean);
  try {
    for (const value of webOrigins) {
      const url = new URL(value);
      if (!/^https?:$/.test(url.protocol) || url.origin !== value) throw new Error('Invalid origin');
    }
  } catch {
    throw new Error('WEB_ORIGINS must contain exact HTTP or HTTPS origins.');
  }

  // Keep accepting the existing environment key when it contains a MongoDB URI.
  const mongoUri = source.MONGODB_URI?.trim() || source.DATABASE_PATH?.trim();
  const nodeEnv = source.NODE_ENV ?? 'development';
  const adminBootstrapKey = source.ADMIN_BOOTSTRAP_KEY?.trim() || undefined;
  if (adminBootstrapKey && !/^[A-Za-z0-9_-]{32,128}$/.test(adminBootstrapKey)) {
    throw new Error('ADMIN_BOOTSTRAP_KEY must contain 32 to 128 URL-safe characters.');
  }
  const publicApiUrlRaw = source.PUBLIC_API_URL?.trim().replace(/\/+$/, '') || undefined;
  if (publicApiUrlRaw) {
    const parsed = new URL(publicApiUrlRaw);
    if (!/^https?:$/.test(parsed.protocol)) {
      throw new Error('PUBLIC_API_URL must be an HTTP or HTTPS URL.');
    }
  }
  const firebaseServiceAccountJson = source.FIREBASE_SERVICE_ACCOUNT_JSON?.trim() || undefined;
  const firebaseServiceAccountPath = source.FIREBASE_SERVICE_ACCOUNT_PATH?.trim()
    ? resolve(source.FIREBASE_SERVICE_ACCOUNT_PATH.trim())
    : undefined;
  const pushMediaSecret = source.PUSH_MEDIA_SECRET?.trim() || adminBootstrapKey || 'threadline-local-media-secret';
  return {
    nodeEnv,
    host: source.HOST ?? '0.0.0.0',
    port,
    mongoUri,
    mongoDatabase: source.MONGODB_DB?.trim() || undefined,
    testMongoUri: source.TEST_MONGODB_URI?.trim() || undefined,
    timezone,
    enableDocs: source.ENABLE_DOCS === undefined ? nodeEnv !== 'production' : source.ENABLE_DOCS === 'true',
    webOrigins: Object.freeze(webOrigins),
    scalarAssetDirectory: source.SCALAR_ASSET_DIR ? resolve(source.SCALAR_ASSET_DIR) : undefined,
    adminBootstrapKey,
    publicApiUrl: publicApiUrlRaw,
    firebaseServiceAccountJson,
    firebaseServiceAccountPath,
    pushMediaSecret,
  };
}

export const env = Object.freeze(configFrom(process.env));
