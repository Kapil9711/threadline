import mongoose from 'mongoose';
import type { ApiConfig } from '../env.js';
import { createModels } from './models.js';

export class DatabaseConfigurationError extends Error {}

export async function connectDatabase(config: Pick<ApiConfig, 'mongoUri' | 'mongoDatabase'>) {
  const { mongoUri, mongoDatabase } = config;
  if (!mongoUri || !/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
    throw new DatabaseConfigurationError('Set MONGODB_URI to a MongoDB connection string.');
  }
  const connection = mongoose.createConnection(mongoUri, {
    ...(mongoDatabase ? { dbName: mongoDatabase } : {}),
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
    autoIndex: true,
    autoCreate: true,
  });
  try {
    await connection.asPromise();
    const models = createModels(connection);
    await Promise.all(Object.values(models).map((model) => model.init()));
    return { connection, models, close: () => connection.close() };
  } catch (error) {
    await connection.close().catch(() => undefined);
    throw error;
  }
}
